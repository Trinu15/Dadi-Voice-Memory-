import React, { useEffect, useRef, useState } from "react";
import {
  Upload,
  Video,
  Square,
  Play,
  Pause,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import { RecipeMemory } from "../types/memory";
import {
  computeFileHash,
  computeWaveformFromFile,
  extractVideoKeyframes,
  fileToBase64,
  formatTimestamp,
} from "../utils/media";
import { HERO_KITCHEN_IMAGE } from "../data/demoMemories";

const MVP_MAX_MB = 25;
const MVP_MAX_DURATION_SEC = 120;

interface CreateMemoryViewProps {
  existingHashes?: string[];
  onMemoryCreated: (memory: RecipeMemory) => void;
  onNotify: (title: string, description?: string, variant?: "success" | "info" | "error") => void;
  onExploreDemo: () => void;
}

const PROCESSING_STAGES = [
  "Extracting original audio",
  "Understanding spoken instructions",
  "Identifying ingredients",
  "Analysing cooking actions",
  "Connecting speech with video timestamps",
  "Building the recipe",
];

const SUPPORTED_LANGUAGES = [
  "Hindi",
  "Punjabi",
  "Tamil",
  "Telugu",
  "Bengali",
  "Marathi",
  "Gujarati",
  "Malayalam",
  "Kannada",
  "English",
  "Mixed / Hinglish",
];

export const CreateMemoryView: React.FC<CreateMemoryViewProps> = ({
  existingHashes = [],
  onMemoryCreated,
  onNotify,
  onExploreDemo,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const handedOffUrlRef = useRef<boolean>(false);

  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [videoDuration, setVideoDuration] = useState<number>(0);

  // Camera recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Recipe metadata
  const [title, setTitle] = useState("");
  const [cookName, setCookName] = useState("");
  const [language, setLanguage] = useState("Hindi");
  const [cuisine, setCuisine] = useState("North Indian");
  const [familyStory, setFamilyStory] = useState("");
  const [consentGiven, setConsentGiven] = useState(true);

  // Processing state
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSavingDirect, setIsSavingDirect] = useState(false);
  const [currentStageIdx, setCurrentStageIdx] = useState(-1);
  const [processError, setProcessError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (videoUrl && !handedOffUrlRef.current) {
        URL.revokeObjectURL(videoUrl);
      }
    };
  }, [videoUrl]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (!isRecording) return;
    // Attach stream AFTER the live <video> element mounts so preview isn't blank
    if (liveVideoRef.current && streamRef.current) {
      liveVideoRef.current.srcObject = streamRef.current;
      liveVideoRef.current.play().catch(() => {});
    }
    const timer = window.setInterval(() => {
      setRecordingSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  useEffect(() => {
    if (isRecording && recordingSeconds >= MVP_MAX_DURATION_SEC) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
        onNotify(
          "2-minute MVP limit reached",
          "Recording stopped automatically to stay within free-tier processing budgets.",
          "info"
        );
      }
    }
  }, [isRecording, recordingSeconds, onNotify]);

  const [mediaHash, setMediaHash] = useState<string>("");

  const isSupportedMedia = (file: File): boolean => {
    if (file.type.startsWith("video/") || file.type.startsWith("audio/")) return true;
    return /\.(mp4|mov|m4v|webm|mkv|avi|mp3|m4a|wav|aac|ogg)$/i.test(file.name);
  };

  const isVideoFile = (file: File): boolean => {
    if (file.type.startsWith("video/")) return true;
    if (file.type.startsWith("audio/")) return false;
    return /\.(mp4|mov|m4v|webm|mkv|avi)$/i.test(file.name);
  };

  const handleFileSelected = async (file: File | null | undefined): Promise<boolean> => {
    if (!file) return false;
    if (!isSupportedMedia(file)) {
      onNotify("Unsupported file format", "Please choose an MP4, MOV, WebM, or audio recording.", "error");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return false;
    }
    if (file.size > MVP_MAX_MB * 1024 * 1024) {
      onNotify(
        "File exceeds MVP limit",
        `Keep clips under ${MVP_MAX_MB} MB (compressed MP4/WebM, ~2 minutes) to minimize storage and API costs.`,
        "error"
      );
      if (fileInputRef.current) fileInputRef.current.value = "";
      return false;
    }
    const hash = await computeFileHash(file);
    if (hash && existingHashes.includes(hash)) {
      onNotify(
        "Duplicate recording detected",
        "This exact file is already saved in your library. Reusing it avoids duplicate storage and API charges.",
        "info"
      );
      if (fileInputRef.current) fileInputRef.current.value = "";
      return false;
    }
    setMediaHash(hash);
    if (videoUrl && !handedOffUrlRef.current) URL.revokeObjectURL(videoUrl);
    handedOffUrlRef.current = false;
    const nextUrl = URL.createObjectURL(file);
    setVideoFile(file);
    setVideoUrl(nextUrl);
    setVideoDuration(0);
    setIsPlayingPreview(false);
    setProcessError(null);
    setCameraError(null);
    return true;
  };

  const handleRemoveVideo = () => {
    if (videoUrl && !handedOffUrlRef.current) URL.revokeObjectURL(videoUrl);
    setVideoFile(null);
    setVideoUrl(null);
    setMediaHash("");
    setVideoDuration(0);
    setIsPlayingPreview(false);
    setProcessError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleStartRecording = async () => {
    setCameraError(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Camera recording is not supported in this browser.");
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      recordedChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) recordedChunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: recorder.mimeType || "video/webm" });
        const recordedFile = new File([blob], `kitchen-memory-${Date.now()}.webm`, {
          type: blob.type,
        });
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        setIsRecording(false);
        setRecordingSeconds(0);
        void handleFileSelected(recordedFile).then((accepted) => {
          if (accepted) {
            onNotify("Recording captured", "Review your cooking memory below before processing.", "success");
          }
        });
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
    } catch {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      setCameraError("Could not access camera or microphone. Please check browser permissions or upload a video file.");
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  };

  const togglePreviewPlayback = () => {
    const el = previewVideoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
      setIsPlayingPreview(true);
    } else {
      el.pause();
      setIsPlayingPreview(false);
    }
  };

  const handleSaveUnanalyzedRecording = async () => {
    if (isSavingDirect) return;
    if (!videoFile || !videoUrl || !title.trim()) {
      onNotify("Add a recipe name first", "Enter a title so we can save your recording in My Kitchen.", "error");
      return;
    }
    setIsSavingDirect(true);
    try {
      const bars = await computeWaveformFromFile(videoFile, 88);
      const dur = Math.max(10, Math.round(videoDuration || 30));
      let thumb = HERO_KITCHEN_IMAGE;
      if (isVideoFile(videoFile)) {
        try {
          const { frames } = await extractVideoKeyframes(videoFile, 2);
          if (frames[0]?.dataUrl) thumb = frames[0].dataUrl;
        } catch {
          // keep fallback image
        }
      }

      const memory: RecipeMemory = {
        id: `memory-${Date.now()}`,
        title: title.trim(),
        subtitle: `Original recording preserved from ${cookName.trim() || "Family Kitchen"}.`,
        description:
          familyStory.trim() ||
          "Original family recording saved directly in your browser session. Re-run multimodal analysis whenever your Gemini connection is ready.",
        cookName: cookName.trim() || "Family Member",
        language,
        cuisine: cuisine.trim() || "Home Cooking",
        familyStory: familyStory.trim() || undefined,
        collections: ["Dadi's Recipes", "Family Favourites"],
        heroImage: thumb,
        prepTime: "Pending review",
        cookTime: formatTimestamp(dur),
        totalDurationSec: dur,
        difficulty: "Moderate",
        servings: "Family batch",
        datePreserved: new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" }),
        isDemo: false,
        hasOriginalMedia: true,
        videoObjectUrl: videoUrl,
        mediaHash: mediaHash || undefined,
        waveformBars: bars,
        analysisSummary:
          "Original audio and video preserved without automated AI transcription or stage inference yet.",
        uncertaintyNote:
          "Transcript segments and measurements have not been automatically analyzed for this clip.",
        transcript: [
          {
            id: `u-t1-${Date.now()}`,
            timestampSec: 0,
            endSec: dur,
            text: "Original recording saved — transcript not yet extracted.",
            englishTranslation: "Listen directly using the original voice player above.",
            confidence: "uncertain",
            sourceNote: "Awaiting AI analysis",
          },
        ],
        ingredients: [],
        stages: [
          {
            id: `u-st1-${Date.now()}`,
            timestampSec: 0,
            title: "Uploaded cooking video",
            visualObservation: "Original recording preserved intact for replay.",
            spokenInstruction: "Transcript not yet generated.",
            confidence: "uncertain",
            frameUrl: thumb,
          },
        ],
        steps: [
          {
            id: `u-s1-${Date.now()}`,
            stepNumber: 1,
            title: "Listen to original recording",
            instruction:
              "Play the preserved video and audio inside the Voice Memory Studio to revisit every instruction directly.",
            originalPhrase: "Original recording attached.",
            timestampSec: 0,
            endSec: dur,
            visualCue: "Follow the uploaded video directly.",
            howDadiKnowsItsReady: "Refer to the original recording.",
            frameUrl: thumb,
          },
        ],
        variations: [
          {
            id: `u-v1-${Date.now()}`,
            authorLabel: `${cookName.trim() || "Family"}'s Version`,
            authorName: cookName.trim() || "Family Member",
            isOriginal: true,
            dateSaved: new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" }),
            duration: formatTimestamp(dur),
            keyIngredientsDiff: "Pending transcription and confirmation.",
            methodDiff: "Captured directly via uploaded video.",
            quantityNotes: "Not yet extracted.",
            specialInstruction: familyStory.trim() || "Preserved original recording.",
            hasVoiceMemory: true,
          },
        ],
        completedStepIds: [],
      };
      handedOffUrlRef.current = true;
      onMemoryCreated(memory);
    } catch {
      onNotify("Could not save recording", "Please try selecting the file again.", "error");
    } finally {
      setIsSavingDirect(false);
    }
  };

  const handleAnalyzeMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    setProcessError(null);

    if (!title.trim()) {
      setProcessError("Please enter a recipe name before continuing.");
      return;
    }
    if (!videoFile) {
      setProcessError("Please upload or record a cooking video first.");
      return;
    }
    if (!consentGiven) {
      setProcessError("Please confirm you have permission to preserve this family recording.");
      return;
    }

    setIsProcessing(true);
    setCurrentStageIdx(0);
    let stageTimer: number | undefined;

    try {
      // Optional AWS S3 presigned upload bridge (active only when AWS_API_GATEWAY_URL is configured server-side)
      let awsObjectKey: string | undefined;
      try {
        const presignRes = await fetch("/api/aws/presign-upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: videoFile.name,
            contentType: videoFile.type || "video/mp4",
            fileSize: videoFile.size,
            contentHash: mediaHash,
          }),
        });
        if (presignRes.status === 409) {
          const dupData = await presignRes.json();
          onNotify("Duplicate in S3", dupData?.error || "This recording is already stored in S3.", "info");
        } else if (presignRes.ok) {
          const presignData = await presignRes.json();
          if (presignData?.configured && presignData?.uploadUrl && presignData?.objectKey) {
            const putRes = await fetch(presignData.uploadUrl, {
              method: "PUT",
              headers: { "Content-Type": videoFile.type || "video/mp4" },
              body: videoFile,
            });
            if (putRes.ok) {
              awsObjectKey = String(presignData.objectKey);
            }
          }
        }
      } catch {
        // Stay cleanly on local browser preview when AWS backend is not deployed
      }

      // Stage 1: Audio waveform + optional base64 audio (only for compact audio files <= 10MB)
      const waveformBars = await computeWaveformFromFile(videoFile, 88);
      let audioBase64: string | undefined;
      let audioMimeType: string | undefined;
      if (videoFile.size <= 10 * 1024 * 1024 && videoFile.type.startsWith("audio/")) {
        const encoded = await fileToBase64(videoFile);
        audioBase64 = encoded.base64;
        audioMimeType = encoded.mimeType;
      }

      // Stage 2: Extract real compressed video keyframes in browser (max 6 frames)
      setCurrentStageIdx(1);
      let durationSec = Math.min(MVP_MAX_DURATION_SEC, Math.max(10, Math.round(videoDuration || 30)));
      let frames: Array<{ timestampSec: number; dataUrl: string }> = [];
      if (isVideoFile(videoFile)) {
        try {
          const extracted = await extractVideoKeyframes(videoFile, 6);
          durationSec = Math.min(MVP_MAX_DURATION_SEC, extracted.durationSec || durationSec);
          frames = extracted.frames;
        } catch {
          // continue even if frame extraction fails on an unusual codec
        }
      }

      // Stages 3-5: Call real backend Gemini multimodal API
      setCurrentStageIdx(2);
      stageTimer = window.setInterval(() => {
        setCurrentStageIdx((prev) => (prev < 4 ? prev + 1 : prev));
      }, 2200);

      const response = await fetch("/api/analyze-memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          cookName: cookName.trim() || "Family Member",
          language,
          cuisine: cuisine.trim() || "Home Cooking",
          familyStory: familyStory.trim(),
          durationSec,
          frames,
          audioBase64,
          audioMimeType,
        }),
      });

      const rawText = await response.text();
      let data: Record<string, unknown> = {};
      try {
        data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
      } catch {
        throw new Error(response.ok ? "Server returned an unreadable response." : "Server error while analyzing video.");
      }
      if (!response.ok) {
        throw new Error(typeof data?.error === "string" ? data.error : "Analysis failed on the server.");
      }

      setCurrentStageIdx(5);
      const a = (data.analysis || {}) as Record<string, any>;
      const nowId = Date.now();
      const heroFrame = frames[Math.max(0, frames.length - 1)]?.dataUrl || frames[0]?.dataUrl || HERO_KITCHEN_IMAGE;

      const memory: RecipeMemory = {
        id: `memory-${nowId}`,
        title: title.trim(),
        subtitle: a.subtitle || `Preserved from ${cookName.trim() || "Family Kitchen"}.`,
        description: a.description || familyStory.trim() || "Preserved family cooking memory.",
        cookName: cookName.trim() || "Family Member",
        language,
        cuisine: cuisine.trim() || "Home Cooking",
        familyStory: familyStory.trim() || undefined,
        collections: ["Dadi's Recipes", "Family Favourites"],
        heroImage: heroFrame,
        prepTime: a.prepTime || "15 min",
        cookTime: a.cookTime || formatTimestamp(durationSec),
        totalDurationSec: durationSec,
        difficulty: a.difficulty || "Moderate",
        servings: a.servings || "4 servings",
        datePreserved: new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" }),
        isDemo: false,
        hasOriginalMedia: true,
        videoObjectUrl: videoUrl || undefined,
        mediaHash: mediaHash || undefined,
        awsObjectKey,
        waveformBars,
        analysisSummary: a.analysisSummary || "Analyzed from uploaded frames via Gemini multimodal AI.",
        uncertaintyNote:
          a.uncertaintyNote ||
          "Exact quantities, taste, and aroma cannot be verified from video alone.",
        transcript: (a.transcript || []).map((t: Record<string, unknown>, i: number) => ({
          id: `tr-${nowId}-${i}`,
          timestampSec: Number(t.timestampSec) || 0,
          endSec: Number(t.endSec) || Number(t.timestampSec) + 10,
          text: String(t.text || ""),
          englishTranslation: String(t.englishTranslation || ""),
          confidence: (t.confidence as "high" | "medium" | "uncertain") || "medium",
          sourceNote: data.hasRealTranscript ? "Extracted from uploaded audio" : "Inferred context — verify with audio",
        })),
        ingredients: (a.ingredients || []).map((ing: Record<string, unknown>, i: number) => ({
          id: `ing-${nowId}-${i}`,
          name: String(ing.name || "Ingredient"),
          spokenQuantity: String(ing.spokenQuantity || "Not specified"),
          visualObservation: String(ing.visualObservation || "Observe uploaded video"),
          aiInterpretation: String(ing.aiInterpretation || ""),
          measurementStatus:
            ing.measurementStatus === "approximate_range" ? "approximate_range" : "unknown",
          approximateRange: ing.approximateRange ? String(ing.approximateRange) : undefined,
          confidence: (ing.confidence as "high" | "medium" | "uncertain") || "uncertain",
          timestampSec: typeof ing.timestampSec === "number" ? ing.timestampSec : undefined,
        })),
        stages: (a.stages || []).map((st: Record<string, unknown>, i: number) => {
          const fIdx =
            frames.length > 0 && typeof st.frameIndex === "number"
              ? Math.min(frames.length - 1, Math.max(0, st.frameIndex))
              : 0;
          return {
            id: `st-${nowId}-${i}`,
            timestampSec: Number(st.timestampSec) || 0,
            title: String(st.title || `Stage ${i + 1}`),
            visualObservation: String(st.visualObservation || ""),
            spokenInstruction: String(st.spokenInstruction || ""),
            confidence: (st.confidence as "high" | "medium" | "uncertain") || "medium",
            frameUrl: (frames.length > 0 && frames[fIdx]?.dataUrl) || heroFrame,
          };
        }),
        steps: (a.steps || []).map((step: Record<string, unknown>, i: number) => {
          const fIdx =
            frames.length > 0 && typeof step.frameIndex === "number"
              ? Math.min(frames.length - 1, Math.max(0, step.frameIndex))
              : 0;
          return {
            id: `s-${nowId}-${i}`,
            stepNumber: Number(step.stepNumber) || i + 1,
            title: String(step.title || `Step ${i + 1}`),
            instruction: String(step.instruction || ""),
            originalPhrase: String(step.originalPhrase || ""),
            timestampSec: Number(step.timestampSec) || 0,
            endSec: Number(step.endSec) || Number(step.timestampSec) + 12,
            visualCue: String(step.visualCue || ""),
            howDadiKnowsItsReady: String(step.howDadiKnowsItsReady || "Verify visually against the video."),
            tip: step.tip ? String(step.tip) : undefined,
            frameUrl: (frames.length > 0 && frames[fIdx]?.dataUrl) || heroFrame,
          };
        }),
        variations: [
          {
            id: `v-${nowId}-orig`,
            authorLabel: `${cookName.trim() || "Family"}'s Version`,
            authorName: cookName.trim() || "Family Member",
            isOriginal: true,
            dateSaved: new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" }),
            duration: a.cookTime || formatTimestamp(durationSec),
            keyIngredientsDiff: "Primary preserved version extracted from uploaded recording.",
            methodDiff: "Follows the original sequence from the video.",
            quantityNotes: "Vague phrases preserved as spoken without fabricated grams.",
            specialInstruction: familyStory.trim() || "Original family memory.",
            hasVoiceMemory: true,
          },
        ],
        completedStepIds: [],
      };

      handedOffUrlRef.current = true;
      onNotify("Memory preserved", `${memory.title} is ready in your Voice Memory Studio.`, "success");
      onMemoryCreated(memory);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not analyze this video right now.";
      setProcessError(msg);
      onNotify("Analysis paused", msg, "error");
    } finally {
      if (stageTimer !== undefined) window.clearInterval(stageTimer);
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 lg:py-12">
      <div className="pb-8 border-b border-[#E9D9C7]">
        <p className="text-xs uppercase tracking-[0.18em] text-[#C66B43] font-medium mb-2">
          Create Memory
        </p>
        <h1 className="font-display text-3xl sm:text-4xl text-[#29221E] text-balance">
          Preserve a cooking video and the voice behind it.
        </h1>
        <p className="text-sm text-[#82776E] mt-2 max-w-2xl leading-relaxed">
          Upload a family clip or record directly from your kitchen. We extract real keyframes in
          your browser and run server-side multimodal analysis while keeping your original recording
          intact—never cloning or replacing her voice.
        </p>
      </div>

      <form onSubmit={handleAnalyzeMemory} className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Video Upload / Record Studio */}
        <div className="lg:col-span-7 space-y-5">
          {!videoUrl && !isRecording && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragActive(true);
              }}
              onDragLeave={() => setIsDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragActive(false);
                handleFileSelected(e.dataTransfer.files?.[0]);
              }}
              className={`border-2 border-dashed rounded-2xl p-8 sm:p-10 text-center transition-colors ${
                isDragActive
                  ? "border-[#C66B43] bg-[#E9D9C7]/30"
                  : "border-[#E9D9C7] bg-white hover:border-[#C66B43]/70"
              }`}
            >
              <div className="w-12 h-12 rounded-full bg-[#FAF7F1] border border-[#E9D9C7] flex items-center justify-center mx-auto text-[#C66B43]">
                <Upload className="w-5 h-5" />
              </div>
              <h2 className="font-display text-2xl text-[#29221E] mt-4">
                Drop your family cooking video
              </h2>
              <p className="text-sm text-[#82776E] mt-2 max-w-sm mx-auto">
                Supports compressed MP4, MOV, WebM, and audio clips up to {MVP_MAX_MB} MB (best
                under 2 minutes to stay within Free-Tier budgets).
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#29221E] text-[#FAF7F1] rounded-lg hover:bg-[#C66B43] transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  Choose Video File
                </button>
                <button
                  type="button"
                  onClick={handleStartRecording}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#29221E] border border-[#E9D9C7] bg-[#FAF7F1] rounded-lg hover:border-[#C66B43] transition-colors"
                >
                  <Video className="w-4 h-4 text-[#C66B43]" />
                  Record With Camera
                </button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="video/*,audio/*"
                className="sr-only"
                onChange={(e) => handleFileSelected(e.target.files?.[0])}
              />
            </div>
          )}

          {/* Live Camera Recording */}
          {isRecording && (
            <div className="bg-white border border-[#E9D9C7] rounded-2xl overflow-hidden">
              <div className="relative aspect-video bg-[#29221E]">
                <video
                  ref={liveVideoRef}
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3 bg-[#29221E]/80 text-[#FAF7F1] px-3 py-1.5 rounded-lg text-xs font-mono font-tabular">
                  Recording {formatTimestamp(recordingSeconds)}
                </div>
              </div>
              <div className="p-4 flex items-center justify-between gap-4">
                <p className="text-xs text-[#82776E]">Speak naturally as you cook. Audio and video capture together.</p>
                <button
                  type="button"
                  onClick={handleStopRecording}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#A8432A] text-white rounded-lg hover:bg-[#8E3721] transition-colors whitespace-nowrap"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Stop Recording
                </button>
              </div>
            </div>
          )}

          {/* Video / Audio Preview */}
          {videoUrl && videoFile && (
            <div className="bg-white border border-[#E9D9C7] rounded-2xl overflow-hidden">
              {isVideoFile(videoFile) ? (
                <div className="relative aspect-video bg-[#29221E]">
                  <video
                    ref={previewVideoRef}
                    src={videoUrl}
                    controls
                    playsInline
                    onLoadedMetadata={(e) => setVideoDuration(e.currentTarget.duration || 0)}
                    onPlay={() => setIsPlayingPreview(true)}
                    onPause={() => setIsPlayingPreview(false)}
                    className="w-full h-full object-contain"
                  />
                </div>
              ) : (
                <div className="p-6 bg-[#F3ECE2]/60 flex flex-col gap-3">
                  <p className="font-display text-lg text-[#29221E]">Audio recording ready</p>
                  <audio
                    src={videoUrl}
                    controls
                    onLoadedMetadata={(e) => setVideoDuration(e.currentTarget.duration || 0)}
                    className="w-full"
                  />
                </div>
              )}

              <div className="p-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E9D9C7]">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#29221E] truncate">{videoFile.name}</p>
                  <p className="text-xs text-[#82776E] font-tabular">
                    {(videoFile.size / (1024 * 1024)).toFixed(1)} MB
                    {videoDuration > 0 ? ` · ${formatTimestamp(videoDuration)}` : ""}
                  </p>
                  {videoDuration > MVP_MAX_DURATION_SEC && (
                    <p className="text-[11px] text-[#A85532] mt-1">
                      Longer than 2 minutes — only up to 6 keyframes are analyzed to protect free-tier budgets.
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isVideoFile(videoFile) && (
                    <button
                      type="button"
                      onClick={togglePreviewPlayback}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#29221E] border border-[#E9D9C7] rounded-lg hover:bg-[#FAF7F1] transition-colors"
                    >
                      {isPlayingPreview ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      {isPlayingPreview ? "Pause" : "Play"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#29221E] border border-[#E9D9C7] rounded-lg hover:bg-[#FAF7F1] transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveVideo}
                    aria-label="Remove video"
                    className="inline-flex items-center justify-center p-1.5 text-[#82776E] hover:text-[#A8432A] border border-[#E9D9C7] rounded-lg transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*,audio/*"
                className="sr-only"
                onChange={(e) => handleFileSelected(e.target.files?.[0])}
              />
            </div>
          )}

          {cameraError && (
            <div className="flex items-start gap-2.5 p-4 rounded-xl bg-white border border-[#E9D9C7] text-xs text-[#A8432A]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{cameraError}</span>
            </div>
          )}

          {/* Processing Pipeline Card */}
          {(isProcessing || processError) && (
            <div className="bg-white border border-[#E9D9C7] rounded-2xl p-6">
              <h3 className="font-display text-xl text-[#29221E]">
                {isProcessing ? "Understanding this memory…" : "Analysis could not complete"}
              </h3>

              {isProcessing && (
                <ol className="mt-4 space-y-3">
                  {PROCESSING_STAGES.map((label, idx) => {
                    const done = idx < currentStageIdx;
                    const active = idx === currentStageIdx;
                    return (
                      <li key={label} className="flex items-center gap-3 text-sm">
                        {done ? (
                          <CheckCircle2 className="w-4 h-4 text-[#6B785F] shrink-0" />
                        ) : active ? (
                          <Loader2 className="w-4 h-4 text-[#C66B43] animate-spin shrink-0" />
                        ) : (
                          <span className="w-4 h-4 rounded-full border border-[#E9D9C7] shrink-0" />
                        )}
                        <span className={done ? "text-[#29221E]" : active ? "text-[#C66B43] font-medium" : "text-[#82776E]"}>
                          {idx + 1}. {label}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}

              {processError && (
                <div className="mt-3 space-y-3">
                  <div className="flex items-start gap-2.5 text-sm text-[#A8432A]">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                    <p>{processError}</p>
                  </div>
                  <p className="text-xs text-[#82776E] leading-relaxed">
                    We never pretend a video was analyzed when processing fails. You can still save
                    this original recording straight to your Voice Studio or explore the preloaded
                    demo memory.
                  </p>
                  <div className="flex flex-wrap gap-3 pt-1">
                    {videoFile && (
                      <button
                        type="button"
                        disabled={isSavingDirect}
                        onClick={handleSaveUnanalyzedRecording}
                        className="px-4 py-2 text-xs font-medium bg-[#29221E] text-[#FAF7F1] rounded-lg hover:bg-[#C66B43] disabled:opacity-60 transition-colors"
                      >
                        {isSavingDirect ? "Saving…" : "Save Original Recording Directly"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onExploreDemo}
                      className="px-4 py-2 text-xs font-medium text-[#29221E] border border-[#E9D9C7] rounded-lg hover:bg-[#FAF7F1] transition-colors"
                    >
                      Open Demo Gajar Ka Halwa
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Quick link to demo */}
          {!videoFile && !isProcessing && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 bg-[#F3ECE2]/60 border border-[#E9D9C7] rounded-xl">
              <p className="text-xs text-[#82776E]">
                No video handy right now? Explore our preloaded demo for Dadi's Gajar Ka Halwa.
              </p>
              <button
                type="button"
                onClick={onExploreDemo}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C66B43] hover:text-[#A85532] whitespace-nowrap shrink-0"
              >
                Open Demo
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Right: Recipe Information Form */}
        <div className="lg:col-span-5 bg-white border border-[#E9D9C7] rounded-2xl p-6 space-y-5">
          <h2 className="font-display text-2xl text-[#29221E]">Memory Details</h2>

          <div>
            <label htmlFor="recipe-title" className="block text-xs font-medium text-[#29221E] mb-1.5">
              Recipe name
            </label>
            <input
              id="recipe-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Dadi's Gajar Ka Halwa"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F1] border border-[#E9D9C7] rounded-lg text-[#29221E] placeholder:text-[#82776E]/70 focus:outline-none focus:ring-2 focus:ring-[#C66B43]/40"
            />
          </div>

          <div>
            <label htmlFor="cook-name" className="block text-xs font-medium text-[#29221E] mb-1.5">
              Who taught this recipe?
            </label>
            <input
              id="cook-name"
              type="text"
              value={cookName}
              onChange={(e) => setCookName(e.target.value)}
              placeholder="e.g., Dadi, Nani, Amma, Mother"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F1] border border-[#E9D9C7] rounded-lg text-[#29221E] placeholder:text-[#82776E]/70 focus:outline-none focus:ring-2 focus:ring-[#C66B43]/40"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="spoken-lang" className="block text-xs font-medium text-[#29221E] mb-1.5">
                Language spoken
              </label>
              <select
                id="spoken-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-[#FAF7F1] border border-[#E9D9C7] rounded-lg text-[#29221E] focus:outline-none focus:ring-2 focus:ring-[#C66B43]/40"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="cuisine-region" className="block text-xs font-medium text-[#29221E] mb-1.5">
                Cuisine or region
              </label>
              <input
                id="cuisine-region"
                type="text"
                value={cuisine}
                onChange={(e) => setCuisine(e.target.value)}
                placeholder="e.g., North Indian"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F1] border border-[#E9D9C7] rounded-lg text-[#29221E] placeholder:text-[#82776E]/70 focus:outline-none focus:ring-2 focus:ring-[#C66B43]/40"
              />
            </div>
          </div>

          <div>
            <label htmlFor="family-story" className="block text-xs font-medium text-[#29221E] mb-1.5">
              Optional family story
            </label>
            <textarea
              id="family-story"
              rows={3}
              value={familyStory}
              onChange={(e) => setFamilyStory(e.target.value)}
              placeholder="When does your family make this dish? Any memories attached to the kitchen?"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F1] border border-[#E9D9C7] rounded-lg text-[#29221E] placeholder:text-[#82776E]/70 focus:outline-none focus:ring-2 focus:ring-[#C66B43]/40 resize-none"
            />
          </div>

          <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={consentGiven}
              onChange={(e) => setConsentGiven(e.target.checked)}
              className="mt-0.5 rounded border-[#E9D9C7] accent-[#C66B43]"
            />
            <span className="text-xs text-[#82776E] leading-relaxed">
              I have permission from the family member in this recording to preserve their original
              audio and cooking video for private family use.
            </span>
          </label>

          <button
            type="submit"
            disabled={isProcessing}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-medium bg-[#C66B43] text-white rounded-lg hover:bg-[#A85532] disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Processing Memory…
              </>
            ) : (
              "Understand This Memory"
            )}
          </button>

          <div className="flex items-center gap-2 text-[11px] text-[#82776E] pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#6B785F] shrink-0" />
            <span>API keys stay strictly on the server. No synthetic voice cloning is performed.</span>
          </div>
        </div>
      </form>
    </div>
  );
};
