import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Volume2,
  Eye,
  Scale,
  AlertCircle,
  BookOpen,
  ChefHat,
  Edit3,
  Check,
  X,
} from "lucide-react";
import { NavRoute, RecipeMemory } from "../types/memory";
import { confidenceLabel, formatTimestamp } from "../utils/media";
import { WaveformPlayer } from "./WaveformPlayer";
import { SafeImage } from "./SafeImage";

interface VoiceStudioViewProps {
  memories: RecipeMemory[];
  activeMemory: RecipeMemory;
  initialFocusTab?: "timeline" | "pinchsense";
  initialSeekSec?: number | null;
  onSelectMemoryId: (id: string) => void;
  onUpdateIngredientQuantity: (memoryId: string, ingredientId: string, value: string) => void;
  onNavigate: (route: NavRoute) => void;
  onNotify: (title: string, description?: string, variant?: "success" | "info" | "error") => void;
}

export const VoiceStudioView: React.FC<VoiceStudioViewProps> = ({
  memories,
  activeMemory,
  initialFocusTab = "timeline",
  initialSeekSec = null,
  onSelectMemoryId,
  onUpdateIngredientQuantity,
  onNavigate,
  onNotify,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [currentTime, setCurrentTime] = useState(
    initialSeekSec ?? (activeMemory.transcript[0]?.timestampSec || 0)
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [segmentEndStop, setSegmentEndStop] = useState<number | null>(null);
  const [activeTranscriptId, setActiveTranscriptId] = useState<string | null>(
    activeMemory.transcript[0]?.id || null
  );
  const [centerTab, setCenterTab] = useState<"timeline" | "pinchsense">(initialFocusTab);
  const [mobilePanel, setMobilePanel] = useState<"video" | "timeline" | "transcript">("video");

  // Editing PinchSense quantity inline
  const [editingIngId, setEditingIngId] = useState<string | null>(null);
  const [draftQuantity, setDraftQuantity] = useState("");

  useEffect(() => {
    const startSec = initialSeekSec ?? (activeMemory.transcript[0]?.timestampSec || 0);
    setCurrentTime(startSec);
    const matching = activeMemory.transcript.find(
      (s) => startSec >= s.timestampSec && startSec <= s.endSec
    );
    setActiveTranscriptId(matching?.id || activeMemory.transcript[0]?.id || null);
    setIsPlaying(false);
    setSegmentEndStop(null);
    setEditingIngId(null);
    setDraftQuantity("");
  }, [activeMemory.id, initialSeekSec]);

  useEffect(() => {
    setCenterTab(initialFocusTab);
  }, [initialFocusTab]);

  // Real video element sync OR honest demo timeline progression
  useEffect(() => {
    if (!isPlaying) return;
    const vid = videoRef.current;
    if (activeMemory.videoObjectUrl && vid) {
      vid.play().catch(() => setIsPlaying(false));
      return;
    }

    // Demo preview playhead progression (visual sync only — no fake synthetic audio!)
    const timer = window.setInterval(() => {
      setCurrentTime((prev) => prev + 0.5);
    }, 500);
    return () => window.clearInterval(timer);
  }, [isPlaying, activeMemory.videoObjectUrl]);

  // Stop demo playback cleanly at segment end or total duration outside the state updater
  useEffect(() => {
    if (!isPlaying || activeMemory.videoObjectUrl) return;
    if (segmentEndStop !== null && currentTime >= segmentEndStop) {
      setCurrentTime(segmentEndStop);
      setIsPlaying(false);
      setSegmentEndStop(null);
    } else if (currentTime >= activeMemory.totalDurationSec) {
      setCurrentTime(0);
      setIsPlaying(false);
    }
  }, [currentTime, isPlaying, activeMemory.videoObjectUrl, activeMemory.totalDurationSec, segmentEndStop]);

  // Keep transcript highlight synchronized to currentTime
  useEffect(() => {
    const matched = activeMemory.transcript.find(
      (seg) => currentTime >= seg.timestampSec && currentTime <= seg.endSec
    );
    if (matched && matched.id !== activeTranscriptId) {
      setActiveTranscriptId(matched.id);
    }
  }, [currentTime, activeMemory.transcript, activeTranscriptId]);

  const activeTranscript = useMemo(
    () =>
      activeMemory.transcript.find((t) => t.id === activeTranscriptId) ||
      activeMemory.transcript[0] ||
      null,
    [activeMemory.transcript, activeTranscriptId]
  );

  const activeStageIndex = useMemo(() => {
    let idx = 0;
    for (let i = 0; i < activeMemory.stages.length; i++) {
      if (currentTime >= activeMemory.stages[i].timestampSec) {
        idx = i;
      }
    }
    return idx;
  }, [activeMemory.stages, currentTime]);

  const activeStage = activeMemory.stages[activeStageIndex] || null;

  const seekToTime = (sec: number, autoPlay = false, stopAtSec?: number | null) => {
    const vid = videoRef.current;
    const maxDuration =
      activeMemory.videoObjectUrl && vid && Number.isFinite(vid.duration) && vid.duration > 0
        ? Math.max(activeMemory.totalDurationSec, vid.duration)
        : activeMemory.totalDurationSec;
    const bounded = Math.max(0, Math.min(maxDuration, sec));
    setCurrentTime(bounded);
    setSegmentEndStop(stopAtSec ?? null);
    if (activeMemory.videoObjectUrl && vid) {
      vid.currentTime = bounded;
      if (autoPlay) {
        vid
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => {
            setIsPlaying(false);
            onNotify("Playback blocked", "Click play directly on the player to start audio.", "info");
          });
      }
    } else if (autoPlay) {
      setIsPlaying(true);
    }
  };

  const handleTogglePlay = () => {
    const vid = videoRef.current;
    if (activeMemory.videoObjectUrl && vid) {
      if (vid.paused) {
        vid
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => setIsPlaying(false));
      } else {
        vid.pause();
        setIsPlaying(false);
      }
      return;
    }
    setSegmentEndStop(null);
    setIsPlaying((prev) => !prev);
  };

  const handleListenSegment = (startSec: number, endSec: number, transcriptId?: string) => {
    if (transcriptId) setActiveTranscriptId(transcriptId);
    seekToTime(startSec, true, endSec);
    if (!activeMemory.hasOriginalMedia) {
      onNotify(
        "Demo timeline synced",
        "No synthetic voice is generated for demos. Upload a family video to hear original recorded speech.",
        "info"
      );
    }
  };

  const handleSaveManualQuantity = (ingId: string) => {
    if (!draftQuantity.trim()) {
      setEditingIngId(null);
      return;
    }
    onUpdateIngredientQuantity(activeMemory.id, ingId, draftQuantity.trim());
    setEditingIngId(null);
    onNotify("Measurement saved", "Updated as a family-confirmed quantity.", "success");
  };

  const currentFrameUrl = activeStage?.frameUrl || activeMemory.heroImage;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
      {/* Studio Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E9D9C7]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#82776E] mb-1.5">
            <span className="uppercase tracking-[0.16em] text-[#C66B43] font-medium">
              Voice Memory Studio
            </span>
            <span aria-hidden="true">·</span>
            <span>{activeMemory.isDemo ? "Demonstration sample" : "Uploaded original memory"}</span>
            <span aria-hidden="true">·</span>
            <span>{activeMemory.language}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl text-[#29221E] truncate">
            {activeMemory.title}
          </h1>
          <p className="font-display italic text-sm text-[#82776E] mt-1">
            Her words. Her voice. Her way of cooking. Preserved.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            aria-label="Select saved memory"
            value={activeMemory.id}
            onChange={(e) => onSelectMemoryId(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-[#E9D9C7] rounded-lg text-[#29221E] focus:outline-none focus:ring-2 focus:ring-[#C66B43]/40 max-w-[220px]"
          >
            {memories.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title} {m.isDemo ? "(Demo)" : ""}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => onNavigate("recipe-detail")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#29221E] bg-white border border-[#E9D9C7] rounded-lg hover:border-[#C66B43] transition-colors whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#C66B43]" />
            View Recipe
          </button>
          <button
            type="button"
            onClick={() => onNavigate("cook-along")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#29221E] text-[#FAF7F1] rounded-lg hover:bg-[#C66B43] transition-colors whitespace-nowrap"
          >
            <ChefHat className="w-3.5 h-3.5" />
            Cook Along
          </button>
        </div>
      </div>

      {/* Synchronized Waveform Player */}
      <div className="mt-6">
        <WaveformPlayer
          bars={activeMemory.waveformBars}
          currentTime={currentTime}
          duration={activeMemory.totalDurationSec}
          isPlaying={isPlaying}
          isDemo={activeMemory.isDemo}
          hasOriginalAudio={Boolean(activeMemory.videoObjectUrl)}
          activeSegmentRange={
            activeTranscript
              ? { start: activeTranscript.timestampSec, end: activeTranscript.endSec }
              : null
          }
          onTogglePlay={handleTogglePlay}
          onSeek={(sec) => seekToTime(sec, false, null)}
          onReplaySegment={
            activeTranscript
              ? () => handleListenSegment(activeTranscript.timestampSec, activeTranscript.endSec, activeTranscript.id)
              : undefined
          }
          onUploadClick={() => onNavigate("create")}
        />
      </div>

      {/* Mobile panel selector */}
      <div className="lg:hidden flex items-center gap-1 p-1 bg-[#F3ECE2] rounded-xl mt-5">
        {(
          [
            { id: "video", label: "Video & Frame" },
            { id: "timeline", label: "Timeline & Pinch" },
            { id: "transcript", label: "Transcript" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMobilePanel(tab.id)}
            className={`flex-1 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              mobilePanel === tab.id ? "bg-white text-[#29221E] shadow-xs" : "text-[#82776E]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 3-Panel Synchronized AI Analysis Workspace */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT PANEL: Video / Reference Frame Preview */}
        <section
          className={`lg:col-span-4 space-y-4 ${
            mobilePanel === "video" ? "block" : "hidden lg:block"
          }`}
        >
          <div className="bg-white border border-[#E9D9C7] rounded-2xl overflow-hidden">
            <div className="relative aspect-[4/3] bg-[#29221E]">
              {activeMemory.videoObjectUrl ? (
                <video
                  ref={videoRef}
                  src={activeMemory.videoObjectUrl}
                  poster={activeMemory.heroImage}
                  playsInline
                  onTimeUpdate={(e) => {
                    const t = e.currentTarget.currentTime;
                    setCurrentTime(t);
                    if (segmentEndStop !== null && t >= segmentEndStop) {
                      e.currentTarget.pause();
                      setIsPlaying(false);
                      setSegmentEndStop(null);
                    }
                  }}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onEnded={() => {
                    setIsPlaying(false);
                    setSegmentEndStop(null);
                  }}
                  className="w-full h-full object-contain"
                />
              ) : (
                <>
                  <SafeImage
                    src={currentFrameUrl}
                    alt={activeStage?.title || activeMemory.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#29221E]/75 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2 text-[#FAF7F1]">
                    <div>
                      <p className="text-[11px] text-[#E9D9C7] font-mono font-tabular">
                        {formatTimestamp(currentTime)} · Demo reference frame
                      </p>
                      <p className="font-display text-lg leading-tight">
                        {activeStage?.title || activeMemory.title}
                      </p>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Frame navigation */}
            <div className="p-4 flex items-center justify-between gap-2 border-t border-[#E9D9C7]">
              <button
                type="button"
                disabled={activeStageIndex <= 0}
                onClick={() => {
                  const prev = activeMemory.stages[Math.max(0, activeStageIndex - 1)];
                  if (prev) seekToTime(prev.timestampSec, false);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#29221E] border border-[#E9D9C7] rounded-lg hover:bg-[#FAF7F1] disabled:opacity-40 transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev Frame
              </button>
              <span className="font-mono font-tabular text-xs text-[#82776E]">
                Stage {activeStageIndex + 1} / {Math.max(1, activeMemory.stages.length)}
              </span>
              <button
                type="button"
                disabled={activeStageIndex >= activeMemory.stages.length - 1}
                onClick={() => {
                  const next = activeMemory.stages[Math.min(activeMemory.stages.length - 1, activeStageIndex + 1)];
                  if (next) seekToTime(next.timestampSec, false);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#29221E] border border-[#E9D9C7] rounded-lg hover:bg-[#FAF7F1] disabled:opacity-40 transition-colors"
              >
                Next Frame
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Honest Evidence Separation Box */}
          <div className="bg-white border border-[#E9D9C7] rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-lg text-[#29221E]">Evidence Separation</h2>
            <p className="text-xs text-[#82776E] leading-relaxed">{activeMemory.analysisSummary}</p>
            <div className="pt-3 border-t border-[#E9D9C7] flex items-start gap-2 text-xs text-[#82776E]">
              <AlertCircle className="w-4 h-4 text-[#C66B43] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <strong className="text-[#29221E] font-medium">Uncertain / not inferred:</strong>{" "}
                {activeMemory.uncertaintyNote}
              </p>
            </div>
          </div>
        </section>

        {/* CENTRE PANEL: CookState Vision Timeline + PinchSense AI */}
        <section
          className={`lg:col-span-4 bg-white border border-[#E9D9C7] rounded-2xl overflow-hidden ${
            mobilePanel === "timeline" ? "block" : "hidden lg:block"
          }`}
        >
          <div className="p-3 border-b border-[#E9D9C7] flex items-center gap-1 bg-[#FAF7F1]/70">
            <button
              type="button"
              onClick={() => setCenterTab("timeline")}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                centerTab === "timeline"
                  ? "bg-white text-[#29221E] border border-[#E9D9C7]"
                  : "text-[#82776E] hover:text-[#29221E]"
              }`}
            >
              <Eye className="w-3.5 h-3.5 text-[#C66B43]" />
              CookState Vision
            </button>
            <button
              type="button"
              onClick={() => setCenterTab("pinchsense")}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                centerTab === "pinchsense"
                  ? "bg-white text-[#29221E] border border-[#E9D9C7]"
                  : "text-[#82776E] hover:text-[#29221E]"
              }`}
            >
              <Scale className="w-3.5 h-3.5 text-[#C66B43]" />
              PinchSense AI
            </button>
          </div>

          <div className="max-h-[540px] overflow-y-auto studio-scroll divide-y divide-[#E9D9C7]">
            {centerTab === "timeline" ? (
              activeMemory.stages.map((stage, idx) => {
                const isSelected = idx === activeStageIndex;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => seekToTime(stage.timestampSec, false)}
                    className={`w-full text-left p-4 transition-colors ${
                      isSelected ? "bg-[#FAF7F1]" : "hover:bg-[#FAF7F1]/60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-tabular text-[#C66B43] font-medium">
                        {formatTimestamp(stage.timestampSec)}
                      </span>
                      <span className="text-[#82776E]">{confidenceLabel(stage.confidence)}</span>
                    </div>
                    <h3 className="font-display text-lg text-[#29221E] mt-1">{stage.title}</h3>
                    <div className="mt-2.5 space-y-1.5 text-xs leading-relaxed">
                      <p className="text-[#29221E]">
                        <span className="text-[#82776E] font-medium">Visibly shows: </span>
                        {stage.visualObservation}
                      </p>
                      <p className="italic text-[#82776E]">
                        <span className="not-italic font-medium">Spoken cue: </span>“
                        {stage.spokenInstruction}”
                      </p>
                    </div>
                  </button>
                );
              })
            ) : activeMemory.ingredients.length === 0 ? (
              <div className="p-6 text-center text-sm text-[#82776E]">
                No ingredient quantities extracted yet for this recording.
              </div>
            ) : (
              activeMemory.ingredients.map((ing) => (
                <div key={ing.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-lg text-[#29221E]">{ing.name}</h3>
                      <p className="text-[11px] text-[#82776E]">
                        {confidenceLabel(ing.confidence)}
                        {typeof ing.timestampSec === "number"
                          ? ` · ${formatTimestamp(ing.timestampSec)}`
                          : ""}
                      </p>
                    </div>
                    {editingIngId !== ing.id && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingIngId(ing.id);
                          setDraftQuantity(ing.userConfirmedQuantity || "");
                        }}
                        className="inline-flex items-center gap-1 text-xs text-[#C66B43] hover:text-[#A85532] shrink-0"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Confirm
                      </button>
                    )}
                  </div>

                  <dl className="space-y-1.5 text-xs leading-relaxed">
                    <div>
                      <dt className="text-[#82776E] font-medium inline">Original spoken phrase: </dt>
                      <dd className="italic text-[#29221E] inline">“{ing.spokenQuantity}”</dd>
                    </div>
                    <div>
                      <dt className="text-[#82776E] font-medium inline">Visual observation: </dt>
                      <dd className="text-[#29221E] inline">{ing.visualObservation}</dd>
                    </div>
                    <div>
                      <dt className="text-[#82776E] font-medium inline">AI interpretation: </dt>
                      <dd className="text-[#29221E] inline">{ing.aiInterpretation}</dd>
                    </div>
                    <div>
                      <dt className="text-[#82776E] font-medium inline">Measurement: </dt>
                      <dd className="text-[#29221E] inline">
                        {ing.userConfirmedQuantity
                          ? `${ing.userConfirmedQuantity} (family confirmed)`
                          : ing.measurementStatus === "approximate_range" && ing.approximateRange
                          ? `${ing.approximateRange}`
                          : "Exact measurement not available from the video."}
                      </dd>
                    </div>
                  </dl>

                  {editingIngId === ing.id && (
                    <div className="flex items-center gap-2 pt-2">
                      <input
                        type="text"
                        value={draftQuantity}
                        onChange={(e) => setDraftQuantity(e.target.value)}
                        placeholder="e.g., 2 tbsp melted ghee"
                        className="flex-1 px-2.5 py-1.5 text-xs bg-[#FAF7F1] border border-[#E9D9C7] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C66B43]/40"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveManualQuantity(ing.id)}
                        aria-label="Save measurement"
                        className="p-1.5 rounded-lg bg-[#29221E] text-white hover:bg-[#C66B43]"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingIngId(null)}
                        aria-label="Cancel edit"
                        className="p-1.5 rounded-lg border border-[#E9D9C7] text-[#82776E]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        {/* RIGHT PANEL: Timestamped Original Transcript */}
        <section
          className={`lg:col-span-4 bg-white border border-[#E9D9C7] rounded-2xl overflow-hidden ${
            mobilePanel === "transcript" ? "block" : "hidden lg:block"
          }`}
        >
          <div className="px-4 py-3.5 border-b border-[#E9D9C7] bg-[#FAF7F1]/70 flex items-center justify-between">
            <h2 className="font-display text-lg text-[#29221E]">Spoken Transcript</h2>
            <span className="text-xs text-[#82776E] font-tabular">
              {activeMemory.transcript.length} segments
            </span>
          </div>

          <div className="max-h-[540px] overflow-y-auto studio-scroll divide-y divide-[#E9D9C7]">
            {activeMemory.transcript.map((seg) => {
              const active = seg.id === activeTranscriptId;
              return (
                <div
                  key={seg.id}
                  onClick={() => {
                    setActiveTranscriptId(seg.id);
                    seekToTime(seg.timestampSec, false, seg.endSec);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setActiveTranscriptId(seg.id);
                      seekToTime(seg.timestampSec, false, seg.endSec);
                    }
                  }}
                  className={`p-4 cursor-pointer transition-colors ${
                    active ? "bg-[#FAF7F1]" : "hover:bg-[#FAF7F1]/55"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="font-mono font-tabular text-xs text-[#C66B43] font-medium">
                      {formatTimestamp(seg.timestampSec)}
                    </span>
                    <span className="text-[11px] text-[#82776E]">
                      {seg.sourceNote || confidenceLabel(seg.confidence)}
                    </span>
                  </div>
                  <p className="font-display italic text-base text-[#29221E] leading-snug">
                    “{seg.text}”
                  </p>
                  <p className="text-xs text-[#82776E] mt-1.5 leading-relaxed">
                    {seg.englishTranslation}
                  </p>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleListenSegment(seg.timestampSec, seg.endSec, seg.id);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white text-[#29221E] border border-[#E9D9C7] rounded-lg hover:border-[#C66B43] hover:text-[#C66B43] transition-colors"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-[#C66B43]" />
                      Listen to Dadi
                    </button>
                    {seg.linkedStepId && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onNavigate("recipe-detail");
                        }}
                        className="text-[11px] text-[#82776E] hover:text-[#29221E] transition-colors"
                      >
                        Linked step →
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
