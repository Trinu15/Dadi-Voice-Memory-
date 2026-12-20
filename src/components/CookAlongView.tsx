import React, { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Circle,
  Volume2,
  ArrowLeft,
} from "lucide-react";
import { NavRoute, RecipeMemory } from "../types/memory";
import { formatTimestamp } from "../utils/media";
import { SafeImage } from "./SafeImage";

interface CookAlongViewProps {
  memory: RecipeMemory;
  onToggleStepComplete: (memoryId: string, stepId: string) => void;
  onNavigate: (route: NavRoute) => void;
  onOpenVoiceAtTime: (timeSec: number) => void;
  onNotify: (title: string, description?: string, variant?: "success" | "info" | "error") => void;
}

export const CookAlongView: React.FC<CookAlongViewProps> = ({
  memory,
  onToggleStepComplete,
  onNavigate,
  onOpenVoiceAtTime,
  onNotify,
}) => {
  const hiddenVideoRef = useRef<HTMLVideoElement | null>(null);
  const stopCheckRef = useRef<(() => void) | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [isPlayingClip, setIsPlayingClip] = useState(false);

  const steps = memory.steps;
  const currentStep = steps[Math.min(stepIdx, Math.max(0, steps.length - 1))];
  const completedIds = memory.completedStepIds || [];
  const isCompleted = currentStep ? completedIds.includes(currentStep.id) : false;
  const completedCount = steps.filter((s) => completedIds.includes(s.id)).length;
  const progressPct = steps.length > 0 ? Math.round((completedCount / steps.length) * 100) : 0;

  const stopHiddenPlayback = () => {
    setIsPlayingClip(false);
    if (hiddenVideoRef.current) {
      hiddenVideoRef.current.pause();
      if (stopCheckRef.current) {
        hiddenVideoRef.current.removeEventListener("timeupdate", stopCheckRef.current);
        stopCheckRef.current = null;
      }
    }
  };

  useEffect(() => {
    setStepIdx(0);
    stopHiddenPlayback();
  }, [memory.id]);

  useEffect(() => {
    stopHiddenPlayback();
  }, [stepIdx]);

  useEffect(() => {
    return () => {
      if (hiddenVideoRef.current && stopCheckRef.current) {
        hiddenVideoRef.current.removeEventListener("timeupdate", stopCheckRef.current);
      }
    };
  }, []);

  if (!currentStep) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-3xl text-[#29221E]">No steps ready yet</h1>
        <button
          type="button"
          onClick={() => onNavigate("recipe-detail")}
          className="mt-6 px-5 py-2.5 text-sm font-medium bg-[#29221E] text-[#FAF7F1] rounded-lg"
        >
          Back to Recipe
        </button>
      </div>
    );
  }

  const handleListen = () => {
    if (memory.videoObjectUrl && hiddenVideoRef.current) {
      const vid = hiddenVideoRef.current;
      if (stopCheckRef.current) {
        vid.removeEventListener("timeupdate", stopCheckRef.current);
        stopCheckRef.current = null;
      }
      if (isPlayingClip && !vid.paused) {
        vid.pause();
        setIsPlayingClip(false);
        return;
      }
      vid.currentTime = currentStep.timestampSec;
      vid.play().catch(() => {});
      setIsPlayingClip(true);
      const stopCheck = () => {
        if (vid.currentTime >= currentStep.endSec) {
          vid.pause();
          setIsPlayingClip(false);
          vid.removeEventListener("timeupdate", stopCheck);
          stopCheckRef.current = null;
        }
      };
      stopCheckRef.current = stopCheck;
      vid.addEventListener("timeupdate", stopCheck);
      return;
    }

    onOpenVoiceAtTime(currentStep.timestampSec);
    onNotify(
      "Synced to Voice Studio",
      "Upload an original recording to hear real voice playback during Cook Along.",
      "info"
    );
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-6 lg:py-10">
      {memory.videoObjectUrl && (
        <video
          ref={hiddenVideoRef}
          src={memory.videoObjectUrl}
          onPause={() => setIsPlayingClip(false)}
          onEnded={() => setIsPlayingClip(false)}
          className="hidden"
        />
      )}

      {/* Calm Header & Progress */}
      <div className="flex items-center justify-between gap-4 pb-5">
        <button
          type="button"
          onClick={() => onNavigate("recipe-detail")}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#82776E] hover:text-[#29221E] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to {memory.title}
        </button>
        <span className="font-mono font-tabular text-xs text-[#82776E]">
          {completedCount} / {steps.length} completed
        </span>
      </div>

      <div className="h-1.5 w-full bg-[#E9D9C7] rounded-full overflow-hidden">
        <div
          className="h-full bg-[#C66B43] rounded-full transition-all duration-300"
          style={{ width: `${completedCount === 0 ? 0 : Math.max(4, progressPct)}%` }}
        />
      </div>

      {/* Main Step Card */}
      <article className="mt-8 bg-white border border-[#E9D9C7] rounded-2xl overflow-hidden">
        <div className="relative aspect-[16/9] sm:aspect-[21/10] bg-[#F3ECE2]">
          <SafeImage
            src={currentStep.frameUrl || memory.heroImage}
            alt={currentStep.title}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#29221E]/65 via-transparent to-transparent" />
          <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-3 text-[#FAF7F1]">
            <p className="text-xs uppercase tracking-[0.18em] font-medium">
              Step {currentStep.stepNumber} of {steps.length}
            </p>
            <p className="font-mono font-tabular text-xs text-[#E9D9C7]">
              {formatTimestamp(currentStep.timestampSec)}
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-10">
          <h1 className="font-display text-3xl sm:text-4xl text-[#29221E] leading-tight text-balance">
            {currentStep.title}
          </h1>
          <p className="text-base sm:text-lg text-[#29221E]/90 leading-relaxed mt-4 max-w-2xl">
            {currentStep.instruction}
          </p>

          {/* Original Voice Quote */}
          <div className="mt-7 p-5 rounded-xl bg-[#FAF7F1] border border-[#E9D9C7] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.15em] text-[#82776E]">
                {memory.cookName} says
              </p>
              <p className="font-display italic text-xl text-[#29221E] mt-1">
                “{currentStep.originalPhrase}”
              </p>
            </div>
            <button
              type="button"
              onClick={handleListen}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium bg-[#C66B43] text-white rounded-lg hover:bg-[#A85532] transition-colors whitespace-nowrap shrink-0"
            >
              <Volume2 className="w-4 h-4" />
              {isPlayingClip ? "Playing…" : "Listen to Dadi"}
            </button>
          </div>

          {/* Special Interaction: How Dadi knows it's ready */}
          <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-6 pt-6 border-t border-[#E9D9C7]">
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-[#6B785F] font-medium">
                How Dadi knows it's ready
              </p>
              <p className="text-sm text-[#29221E] leading-relaxed mt-2">
                {currentStep.howDadiKnowsItsReady}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-[#82776E] font-medium">
                Expected visual appearance
              </p>
              <p className="text-sm text-[#82776E] leading-relaxed mt-2">
                {currentStep.visualCue}
              </p>
            </div>
          </div>

          {currentStep.tip && (
            <p className="mt-5 text-xs text-[#82776E] leading-relaxed">
              <strong className="font-medium text-[#29221E]">Gentle reminder: </strong>
              {currentStep.tip}
            </p>
          )}

          {/* Note on visual estimates */}
          <p className="mt-4 text-[11px] text-[#82776E]">
            Visual readiness cues reflect what is seen in the recording and do not replace personal
            judgment or food-safety checks.
          </p>

          {/* Controls */}
          <div className="mt-8 pt-6 border-t border-[#E9D9C7] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <button
              type="button"
              disabled={stepIdx === 0}
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-medium text-[#29221E] border border-[#E9D9C7] rounded-lg hover:bg-[#FAF7F1] disabled:opacity-40 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous Step
            </button>

            <button
              type="button"
              onClick={() => onToggleStepComplete(memory.id, currentStep.id)}
              className={`inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium rounded-lg transition-colors ${
                isCompleted
                  ? "bg-[#89977C]/20 text-[#49553E] border border-[#89977C]/50"
                  : "bg-[#FAF7F1] text-[#29221E] border border-[#E9D9C7] hover:border-[#89977C]"
              }`}
            >
              {isCompleted ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-[#6B785F]" />
                  Completed
                </>
              ) : (
                <>
                  <Circle className="w-4 h-4 text-[#82776E]" />
                  Mark as Completed
                </>
              )}
            </button>

            <button
              type="button"
              disabled={stepIdx === steps.length - 1}
              onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-3 text-sm font-medium bg-[#29221E] text-[#FAF7F1] rounded-lg hover:bg-[#C66B43] disabled:opacity-40 transition-colors"
            >
              Next Step
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </article>

      {/* Compact step jumper */}
      <div className="mt-6 flex items-center justify-center gap-2 flex-wrap">
        {steps.map((s, idx) => {
          const done = completedIds.includes(s.id);
          const active = idx === stepIdx;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setStepIdx(idx)}
              className={`w-9 h-9 rounded-lg text-xs font-mono font-tabular transition-colors border ${
                active
                  ? "bg-[#29221E] text-[#FAF7F1] border-[#29221E]"
                  : done
                  ? "bg-[#89977C]/20 text-[#49553E] border-[#89977C]/40"
                  : "bg-white text-[#82776E] border-[#E9D9C7] hover:border-[#C66B43]"
              }`}
              aria-label={`Jump to step ${s.stepNumber}`}
            >
              {s.stepNumber}
            </button>
          );
        })}
      </div>

      {completedCount === steps.length && (
        <div className="mt-8 text-center py-6 px-4 bg-[#F3ECE2]/70 border border-[#E9D9C7] rounded-2xl">
          <p className="font-display text-2xl text-[#29221E]">All steps completed.</p>
          <p className="font-display italic text-sm text-[#82776E] mt-1">
            “Technology can generate recipes. But only Dadi Voice Memory preserves the way your
            family makes them.”
          </p>
        </div>
      )}
    </div>
  );
};
