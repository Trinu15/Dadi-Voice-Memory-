import { HeritageCollection, RecipeMemory } from "../types/memory";

const STORAGE_KEY = "dadi_voice_memory_library_v1";

export function formatTimestamp(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function loadMemoriesFromStorage(fallback: RecipeMemory[]): RecipeMemory[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return fallback;
    const normalized: RecipeMemory[] = parsed
      .filter((m): m is RecipeMemory => Boolean(m && typeof m === "object" && typeof m.id === "string" && typeof m.title === "string"))
      .map((m) => ({
        ...m,
        collections: (Array.isArray(m.collections) ? m.collections : ["Dadi's Recipes"]) as HeritageCollection[],
        waveformBars: Array.isArray(m.waveformBars) && m.waveformBars.length > 0 ? m.waveformBars : Array(48).fill(0.4),
        transcript: Array.isArray(m.transcript) ? m.transcript : [],
        ingredients: Array.isArray(m.ingredients) ? m.ingredients : [],
        stages: Array.isArray(m.stages) ? m.stages : [],
        steps: Array.isArray(m.steps) ? m.steps : [],
        variations: Array.isArray(m.variations) ? m.variations : [],
        completedStepIds: Array.isArray(m.completedStepIds) ? m.completedStepIds : [],
        totalDurationSec: Number.isFinite(m.totalDurationSec) && m.totalDurationSec > 0 ? m.totalDurationSec : 30,
      }));
    return normalized.length > 0 ? normalized : fallback;
  } catch {
    return fallback;
  }
}

export function saveMemoriesToStorage(memories: RecipeMemory[]): void {
  const stripBlob = (list: RecipeMemory[]) =>
    list.map((m) => ({
      ...m,
      videoObjectUrl: undefined,
    }));

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stripBlob(memories)));
  } catch (err) {
    // If large inline base64 video frames exceed localStorage quota, keep all metadata & text safely
    try {
      const compact = stripBlob(memories).map((m) => ({
        ...m,
        heroImage: m.heroImage?.startsWith("data:") ? "" : m.heroImage,
        stages: m.stages.map((st) => ({
          ...st,
          frameUrl: st.frameUrl?.startsWith("data:") ? "" : st.frameUrl,
        })),
        steps: m.steps.map((s) => ({
          ...s,
          frameUrl: s.frameUrl?.startsWith("data:") ? "" : s.frameUrl,
        })),
      }));
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
    } catch {
      console.warn("Could not persist memories to localStorage:", err);
    }
  }
}

export function resetMemoriesStorage(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function confidenceLabel(confidence: "high" | "medium" | "uncertain"): string {
  switch (confidence) {
    case "high":
      return "High visual clarity";
    case "medium":
      return "Moderate certainty";
    case "uncertain":
      return "Uncertain — please verify";
  }
}

/**
 * Extracts real evenly-spaced JPEG keyframe images from an uploaded video file
 * directly in the browser using an offscreen video + canvas element.
 */
export async function extractVideoKeyframes(
  file: File,
  maxFrames = 6
): Promise<{ durationSec: number; frames: Array<{ timestampSec: number; dataUrl: string }> }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "auto";
    video.muted = true;
    video.playsInline = true;
    video.src = url;

    let settled = false;
    const cleanup = () => {
      window.clearTimeout(overallTimer);
      URL.revokeObjectURL(url);
      video.remove();
    };

    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(message));
    };

    const overallTimer = window.setTimeout(() => {
      fail("Video frame extraction timed out.");
    }, 10000);

    video.onerror = () => {
      fail("Could not read this video file in the browser.");
    };

    video.onloadedmetadata = async () => {
      if (settled) return;
      const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 10;
      if (video.videoWidth === 0 || video.videoHeight === 0) {
        settled = true;
        cleanup();
        resolve({ durationSec: Math.round(duration), frames: [] });
        return;
      }
      const targetWidth = 480;
      const scale = Math.min(1, targetWidth / video.videoWidth);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(160, Math.round(video.videoWidth * scale));
      canvas.height = Math.max(90, Math.round(video.videoHeight * scale));
      const ctx = canvas.getContext("2d");

      const frameCount = Math.min(maxFrames, Math.max(2, Math.floor(duration / 2) || 2));
      const frames: Array<{ timestampSec: number; dataUrl: string }> = [];

      const seekTo = (time: number) =>
        new Promise<void>((res) => {
          const timer = window.setTimeout(() => {
            video.removeEventListener("seeked", onSeeked);
            res();
          }, 2500);
          const onSeeked = () => {
            window.clearTimeout(timer);
            video.removeEventListener("seeked", onSeeked);
            res();
          };
          video.addEventListener("seeked", onSeeked);
          try {
            video.currentTime = Math.min(Math.max(0, time), Math.max(0, duration - 0.1));
          } catch {
            window.clearTimeout(timer);
            video.removeEventListener("seeked", onSeeked);
            res();
          }
        });

      try {
        for (let i = 0; i < frameCount; i++) {
          const frac = (i + 0.5) / frameCount;
          const ts = Math.round(frac * duration);
          await seekTo(ts);
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            frames.push({
              timestampSec: ts,
              dataUrl: canvas.toDataURL("image/jpeg", 0.62),
            });
          }
        }
        if (settled) return;
        settled = true;
        cleanup();
        resolve({ durationSec: Math.round(duration), frames });
      } catch (err) {
        fail(err instanceof Error ? err.message : "Frame extraction failed.");
      }
    };
  });
}

/**
 * Computes real waveform peak bars from an uploaded audio/video file via Web Audio API.
 * Falls back gracefully to a balanced contour if browser decoding isn't supported for a codec.
 */
export async function computeWaveformFromFile(file: File, barCount = 88): Promise<number[]> {
  let ctx: AudioContext | null = null;
  try {
    const arrayBuffer = await file.arrayBuffer();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) throw new Error("No AudioContext");
    ctx = new AudioCtx();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const channelData = audioBuffer.getChannelData(0);
    const blockSize = Math.max(1, Math.floor(channelData.length / barCount));
    const peaks: number[] = [];
    let maxPeak = 0.01;
    for (let i = 0; i < barCount; i++) {
      let sum = 0;
      const start = i * blockSize;
      for (let j = 0; j < blockSize; j += Math.max(1, Math.floor(blockSize / 64))) {
        const val = Math.abs(channelData[start + j] || 0);
        if (val > sum) sum = val;
      }
      if (sum > maxPeak) maxPeak = sum;
      peaks.push(sum);
    }
    return peaks.map((p) => Number(Math.max(0.12, Math.min(0.98, p / maxPeak)).toFixed(3)));
  } catch {
    return Array.from({ length: barCount }, (_, i) =>
      Number((0.28 + 0.48 * Math.abs(Math.sin(i * 0.42 + 1.1))).toFixed(3))
    );
  } finally {
    if (ctx && ctx.state !== "closed") {
      ctx.close().catch(() => {});
    }
  }
}

export async function fileToBase64(file: File): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const match = result.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) {
        reject(new Error("Could not encode file."));
        return;
      }
      resolve({ mimeType: match[1], base64: match[2] });
    };
    reader.onerror = () => reject(new Error("Failed to read file."));
    reader.readAsDataURL(file);
  });
}

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(file);
  });
}

/** Computes a SHA-256 fingerprint to prevent duplicate uploads & unnecessary storage/API spend. */
export async function computeFileHash(file: File): Promise<string> {
  try {
    if (!window.crypto?.subtle) return "";
    const buffer = await file.arrayBuffer();
    const digest = await window.crypto.subtle.digest("SHA-256", buffer);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return "";
  }
}
