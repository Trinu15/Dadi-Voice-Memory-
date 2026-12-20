import React, { useEffect, useRef, useState } from "react";
import {
  ChefHat,
  AudioLines,
  Volume2,
  GitBranch,
  Plus,
  Camera,
  Loader2,
  AlertCircle,
  Check,
  Edit3,
  X,
} from "lucide-react";
import { CookingCheckResult, NavRoute, RecipeMemory, RecipeVariation } from "../types/memory";
import { confidenceLabel, fileToDataUrl, formatTimestamp } from "../utils/media";
import { SafeImage } from "./SafeImage";

interface RecipeDetailViewProps {
  memory: RecipeMemory;
  onNavigate: (route: NavRoute) => void;
  onUpdateIngredientQuantity: (memoryId: string, ingredientId: string, value: string) => void;
  onAddVariation: (memoryId: string, variation: RecipeVariation) => void;
  onOpenVoiceAtTime: (timeSec: number) => void;
  onNotify: (title: string, description?: string, variant?: "success" | "info" | "error") => void;
}

export const RecipeDetailView: React.FC<RecipeDetailViewProps> = ({
  memory,
  onNavigate,
  onUpdateIngredientQuantity,
  onAddVariation,
  onOpenVoiceAtTime,
  onNotify,
}) => {
  const hiddenVideoRef = useRef<HTMLVideoElement | null>(null);
  const checkFileInputRef = useRef<HTMLInputElement | null>(null);
  const stopCheckRef = useRef<(() => void) | null>(null);

  const [playingStepId, setPlayingStepId] = useState<string | null>(null);
  const [editingIngId, setEditingIngId] = useState<string | null>(null);
  const [draftQty, setDraftQty] = useState("");

  // Add Recipe DNA variation state
  const [showAddVariation, setShowAddVariation] = useState(false);
  const [varLabel, setVarLabel] = useState("My Version");
  const [varAuthor, setVarAuthor] = useState("");
  const [varDuration, setVarDuration] = useState("");
  const [varIngredients, setVarIngredients] = useState("");
  const [varMethod, setVarMethod] = useState("");
  const [varNotes, setVarNotes] = useState("");

  // "What Went Wrong?" Photo Check state
  const [checkImageDataUrl, setCheckImageDataUrl] = useState<string | null>(null);
  const [checkStageId, setCheckStageId] = useState<string>(memory.steps[Math.min(4, memory.steps.length - 1)]?.id || "");
  const [checkNote, setCheckNote] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<CookingCheckResult | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);

  useEffect(() => {
    setCheckStageId(memory.steps[Math.min(4, memory.steps.length - 1)]?.id || "");
    setCheckImageDataUrl(null);
    setCheckResult(null);
    setCheckError(null);
    setCheckNote("");
    setEditingIngId(null);
    setDraftQty("");
    setShowAddVariation(false);
    setPlayingStepId(null);
    if (hiddenVideoRef.current && stopCheckRef.current) {
      hiddenVideoRef.current.pause();
      hiddenVideoRef.current.removeEventListener("timeupdate", stopCheckRef.current);
      stopCheckRef.current = null;
    }
  }, [memory.id]);

  useEffect(() => {
    return () => {
      if (hiddenVideoRef.current && stopCheckRef.current) {
        hiddenVideoRef.current.removeEventListener("timeupdate", stopCheckRef.current);
      }
    };
  }, []);

  const handleListenToStep = (stepId: string, startSec: number, endSec: number) => {
    if (memory.videoObjectUrl && hiddenVideoRef.current) {
      const vid = hiddenVideoRef.current;
      if (stopCheckRef.current) {
        vid.removeEventListener("timeupdate", stopCheckRef.current);
        stopCheckRef.current = null;
      }
      if (playingStepId === stepId && !vid.paused) {
        vid.pause();
        setPlayingStepId(null);
        return;
      }
      vid.currentTime = startSec;
      vid.play().catch(() => {});
      setPlayingStepId(stepId);
      const stopCheck = () => {
        if (vid.currentTime >= endSec) {
          vid.pause();
          setPlayingStepId(null);
          vid.removeEventListener("timeupdate", stopCheck);
          stopCheckRef.current = null;
        }
      };
      stopCheckRef.current = stopCheck;
      vid.addEventListener("timeupdate", stopCheck);
      return;
    }

    // For demo memories without uploaded audio, jump cleanly to Voice Studio synced timeline
    onOpenVoiceAtTime(startSec);
    onNotify(
      "Opened in Voice Memory Studio",
      "Demo recordings do not generate fake voice audio. Upload a real video to play original speech directly.",
      "info"
    );
  };

  const handleSaveQty = (ingId: string) => {
    if (draftQty.trim()) {
      onUpdateIngredientQuantity(memory.id, ingId, draftQty.trim());
      onNotify("Measurement confirmed", "Saved alongside the original spoken phrase.", "success");
    }
    setEditingIngId(null);
  };

  const handleCreateVariation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!varAuthor.trim() || !varMethod.trim()) {
      onNotify("Complete variation details", "Please add your name and what changed in your method.", "error");
      return;
    }
    const newVar: RecipeVariation = {
      id: `var-${Date.now()}`,
      authorLabel: varLabel.trim() || "Family Variation",
      authorName: varAuthor.trim(),
      isOriginal: false,
      dateSaved: new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" }),
      duration: varDuration.trim() || memory.cookTime,
      keyIngredientsDiff: varIngredients.trim() || "Same core ingredients as original.",
      methodDiff: varMethod.trim(),
      quantityNotes: varNotes.trim() || "Personal family adjustment.",
      specialInstruction: varNotes.trim() || "Preserved independently alongside the original recipe.",
      hasVoiceMemory: false,
    };
    onAddVariation(memory.id, newVar);
    setShowAddVariation(false);
    setVarAuthor("");
    setVarDuration("");
    setVarIngredients("");
    setVarMethod("");
    setVarNotes("");
    onNotify("Variation added", "Saved separately without altering the original heirloom version.", "success");
  };

  const handleCheckPhotoSelected = async (file: File | null | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setCheckError("Please upload a JPG, PNG, or WebP photo of your cooking pan.");
      if (checkFileInputRef.current) checkFileInputRef.current.value = "";
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setCheckError("Please keep cooking photos under 10 MB so comparison stays fast and reliable.");
      if (checkFileInputRef.current) checkFileInputRef.current.value = "";
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      setCheckImageDataUrl(dataUrl);
      setCheckResult(null);
      setCheckError(null);
    } catch {
      setCheckError("Could not read this photo.");
    } finally {
      if (checkFileInputRef.current) checkFileInputRef.current.value = "";
    }
  };

  const handleRunCookingCheck = async () => {
    if (!checkImageDataUrl) {
      setCheckError("Upload a photo of your current cooking stage first.");
      return;
    }
    setIsChecking(true);
    setCheckError(null);
    setCheckResult(null);
    const stageStep = memory.steps.find((s) => s.id === checkStageId) || memory.steps[0];
    try {
      const res = await fetch("/api/check-cooking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageDataUrl: checkImageDataUrl,
          recipeTitle: memory.title,
          targetStageTitle: stageStep?.title || "Current stage",
          expectedCue: stageStep?.visualCue || "",
          userNote: checkNote.trim(),
        }),
      });
      const rawText = await res.text();
      let data: Record<string, unknown> = {};
      try {
        data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
      } catch {
        throw new Error(res.ok ? "Server returned an unreadable response." : "Server error comparing photo.");
      }
      if (!res.ok) {
        throw new Error(typeof data?.error === "string" ? data.error : "Could not compare cooking photo.");
      }
      setCheckResult(data as unknown as CookingCheckResult);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Photo comparison failed.";
      setCheckError(msg);
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 lg:py-12">
      {/* Hidden native media element solely for playing real uploaded clip segments */}
      {memory.videoObjectUrl && (
        <video
          ref={hiddenVideoRef}
          src={memory.videoObjectUrl}
          onPause={() => setPlayingStepId(null)}
          onEnded={() => setPlayingStepId(null)}
          className="hidden"
        />
      )}

      {/* Editorial Recipe Header */}
      <header className="pb-8 border-b border-[#E9D9C7]">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#82776E] mb-3">
          <span className="uppercase tracking-[0.16em] text-[#C66B43] font-medium">
            {memory.cuisine}
          </span>
          <span aria-hidden="true">·</span>
          <span>{memory.cookName}</span>
          <span aria-hidden="true">·</span>
          <span>{memory.language}</span>
          <span aria-hidden="true">·</span>
          <span>{memory.isDemo ? "Demonstration recipe" : "Uploaded family memory"}</span>
        </div>

        <h1 className="font-display text-4xl sm:text-5xl text-[#29221E] leading-[1.08] text-balance">
          {memory.title}
        </h1>
        <p className="font-display italic text-lg text-[#82776E] mt-2.5 max-w-2xl">
          {memory.subtitle}
        </p>

        <div className="flex flex-wrap items-center gap-3 mt-6">
          <button
            type="button"
            onClick={() => onNavigate("cook-along")}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#C66B43] text-white rounded-lg hover:bg-[#A85532] transition-colors whitespace-nowrap"
          >
            <ChefHat className="w-4 h-4" />
            Start Cook Along
          </button>
          <button
            type="button"
            onClick={() => onNavigate("voice-studio")}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-white text-[#29221E] border border-[#E9D9C7] rounded-lg hover:border-[#C66B43] transition-colors whitespace-nowrap"
          >
            <AudioLines className="w-4 h-4 text-[#C66B43]" />
            Open Voice Studio
          </button>
        </div>
      </header>

      {/* Hero Photo + Metadata */}
      <div className="mt-8 rounded-2xl overflow-hidden bg-[#F3ECE2] aspect-[16/9]">
        <SafeImage
          src={memory.heroImage}
          alt={memory.title}
          className="w-full h-full object-cover"
        />
      </div>

      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-6 py-6 border-b border-[#E9D9C7] text-sm">
        <div>
          <dt className="text-xs text-[#82776E]">Prep time</dt>
          <dd className="font-medium text-[#29221E] font-tabular mt-0.5">{memory.prepTime}</dd>
        </div>
        <div>
          <dt className="text-xs text-[#82776E]">Cook time</dt>
          <dd className="font-medium text-[#29221E] font-tabular mt-0.5">{memory.cookTime}</dd>
        </div>
        <div>
          <dt className="text-xs text-[#82776E]">Difficulty</dt>
          <dd className="font-medium text-[#29221E] mt-0.5">{memory.difficulty}</dd>
        </div>
        <div>
          <dt className="text-xs text-[#82776E]">Servings</dt>
          <dd className="font-medium text-[#29221E] mt-0.5">{memory.servings}</dd>
        </div>
      </dl>

      <p className="text-base text-[#29221E]/90 leading-[1.75] max-w-2xl mt-8">
        {memory.description}
      </p>

      {memory.familyStory && (
        <p className="font-display italic text-lg text-[#82776E] leading-relaxed max-w-2xl mt-5 pt-5 border-t border-[#E9D9C7]">
          “{memory.familyStory}”
        </p>
      )}

      {/* Ingredients + Instructions Editorial Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 mt-12">
        {/* Ingredients (PinchSense-honest) */}
        <aside className="lg:col-span-4">
          <div className="bg-white border border-[#E9D9C7] rounded-2xl p-6 lg:sticky lg:top-8">
            <h2 className="font-display text-2xl text-[#29221E]">Ingredients</h2>
            <p className="text-xs text-[#82776E] mt-1 leading-relaxed">
              Amounts appear only when supported by visual evidence or confirmed by your family.
            </p>

            {memory.ingredients.length === 0 ? (
              <p className="text-sm text-[#82776E] mt-5">
                No ingredients recorded yet for this memory.
              </p>
            ) : (
              <ul className="mt-5 divide-y divide-[#E9D9C7]">
                {memory.ingredients.map((ing) => (
                  <li key={ing.id} className="py-3.5 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-[#29221E]">{ing.name}</p>
                      {editingIngId !== ing.id && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingIngId(ing.id);
                            setDraftQty(ing.userConfirmedQuantity || "");
                          }}
                          aria-label={`Edit measurement for ${ing.name}`}
                          className="text-[#82776E] hover:text-[#C66B43] shrink-0 p-0.5"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <p className="text-xs italic text-[#82776E]">
                      “{ing.spokenQuantity}” — as instructed
                    </p>

                    {ing.userConfirmedQuantity ? (
                      <p className="text-xs text-[#6B785F] font-medium">
                        Confirmed: {ing.userConfirmedQuantity}
                      </p>
                    ) : ing.approximateRange ? (
                      <p className="text-xs text-[#29221E]/80">{ing.approximateRange}</p>
                    ) : null}

                    {editingIngId === ing.id && (
                      <div className="flex items-center gap-1.5 pt-1.5">
                        <input
                          type="text"
                          value={draftQty}
                          onChange={(e) => setDraftQty(e.target.value)}
                          placeholder="Add family measurement"
                          className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-[#FAF7F1] border border-[#E9D9C7] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C66B43]/40"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveQty(ing.id)}
                          aria-label="Save"
                          className="p-1.5 bg-[#29221E] text-white rounded-lg"
                        >
                          <Check className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingIngId(null)}
                          aria-label="Cancel"
                          className="p-1.5 border border-[#E9D9C7] text-[#82776E] rounded-lg"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        {/* Instructions */}
        <section className="lg:col-span-8 space-y-8">
          <div>
            <h2 className="font-display text-3xl text-[#29221E]">Instructions</h2>
            <p className="text-xs text-[#82776E] mt-1">
              {memory.isDemo
                ? "Demonstration steps showing voice-anchored guidance."
                : "Grounded in your uploaded family cooking recording."}
            </p>
          </div>

          <ol className="space-y-8">
            {memory.steps.map((step) => (
              <li key={step.id} className="pb-8 border-b border-[#E9D9C7] last:border-b-0">
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="font-display text-2xl text-[#29221E]">
                    <span className="text-[#C66B43] font-tabular mr-2">
                      Step {step.stepNumber}:
                    </span>
                    {step.title}
                  </h3>
                  <span className="font-mono font-tabular text-xs text-[#82776E] shrink-0">
                    {formatTimestamp(step.timestampSec)}
                  </span>
                </div>

                <p className="text-sm sm:text-[15px] text-[#29221E]/90 leading-[1.7] mt-3 max-w-2xl">
                  {step.instruction}
                </p>

                {/* Spoken instruction & Listen button */}
                <div className="mt-4 bg-white border border-[#E9D9C7] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[11px] uppercase tracking-[0.14em] text-[#82776E] mb-1">
                      {memory.cookName} says
                    </p>
                    <p className="font-display italic text-base text-[#29221E]">
                      “{step.originalPhrase}”
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleListenToStep(step.id, step.timestampSec, step.endSec)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#FAF7F1] text-[#29221E] border border-[#E9D9C7] rounded-lg hover:border-[#C66B43] hover:text-[#C66B43] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#C66B43]" />
                    {playingStepId === step.id ? "Playing…" : "Listen to Dadi"}
                  </button>
                </div>

                {/* Visual cooking cue */}
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                  {step.frameUrl && (
                    <div className="sm:col-span-4 aspect-[4/3] rounded-xl overflow-hidden bg-[#F3ECE2]">
                      <SafeImage
                        src={step.frameUrl}
                        alt={`Visual reference for ${step.title}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className={step.frameUrl ? "sm:col-span-8 space-y-2 text-xs leading-relaxed" : "sm:col-span-12 space-y-2 text-xs leading-relaxed"}>
                    <p className="text-[#29221E]">
                      <span className="font-medium text-[#82776E]">Visual reference: </span>
                      {step.visualCue}
                    </p>
                    <p className="text-[#29221E]">
                      <span className="font-medium text-[#6B785F]">How she knows it's ready: </span>
                      {step.howDadiKnowsItsReady}
                    </p>
                    {step.tip && (
                      <p className="text-[#82776E]">
                        <span className="font-medium">Note: </span>
                        {step.tip}
                      </p>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {/* RECIPE DNA — Family Recipe Comparison */}
      <section className="mt-16 pt-12 border-t border-[#E9D9C7]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#C66B43] font-medium mb-2">
              <GitBranch className="w-3.5 h-3.5" />
              <span>Recipe DNA</span>
            </div>
            <h2 className="font-display text-3xl text-[#29221E]">Family Variations, Side by Side</h2>
            <p className="text-sm text-[#82776E] mt-1">
              Each generation's variation is preserved independently—the original recipe is never overwritten.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddVariation((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-white border border-[#E9D9C7] text-[#29221E] rounded-lg hover:border-[#C66B43] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-[#C66B43]" />
            Add Family Version
          </button>
        </div>

        {showAddVariation && (
          <form
            onSubmit={handleCreateVariation}
            className="bg-white border border-[#E9D9C7] rounded-2xl p-6 mb-6 grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            <div>
              <label className="block text-xs font-medium text-[#29221E] mb-1">Version label</label>
              <input
                type="text"
                value={varLabel}
                onChange={(e) => setVarLabel(e.target.value)}
                placeholder="e.g., Sister's Version"
                className="w-full px-3 py-2 text-sm bg-[#FAF7F1] border border-[#E9D9C7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#29221E] mb-1">Family member name</label>
              <input
                type="text"
                value={varAuthor}
                onChange={(e) => setVarAuthor(e.target.value)}
                placeholder="e.g., Priya Sharma"
                className="w-full px-3 py-2 text-sm bg-[#FAF7F1] border border-[#E9D9C7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#29221E] mb-1">Duration</label>
              <input
                type="text"
                value={varDuration}
                onChange={(e) => setVarDuration(e.target.value)}
                placeholder="e.g., 45 min total"
                className="w-full px-3 py-2 text-sm bg-[#FAF7F1] border border-[#E9D9C7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#29221E] mb-1">Ingredient changes</label>
              <input
                type="text"
                value={varIngredients}
                onChange={(e) => setVarIngredients(e.target.value)}
                placeholder="e.g., Uses coconut sugar"
                className="w-full px-3 py-2 text-sm bg-[#FAF7F1] border border-[#E9D9C7] rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#29221E] mb-1">Method difference</label>
              <textarea
                rows={2}
                value={varMethod}
                onChange={(e) => setVarMethod(e.target.value)}
                placeholder="Describe how your version differs in technique or pan choice..."
                className="w-full px-3 py-2 text-sm bg-[#FAF7F1] border border-[#E9D9C7] rounded-lg resize-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#29221E] mb-1">Notes or special instruction</label>
              <input
                type="text"
                value={varNotes}
                onChange={(e) => setVarNotes(e.target.value)}
                placeholder="Any reminder for next time"
                className="w-full px-3 py-2 text-sm bg-[#FAF7F1] border border-[#E9D9C7] rounded-lg"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddVariation(false)}
                className="px-4 py-2 text-xs font-medium border border-[#E9D9C7] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium bg-[#29221E] text-[#FAF7F1] rounded-lg hover:bg-[#C66B43]"
              >
                Save Independently
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {memory.variations.map((v) => (
            <div
              key={v.id}
              className={`bg-white rounded-2xl p-6 border ${
                v.isOriginal ? "border-[#C66B43]/60" : "border-[#E9D9C7]"
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs text-[#82776E]">
                <span className="font-medium text-[#C66B43]">
                  {v.isOriginal ? "Original heirloom" : "Saved variation"}
                </span>
                <span>{v.dateSaved}</span>
              </div>
              <h3 className="font-display text-2xl text-[#29221E] mt-1">{v.authorLabel}</h3>
              <p className="text-xs text-[#82776E]">{v.authorName}</p>

              <dl className="mt-5 space-y-3 text-xs leading-relaxed border-t border-[#E9D9C7] pt-4">
                <div>
                  <dt className="text-[#82776E] font-medium">Duration</dt>
                  <dd className="text-[#29221E] font-tabular">{v.duration}</dd>
                </div>
                <div>
                  <dt className="text-[#82776E] font-medium">Ingredients</dt>
                  <dd className="text-[#29221E]">{v.keyIngredientsDiff}</dd>
                </div>
                <div>
                  <dt className="text-[#82776E] font-medium">Method</dt>
                  <dd className="text-[#29221E]">{v.methodDiff}</dd>
                </div>
                <div>
                  <dt className="text-[#82776E] font-medium">Measurements</dt>
                  <dd className="text-[#29221E]">{v.quantityNotes}</dd>
                </div>
                <div>
                  <dt className="text-[#82776E] font-medium">Special note</dt>
                  <dd className="italic text-[#29221E]">“{v.specialInstruction}”</dd>
                </div>
              </dl>

              <p className="mt-4 pt-3 border-t border-[#E9D9C7] text-[11px] text-[#6B785F]">
                {v.hasVoiceMemory ? "Original voice memory linked" : "Written variation"}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* WHAT WENT WRONG? — Optional Multimodal Cooking Photo Check */}
      <section className="mt-16 pt-12 border-t border-[#E9D9C7]">
        <div className="bg-white border border-[#E9D9C7] rounded-2xl p-6 sm:p-8">
          <div className="max-w-2xl">
            <p className="text-xs uppercase tracking-[0.16em] text-[#89977C] font-medium mb-2">
              Optional Cooking Assistant
            </p>
            <h2 className="font-display text-3xl text-[#29221E]">What went wrong?</h2>
            <p className="text-sm text-[#82776E] mt-2 leading-relaxed">
              Upload a photo of your pan to compare its visible colour, moisture, and texture
              against a reference stage. Feedback is strictly visual—never making claims about
              taste, smell, or food safety.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6 items-start">
            <div className="lg:col-span-6 space-y-4">
              <div>
                <label htmlFor="check-stage" className="block text-xs font-medium text-[#29221E] mb-1.5">
                  Compare against which step?
                </label>
                <select
                  id="check-stage"
                  value={checkStageId}
                  onChange={(e) => setCheckStageId(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-[#FAF7F1] border border-[#E9D9C7] rounded-lg"
                >
                  {memory.steps.map((s) => (
                    <option key={s.id} value={s.id}>
                      Step {s.stepNumber}: {s.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="check-note" className="block text-xs font-medium text-[#29221E] mb-1.5">
                  Optional note
                </label>
                <input
                  id="check-note"
                  type="text"
                  value={checkNote}
                  onChange={(e) => setCheckNote(e.target.value)}
                  placeholder="e.g., Does the milk look reduced enough?"
                  className="w-full px-3 py-2.5 text-sm bg-[#FAF7F1] border border-[#E9D9C7] rounded-lg"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={isChecking}
                  onClick={() => checkFileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#FAF7F1] border border-[#E9D9C7] text-[#29221E] rounded-lg hover:border-[#C66B43] disabled:opacity-50 transition-colors"
                >
                  <Camera className="w-4 h-4 text-[#C66B43]" />
                  {checkImageDataUrl ? "Change Photo" : "Upload Pan Photo"}
                </button>
                <button
                  type="button"
                  disabled={!checkImageDataUrl || isChecking}
                  onClick={handleRunCookingCheck}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#29221E] text-[#FAF7F1] rounded-lg hover:bg-[#C66B43] disabled:opacity-50 transition-colors"
                >
                  {isChecking && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Compare With Reference Stage
                </button>
              </div>

              <input
                ref={checkFileInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => handleCheckPhotoSelected(e.target.files?.[0])}
              />

              {checkError && (
                <div className="flex items-start gap-2 text-xs text-[#A8432A]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{checkError}</span>
                </div>
              )}
            </div>

            <div className="lg:col-span-6 space-y-4">
              {checkImageDataUrl ? (
                <div className="aspect-[16/10] rounded-xl overflow-hidden bg-[#F3ECE2]">
                  <img
                    src={checkImageDataUrl}
                    alt="Uploaded current cooking stage"
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="aspect-[16/10] rounded-xl border border-dashed border-[#E9D9C7] bg-[#FAF7F1] flex items-center justify-center p-6 text-center">
                  <p className="text-xs text-[#82776E] max-w-xs">
                    Your current cooking photo will appear here beside the visual comparison notes.
                  </p>
                </div>
              )}

              {checkResult && (
                <div className="bg-[#FAF7F1] border border-[#E9D9C7] rounded-xl p-5 space-y-2.5 text-xs leading-relaxed">
                  <p className="text-[#82776E]">{confidenceLabel(checkResult.confidence)}</p>
                  <p className="text-[#29221E]">
                    <strong className="font-medium">Observed appearance:</strong>{" "}
                    {checkResult.observedAppearance}
                  </p>
                  <p className="text-[#29221E]">
                    <strong className="font-medium">Difference vs reference:</strong>{" "}
                    {checkResult.observedDifference}
                  </p>
                  <p className="text-[#29221E]">
                    <strong className="font-medium">Suggested next step:</strong>{" "}
                    {checkResult.suggestedNextAction}
                  </p>
                  <p className="text-[#82776E] italic pt-1 border-t border-[#E9D9C7]">
                    {checkResult.visualCaveat}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
