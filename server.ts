import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProd = process.env.NODE_ENV === "production";
const port = Number(process.env.PORT) || 3000;
const AWS_API_GATEWAY_URL = (process.env.AWS_API_GATEWAY_URL || "").replace(/\/+$/, "");

// Cost-conscious MVP usage guardrails
const LIMITS = {
  maxFrames: 6,
  maxVideoMb: 25,
  maxDurationSec: 120,
  requestsPerWindow: 12,
  windowMs: 10 * 60 * 1000,
};

const requestLog = new Map<string, number[]>();

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  // Prune stale IP buckets occasionally to keep memory bounded
  if (requestLog.size > 200) {
    for (const [key, list] of requestLog.entries()) {
      const fresh = list.filter((ts) => now - ts < LIMITS.windowMs);
      if (fresh.length === 0) requestLog.delete(key);
      else requestLog.set(key, fresh);
    }
  }
  const timestamps = (requestLog.get(ip) || []).filter((ts) => now - ts < LIMITS.windowMs);
  if (timestamps.length >= LIMITS.requestsPerWindow) {
    const oldest = timestamps[0];
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((LIMITS.windowMs - (now - oldest)) / 1000)),
    };
  }
  timestamps.push(now);
  requestLog.set(ip, timestamps);
  return { allowed: true };
}

function safeParseJson<T = Record<string, unknown>>(raw: string): T {
  const trimmed = raw.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  return JSON.parse(unfenced) as T;
}

function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function createAudioClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

const ai = createGeminiClient();
const audioAi = createAudioClient();

function parseDataUrl(dataUrl: string): { mimeType: string; base64: string } | null {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], base64: match[2] };
}

function extractGeminiErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("API_KEY_INVALID") || raw.includes("PERMISSION_DENIED") || raw.includes("403")) {
    return {
      status: 403,
      message: "Gemini API key could not be verified. Please check your key in Settings > Secrets.",
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return {
      status: 429,
      message: "Gemini API rate limit reached. Please wait a moment and try again.",
    };
  }
  return {
    status: 500,
    message: raw || "Unable to complete multimodal analysis right now.",
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "25mb" }));
  app.use((err: Error & { status?: number; type?: string }, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && (err.status === 400 || err.type === "entity.parse.failed" || err.type === "entity.too.large")) {
      res.status(err.type === "entity.too.large" ? 413 : 400).json({
        error: err.type === "entity.too.large"
          ? "Request payload exceeds server limit. Please compress your clip or photo."
          : "Invalid JSON request body.",
      });
      return;
    }
    next(err);
  });

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      awsApiConfigured: Boolean(AWS_API_GATEWAY_URL),
      limits: {
        maxFrames: LIMITS.maxFrames,
        maxVideoMb: LIMITS.maxVideoMb,
        maxDurationSec: LIMITS.maxDurationSec,
        requestsPerWindow: LIMITS.requestsPerWindow,
        windowMinutes: LIMITS.windowMs / 60000,
      },
    });
  });

  // Bridge to deployed AWS API Gateway HTTP API + S3 presigned URLs (no AWS keys in browser)
  app.post("/api/aws/presign-upload", async (req, res) => {
    if (!AWS_API_GATEWAY_URL) {
      return res.json({
        configured: false,
        mode: "local_browser",
        message: "AWS_API_GATEWAY_URL is not set; using local browser preview storage.",
      });
    }
    try {
      const { fileName, contentType, fileSize, contentHash, familyId } = req.body ?? {};
      const maxBytes = LIMITS.maxVideoMb * 1024 * 1024;
      if (typeof fileSize !== "number" || fileSize <= 0 || fileSize > maxBytes) {
        return res.status(413).json({
          error: `Upload exceeds the ${LIMITS.maxVideoMb} MB MVP limit. Compress or trim the clip before uploading.`,
        });
      }
      const upstream = await fetch(`${AWS_API_GATEWAY_URL}/uploads/presign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName, contentType, fileSize, contentHash, familyId }),
        signal: AbortSignal.timeout(10000),
      });
      const rawText = await upstream.text();
      let data: Record<string, unknown> = {};
      try {
        data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
      } catch {
        data = { error: rawText || "Upstream AWS API returned an unexpected response." };
      }
      return res.status(upstream.status).json({ configured: true, mode: "aws_s3", ...data });
    } catch (err) {
      console.error("AWS presign bridge error:", err);
      return res.status(502).json({
        error: "Could not reach the configured AWS API Gateway endpoint.",
      });
    }
  });

  app.post("/api/analyze-memory", async (req, res) => {
    const {
      title,
      cookName,
      language,
      cuisine,
      familyStory,
      durationSec,
      frames,
      audioBase64,
      audioMimeType,
    } = req.body ?? {};

    if (!title || typeof title !== "string" || title.trim().length === 0) {
      return res.status(400).json({ error: "Recipe name is required." });
    }

    if (!ai) {
      return res.status(503).json({
        error: "Gemini API is not configured on this server. Add GEMINI_API_KEY in Settings > Secrets to analyze uploaded videos.",
      });
    }

    const clientIp = req.ip || req.socket.remoteAddress || "local";
    const rate = checkRateLimit(clientIp);
    if (!rate.allowed) {
      return res.status(429).json({
        error: `Usage limit reached (${LIMITS.requestsPerWindow} analyses per 10 minutes) to protect API budgets. Please retry in ${rate.retryAfterSec}s.`,
      });
    }

    try {
      const safeFrames: Array<{ timestampSec: number; dataUrl: string }> = Array.isArray(frames)
        ? frames
            .slice(0, LIMITS.maxFrames)
            .filter((f) => f && typeof f.timestampSec === "number" && Number.isFinite(f.timestampSec) && typeof f.dataUrl === "string")
        : [];

      const safeDuration =
        typeof durationSec === "number" && Number.isFinite(durationSec) && durationSec > 0
          ? Math.min(LIMITS.maxDurationSec, Math.round(durationSec))
          : 60;

      // Step 1: Transcribe uploaded original audio if present (uses gemini-3.5-transcribe on v1beta)
      let rawTranscript = "";
      if (audioAi && typeof audioBase64 === "string" && audioBase64.length > 100 && typeof audioMimeType === "string") {
        try {
          const transcription = await audioAi.interactions.create({
            model: "gemini-3.5-transcribe",
            input: [
              {
                type: "audio",
                mime_type: audioMimeType,
                data: audioBase64,
              },
              {
                type: "text",
                text: `Transcribe the spoken cooking instructions accurately in ${language || "the original language spoken"}. Preserve natural phrases and colloquial quantity words like "thoda sa", "mutthi", "chutki", "andaaze se". If parts are silent or unclear, note that clearly.`,
              },
            ],
            store: false,
          });
          rawTranscript = transcription.output_text?.trim() || "";
        } catch (transcribeErr) {
          console.warn("Audio transcription skipped:", transcribeErr instanceof Error ? transcribeErr.message : transcribeErr);
        }
      }

      // Step 2: Multimodal analysis of video frames + metadata + optional transcript using gemini-helium
      const contentBlocks: Array<Record<string, unknown>> = [];

      for (const frame of safeFrames) {
        const parsed = parseDataUrl(frame.dataUrl);
        if (parsed && parsed.mimeType.startsWith("image/")) {
          contentBlocks.push({
            type: "image",
            mime_type: parsed.mimeType,
            data: parsed.base64,
          });
          contentBlocks.push({
            type: "text",
            text: `Video frame captured at timestamp ${Math.round(frame.timestampSec)} seconds.`,
          });
        }
      }

      contentBlocks.push({
        type: "text",
        text: [
          `Analyze this family cooking video for "Dadi Voice Memory".`,
          `Recipe Title: ${title.trim()}`,
          `Person Teaching: ${typeof cookName === "string" && cookName.trim() ? cookName.trim() : "Family Member"}`,
          `Language Spoken: ${typeof language === "string" && language.trim() ? language.trim() : "Not specified"}`,
          `Cuisine / Region: ${typeof cuisine === "string" && cuisine.trim() ? cuisine.trim() : "Home Cooking"}`,
          `Video Duration: ${safeDuration} seconds`,
          familyStory ? `Family Story: ${String(familyStory).slice(0, 600)}` : "",
          rawTranscript
            ? `Real Extracted Audio Transcript:\n${rawTranscript}`
            : `Note: No audio transcript was extracted from this upload. Clearly mark any spoken lines as uncertain/unavailable or derive only visual observations without fabricating exact quotes that were not heard.`,
          `Strict honesty rules:`,
          `1. Never invent exact grams or millilitres when quantity is vague or not visually measurable.`,
          `2. Never claim to detect smell, aroma, or taste from video frames.`,
          `3. Clearly separate spoken instructions, visual observations, AI interpretations, and uncertainties.`,
          `4. Return clean JSON matching the requested schema.`,
          `5. For frameIndex in stages, use the 0-based index of the most relevant provided frame (0 to ${Math.max(0, safeFrames.length - 1)}).`,
        ]
          .filter(Boolean)
          .join("\n"),
      });

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction:
          "You are a respectful culinary archivist and multimodal AI analyzing family cooking videos. Be strictly grounded in visible video frames and provided transcript text. Never fabricate exact measurements, smells, tastes, or unverified quotes. Respond strictly with valid JSON matching the schema.",
        input: contentBlocks as unknown as string,
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              subtitle: { type: "string" },
              description: { type: "string" },
              prepTime: { type: "string" },
              cookTime: { type: "string" },
              difficulty: { type: "string", enum: ["Gentle", "Moderate", "Heirloom Craft"] },
              servings: { type: "string" },
              analysisSummary: { type: "string" },
              uncertaintyNote: { type: "string" },
              transcript: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    timestampSec: { type: "number" },
                    endSec: { type: "number" },
                    text: { type: "string" },
                    englishTranslation: { type: "string" },
                    confidence: { type: "string", enum: ["high", "medium", "uncertain"] },
                    sourceNote: { type: "string" },
                  },
                  required: ["timestampSec", "endSec", "text", "englishTranslation", "confidence"],
                },
              },
              ingredients: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    name: { type: "string" },
                    spokenQuantity: { type: "string" },
                    visualObservation: { type: "string" },
                    aiInterpretation: { type: "string" },
                    measurementStatus: { type: "string", enum: ["unknown", "approximate_range"] },
                    approximateRange: { type: "string" },
                    confidence: { type: "string", enum: ["high", "medium", "uncertain"] },
                    timestampSec: { type: "number" },
                  },
                  required: [
                    "name",
                    "spokenQuantity",
                    "visualObservation",
                    "aiInterpretation",
                    "measurementStatus",
                    "confidence",
                  ],
                },
              },
              stages: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    timestampSec: { type: "number" },
                    title: { type: "string" },
                    visualObservation: { type: "string" },
                    spokenInstruction: { type: "string" },
                    confidence: { type: "string", enum: ["high", "medium", "uncertain"] },
                    frameIndex: { type: "number" },
                  },
                  required: ["timestampSec", "title", "visualObservation", "spokenInstruction", "confidence", "frameIndex"],
                },
              },
              steps: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    stepNumber: { type: "number" },
                    title: { type: "string" },
                    instruction: { type: "string" },
                    originalPhrase: { type: "string" },
                    timestampSec: { type: "number" },
                    endSec: { type: "number" },
                    visualCue: { type: "string" },
                    howDadiKnowsItsReady: { type: "string" },
                    tip: { type: "string" },
                    frameIndex: { type: "number" },
                  },
                  required: [
                    "stepNumber",
                    "title",
                    "instruction",
                    "originalPhrase",
                    "timestampSec",
                    "endSec",
                    "visualCue",
                    "howDadiKnowsItsReady",
                  ],
                },
              },
            },
            required: [
              "subtitle",
              "description",
              "prepTime",
              "cookTime",
              "difficulty",
              "servings",
              "analysisSummary",
              "uncertaintyNote",
              "transcript",
              "ingredients",
              "stages",
              "steps",
            ],
          },
        },
      });

      const jsonText = interaction.output_text?.trim();
      if (!jsonText) {
        return res.status(502).json({ error: "Gemini returned an empty analysis response." });
      }

      const parsedResult = safeParseJson(jsonText);
      if (!parsedResult || typeof parsedResult !== "object" || Array.isArray(parsedResult)) {
        return res.status(502).json({ error: "Gemini returned an unexpected analysis format." });
      }
      res.json({
        analysis: parsedResult,
        hasRealTranscript: rawTranscript.length > 0,
        analyzedFrameCount: safeFrames.length,
      });
    } catch (err) {
      console.error("Error in /api/analyze-memory:", err);
      const { status, message } = extractGeminiErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  app.post("/api/check-cooking", async (req, res) => {
    const { imageDataUrl, recipeTitle, targetStageTitle, expectedCue, userNote } = req.body ?? {};
    if (!imageDataUrl || typeof imageDataUrl !== "string") {
      return res.status(400).json({ error: "Please upload a photo of your current cooking stage." });
    }

    const parsed = parseDataUrl(imageDataUrl);
    if (!parsed || !parsed.mimeType.startsWith("image/")) {
      return res.status(400).json({ error: "Invalid image format. Please upload a JPG, PNG, or WebP photo." });
    }

    if (!ai) {
      return res.status(503).json({
        error: "Gemini API is not configured on this server. Add GEMINI_API_KEY in Settings > Secrets to inspect cooking photos.",
      });
    }

    const clientIp = req.ip || req.socket.remoteAddress || "local";
    const rate = checkRateLimit(clientIp);
    if (!rate.allowed) {
      return res.status(429).json({
        error: `Usage limit reached (${LIMITS.requestsPerWindow} requests per 10 minutes). Please wait ${rate.retryAfterSec}s before checking another photo.`,
      });
    }

    try {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction:
          "You are a calm, cautious cooking assistant comparing a home cook's photo against a reference cooking stage. Only describe what is visibly observable (color, moisture, texture, bubbling, caramelization, consistency). Never claim to detect smell, aroma, taste, doneness guarantees, or food safety. Respond strictly in JSON.",
        input: [
          {
            type: "image",
            mime_type: parsed.mimeType,
            data: parsed.base64,
          },
          {
            type: "text",
            text: [
              `Recipe: ${recipeTitle || "Family Recipe"}`,
              `Target Reference Stage: ${targetStageTitle || "Current stage"}`,
              `Expected Visual Appearance: ${expectedCue || "Follow the recipe's visual cue"}`,
              userNote ? `Cook's Question/Note: ${String(userNote).slice(0, 400)}` : "",
              `Provide careful visual comparison feedback.`,
            ]
              .filter(Boolean)
              .join("\n"),
          },
        ],
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              observedAppearance: { type: "string" },
              observedDifference: { type: "string" },
              suggestedNextAction: { type: "string" },
              confidence: { type: "string", enum: ["high", "medium", "uncertain"] },
              visualCaveat: { type: "string" },
            },
            required: ["observedAppearance", "observedDifference", "suggestedNextAction", "confidence", "visualCaveat"],
          },
        },
      });

      const jsonText = interaction.output_text?.trim();
      if (!jsonText) {
        return res.status(502).json({ error: "Gemini returned an empty response." });
      }
      res.json(safeParseJson(jsonText));
    } catch (err) {
      console.error("Error in /api/check-cooking:", err);
      const { status, message } = extractGeminiErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  app.all("/api/*", (_req, res) => {
    res.status(404).json({ error: "API route not found." });
  });

  if (isProd) {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(port, "0.0.0.0", () => {
    console.log(`Dadi Voice Memory running at http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
