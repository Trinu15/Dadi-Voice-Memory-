import React from "react";
import { ArrowRight, PlusCircle, AudioLines, ChefHat, Clock } from "lucide-react";
import { NavRoute, RecipeMemory } from "../types/memory";
import { SafeImage } from "./SafeImage";

interface DashboardViewProps {
  memories: RecipeMemory[];
  onNavigate: (route: NavRoute) => void;
  onSelectMemory: (id: string, targetRoute: NavRoute) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  memories,
  onNavigate,
  onSelectMemory,
}) => {
  const featured =
    memories.find((m) => m.id === "gajar-ka-halwa-demo") || memories[0];
  const totalVoiceSegments = memories.reduce((sum, m) => sum + m.transcript.length, 0);
  const realCount = memories.filter((m) => !m.isDemo).length;
  const continueMemory =
    memories.find((m) => (m.completedStepIds?.length || 0) > 0 && (m.completedStepIds?.length || 0) < m.steps.length) ||
    featured;

  const continueDone = continueMemory?.completedStepIds?.length || 0;
  const continueTotal = continueMemory?.steps.length || 1;
  const continuePct = Math.round((continueDone / continueTotal) * 100);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 lg:py-12">
      {/* Warm Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-8 border-b border-[#E9D9C7]">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#C66B43] font-medium mb-2">
            My Kitchen
          </p>
          <h1 className="font-display text-3xl sm:text-4xl text-[#29221E] text-balance">
            Welcome back to your family cookbook.
          </h1>
          <p className="text-sm text-[#82776E] mt-2">
            A calm shelf for heirloom dishes, saved cooking sessions, and original voices.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate("create")}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium bg-[#29221E] text-[#FAF7F1] rounded-lg hover:bg-[#C66B43] transition-colors whitespace-nowrap shrink-0"
        >
          <PlusCircle className="w-4 h-4" />
          Create New Memory
        </button>
      </div>

      {/* Quiet Editorial Summary Strip (clean unboxed metrics, tabular numerals) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 py-7 border-b border-[#E9D9C7]">
        <div>
          <p className="text-xs text-[#82776E]">Saved Family Recipes</p>
          <p className="font-display text-3xl text-[#29221E] font-tabular mt-1">{memories.length}</p>
        </div>
        <div>
          <p className="text-xs text-[#82776E]">Preserved Voice Moments</p>
          <p className="font-display text-3xl text-[#29221E] font-tabular mt-1">{totalVoiceSegments}</p>
        </div>
        <div>
          <p className="text-xs text-[#82776E]">Uploaded Recordings</p>
          <p className="font-display text-3xl text-[#29221E] font-tabular mt-1">{realCount}</p>
        </div>
        <div>
          <p className="text-xs text-[#82776E]">Family Languages</p>
          <p className="font-display text-3xl text-[#29221E] font-tabular mt-1">
            {new Set(memories.map((m) => m.language)).size}
          </p>
        </div>
      </div>

      {/* Featured Recipe Card */}
      {featured && (
        <section className="mt-10">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-2xl text-[#29221E]">Featured Memory</h2>
            {featured.isDemo && (
              <span className="text-xs text-[#82776E]">Demo sample data</span>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 bg-white border border-[#E9D9C7] rounded-2xl overflow-hidden items-stretch">
            <div className="lg:col-span-6 aspect-[16/10] lg:aspect-auto lg:min-h-[320px] bg-[#F3ECE2]">
              <SafeImage
                src={featured.heroImage}
                alt={featured.title}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#82776E] mb-3">
                  <span>{featured.cuisine}</span>
                  <span aria-hidden="true">·</span>
                  <span>{featured.language}</span>
                  <span aria-hidden="true">·</span>
                  <span>{featured.cookName}</span>
                </div>
                <h3 className="font-display text-3xl text-[#29221E] leading-tight">
                  {featured.title}
                </h3>
                <p className="text-sm text-[#82776E] leading-relaxed mt-3">
                  {featured.description}
                </p>

                <dl className="grid grid-cols-3 gap-4 mt-6 pt-5 border-t border-[#E9D9C7] text-xs">
                  <div>
                    <dt className="text-[#82776E]">Duration</dt>
                    <dd className="text-[#29221E] font-medium font-tabular mt-0.5">
                      {featured.cookTime}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#82776E]">Difficulty</dt>
                    <dd className="text-[#29221E] font-medium mt-0.5">{featured.difficulty}</dd>
                  </div>
                  <div>
                    <dt className="text-[#82776E]">Steps</dt>
                    <dd className="text-[#29221E] font-medium font-tabular mt-0.5">
                      {featured.steps.length} steps
                    </dd>
                  </div>
                </dl>

                <p className="text-xs text-[#6B785F] mt-4">
                  {featured.hasOriginalMedia
                    ? "Original voice recording attached"
                    : `${featured.transcript.length} timestamped demo voice cues ready`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 mt-7">
                <button
                  type="button"
                  onClick={() => onSelectMemory(featured.id, "recipe-detail")}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#29221E] text-[#FAF7F1] rounded-lg hover:bg-[#C66B43] transition-colors whitespace-nowrap"
                >
                  View Recipe
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onSelectMemory(featured.id, "voice-studio")}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#29221E] border border-[#E9D9C7] rounded-lg hover:bg-[#FAF7F1] transition-colors whitespace-nowrap"
                >
                  <AudioLines className="w-4 h-4 text-[#C66B43]" />
                  Open Voice Studio
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Continue Cooking + Recently Saved */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-12">
        {/* Continue Cooking */}
        <section className="lg:col-span-5">
          <h2 className="font-display text-2xl text-[#29221E] mb-4">Continue Cooking</h2>
          {continueMemory ? (
            <div className="bg-white border border-[#E9D9C7] rounded-2xl p-6 flex flex-col justify-between h-[calc(100%-3rem)]">
              <div>
                <div className="flex items-center gap-2 text-xs text-[#82776E] mb-2">
                  <ChefHat className="w-3.5 h-3.5 text-[#C66B43]" />
                  <span>Cook Along Mode</span>
                </div>
                <h3 className="font-display text-2xl text-[#29221E]">{continueMemory.title}</h3>
                <p className="text-sm text-[#82776E] mt-2 leading-relaxed">
                  Step through one clear cooking stage at a time with visual readiness cues and
                  synchronized voice segments.
                </p>

                <div className="mt-6">
                  <div className="flex items-center justify-between text-xs text-[#82776E] mb-2">
                    <span className="font-tabular">
                      {continueDone} of {continueTotal} steps completed
                    </span>
                    <span className="font-mono font-tabular">{continuePct}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-[#F3ECE2] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#C66B43] rounded-full transition-all duration-300"
                      style={{ width: `${continueDone === 0 ? 0 : Math.max(4, continuePct)}%` }}
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectMemory(continueMemory.id, "cook-along")}
                className="mt-7 w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium bg-[#C66B43] text-white rounded-lg hover:bg-[#A85532] transition-colors"
              >
                Resume Cook Along
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : null}
        </section>

        {/* Recently Created Recipes */}
        <section className="lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-2xl text-[#29221E]">Recent Family Memories</h2>
            <button
              type="button"
              onClick={() => onNavigate("recipes")}
              className="text-xs font-medium text-[#C66B43] hover:text-[#A85532] transition-colors"
            >
              View all recipes
            </button>
          </div>

          <div className="divide-y divide-[#E9D9C7] bg-white border border-[#E9D9C7] rounded-2xl overflow-hidden">
            {memories.length === 0 ? (
              <div className="p-8 text-center">
                <p className="font-display text-xl text-[#29221E]">Your cookbook shelf is empty</p>
                <p className="text-xs text-[#82776E] mt-1.5">
                  Create a new memory to save a family dish and original voice recording.
                </p>
              </div>
            ) : (
            memories.slice(0, 4).map((memory) => (
              <div
                key={memory.id}
                className="p-4 sm:p-5 flex items-center gap-4 hover:bg-[#FAF7F1]/70 transition-colors"
              >
                <div className="w-20 h-16 rounded-lg overflow-hidden bg-[#F3ECE2] shrink-0">
                  <SafeImage
                    src={memory.heroImage}
                    alt={memory.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onSelectMemory(memory.id, "recipe-detail")}
                    className="font-display text-lg text-[#29221E] hover:text-[#C66B43] transition-colors text-left truncate block w-full"
                  >
                    {memory.title}
                  </button>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#82776E] mt-1">
                    <span>{memory.cookName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {memory.cookTime}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{memory.isDemo ? "Demo data" : "Uploaded"}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectMemory(memory.id, "voice-studio")}
                  className="px-3 py-2 text-xs font-medium text-[#29221E] border border-[#E9D9C7] rounded-lg hover:border-[#C66B43] transition-colors whitespace-nowrap shrink-0 hidden sm:inline-flex items-center gap-1.5"
                >
                  <AudioLines className="w-3.5 h-3.5 text-[#C66B43]" />
                  Listen
                </button>
              </div>
            ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
