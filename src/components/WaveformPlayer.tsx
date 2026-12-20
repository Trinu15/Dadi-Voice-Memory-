import React from "react";
import { Play, Pause, RotateCcw, Volume2, Upload } from "lucide-react";
import { formatTimestamp } from "../utils/media";

interface WaveformPlayerProps {
  bars: number[];
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  isDemo: boolean;
  hasOriginalAudio: boolean;
  activeSegmentRange?: { start: number; end: number; label?: string } | null;
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  onReplaySegment?: () => void;
  onUploadClick?: () => void;
  compact?: boolean;
}

export const WaveformPlayer: React.FC<WaveformPlayerProps> = ({
  bars,
  currentTime,
  duration,
  isPlaying,
  isDemo,
  hasOriginalAudio,
  activeSegmentRange,
  onTogglePlay,
  onSeek,
  onReplaySegment,
  onUploadClick,
  compact = false,
}) => {
  const safeDuration = Math.max(1, duration, currentTime);
  const progressRatio = Math.min(1, Math.max(0, currentTime / safeDuration));

  const handleWaveformClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * safeDuration);
  };

  return (
    <div className="bg-white border border-[#E9D9C7] rounded-2xl p-4 sm:p-5">
      {/* Subtle honest provenance line */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs text-[#82776E]">
        <div className="flex items-center gap-2 min-w-0">
          <Volume2 className="w-3.5 h-3.5 text-[#C66B43] shrink-0" />
          <span className="truncate font-medium text-[#29221E]">
            {hasOriginalAudio
              ? "Original recorded voice track"
              : "Demo waveform timeline — upload a video for real voice playback"}
          </span>
        </div>
        {activeSegmentRange && (
          <span className="font-mono font-tabular text-[11px] text-[#C66B43] shrink-0">
            Segment {formatTimestamp(activeSegmentRange.start)}–{formatTimestamp(activeSegmentRange.end)}
          </span>
        )}
      </div>

      {/* Interactive Waveform */}
      <div
        role="slider"
        aria-label="Voice timeline scrubber"
        aria-valuemin={0}
        aria-valuemax={Math.round(safeDuration)}
        aria-valuenow={Math.round(currentTime)}
        tabIndex={0}
        onClick={handleWaveformClick}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") onSeek(Math.min(safeDuration, currentTime + 5));
          if (e.key === "ArrowLeft") onSeek(Math.max(0, currentTime - 5));
          if (e.key === " ") {
            e.preventDefault();
            onTogglePlay();
          }
        }}
        className={`relative flex items-center gap-[2px] sm:gap-[3px] w-full cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C66B43]/50 rounded-lg px-1 ${
          compact ? "h-14" : "h-20"
        }`}
      >
        {/* Active segment backdrop highlight */}
        {activeSegmentRange && (
          <div
            className="absolute inset-y-0 rounded-md bg-[#E9D9C7]/55 pointer-events-none transition-all duration-200"
            style={{
              left: `${(activeSegmentRange.start / safeDuration) * 100}%`,
              width: `${Math.max(
                2,
                ((activeSegmentRange.end - activeSegmentRange.start) / safeDuration) * 100
              )}%`,
            }}
          />
        )}

        {bars.map((heightRatio, idx) => {
          const barTime = (idx / Math.max(1, bars.length)) * safeDuration;
          const isPast = barTime <= currentTime;
          const inSegment =
            activeSegmentRange &&
            barTime >= activeSegmentRange.start &&
            barTime <= activeSegmentRange.end;

          let barColor = "bg-[#E9D9C7]";
          if (isPast) {
            barColor = "bg-[#C66B43]";
          } else if (inSegment) {
            barColor = "bg-[#89977C]";
          }

          return (
            <div
              key={idx}
              className={`relative z-10 flex-1 rounded-full transition-colors duration-150 ${barColor} ${
                isPlaying && isPast && idx > progressRatio * bars.length - 4 ? "wave-bar-active" : ""
              }`}
              style={{
                height: `${Math.max(14, Math.round(heightRatio * 100))}%`,
                animationDelay: `${(idx % 5) * 90}ms`,
              }}
            />
          );
        })}
      </div>

      {/* Controls row */}
      <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-3 border-t border-[#E9D9C7]/70">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#29221E] text-[#FAF7F1] hover:bg-[#C66B43] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C66B43]"
            aria-label={isPlaying ? "Pause playback" : "Play timeline"}
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>

          {onReplaySegment && activeSegmentRange && (
            <button
              type="button"
              onClick={onReplaySegment}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#29221E] border border-[#E9D9C7] rounded-lg hover:bg-[#FAF7F1] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Replay segment
            </button>
          )}

          <div className="font-mono font-tabular text-xs text-[#29221E] ml-1">
            <span>{formatTimestamp(currentTime)}</span>
            <span className="text-[#82776E] mx-1">/</span>
            <span className="text-[#82776E]">{formatTimestamp(safeDuration)}</span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs text-[#82776E]">
          {isDemo && !hasOriginalAudio && onUploadClick ? (
            <button
              type="button"
              onClick={onUploadClick}
              className="inline-flex items-center gap-1.5 text-[#C66B43] hover:text-[#A85532] font-medium transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload real recording
            </button>
          ) : (
            <span className="italic font-display text-[13px] text-[#82776E]">
              Her voice. Preserved without synthesis.
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
