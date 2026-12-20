import React, { useMemo, useState } from "react";
import { Search, PlusCircle, AudioLines, Clock, ArrowRight } from "lucide-react";
import { NavRoute, RecipeMemory } from "../types/memory";
import { SafeImage } from "./SafeImage";

interface RecipesListViewProps {
  memories: RecipeMemory[];
  onNavigate: (route: NavRoute) => void;
  onSelectMemory: (id: string, route: NavRoute) => void;
}

export const RecipesListView: React.FC<RecipesListViewProps> = ({
  memories,
  onNavigate,
  onSelectMemory,
}) => {
  const [query, setQuery] = useState("");
  const [languageFilter, setLanguageFilter] = useState("All");
  const [sourceFilter, setSourceFilter] = useState<"all" | "uploaded" | "demo">("all");

  const languages = useMemo(
    () => ["All", ...Array.from(new Set(memories.map((m) => m.language)))],
    [memories]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return memories.filter((m) => {
      if (languageFilter !== "All" && m.language !== languageFilter) return false;
      if (sourceFilter === "uploaded" && m.isDemo) return false;
      if (sourceFilter === "demo" && !m.isDemo) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.cookName.toLowerCase().includes(q) ||
        m.cuisine.toLowerCase().includes(q) ||
        m.ingredients.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [memories, query, languageFilter, sourceFilter]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 lg:py-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#E9D9C7]">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#C66B43] font-medium mb-2">
            My Recipes
          </p>
          <h1 className="font-display text-3xl sm:text-4xl text-[#29221E]">
            Every dish saved in your kitchen.
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("create")}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#29221E] text-[#FAF7F1] rounded-lg hover:bg-[#C66B43] transition-colors whitespace-nowrap shrink-0"
        >
          <PlusCircle className="w-4 h-4" />
          Add Recipe
        </button>
      </div>

      {/* Search & Filter Bar */}
      <div className="mt-6 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#82776E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search recipes, ingredients, or family members..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#E9D9C7] rounded-lg text-[#29221E] placeholder:text-[#82776E]/75 focus:outline-none focus:ring-2 focus:ring-[#C66B43]/40"
          />
        </div>

        <select
          aria-label="Filter by language"
          value={languageFilter}
          onChange={(e) => setLanguageFilter(e.target.value)}
          className="px-3.5 py-2.5 text-sm bg-white border border-[#E9D9C7] rounded-lg text-[#29221E] focus:outline-none focus:ring-2 focus:ring-[#C66B43]/40"
        >
          {languages.map((lang) => (
            <option key={lang} value={lang}>
              {lang === "All" ? "All languages" : lang}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1 p-1 bg-[#F3ECE2] rounded-lg shrink-0">
          {(
            [
              { id: "all", label: "All" },
              { id: "uploaded", label: "Uploaded" },
              { id: "demo", label: "Demo" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSourceFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                sourceFilter === tab.id ? "bg-white text-[#29221E]" : "text-[#82776E] hover:text-[#29221E]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="mt-12 bg-white border border-[#E9D9C7] rounded-2xl p-12 text-center">
          <p className="font-display text-2xl text-[#29221E]">No matching recipes found</p>
          <p className="text-sm text-[#82776E] mt-2">
            Try clearing your filters or preserve a new cooking video.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setLanguageFilter("All");
              setSourceFilter("all");
            }}
            className="mt-5 px-4 py-2 text-xs font-medium border border-[#E9D9C7] rounded-lg hover:bg-[#FAF7F1]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((m) => (
            <article
              key={m.id}
              className="bg-white border border-[#E9D9C7] rounded-2xl overflow-hidden flex flex-col"
            >
              <button
                type="button"
                onClick={() => onSelectMemory(m.id, "recipe-detail")}
                className="aspect-[4/3] w-full bg-[#F3ECE2] overflow-hidden block text-left"
              >
                <SafeImage
                  src={m.heroImage}
                  alt={m.title}
                  className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-300"
                />
              </button>

              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#82776E]">
                    <span>{m.cookName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{m.language}</span>
                    <span aria-hidden="true">·</span>
                    <span>{m.isDemo ? "Demo" : "Original"}</span>
                  </div>
                  <h2 className="font-display text-2xl text-[#29221E] mt-1.5 leading-snug">
                    {m.title}
                  </h2>
                  <p className="text-xs text-[#82776E] leading-relaxed mt-2 line-clamp-2">
                    {m.subtitle}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-[#E9D9C7] flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 text-[#82776E] font-tabular">
                    <Clock className="w-3.5 h-3.5" />
                    {m.cookTime}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectMemory(m.id, "voice-studio")}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[#29221E] border border-[#E9D9C7] rounded-lg hover:border-[#C66B43] transition-colors"
                      aria-label={`Open voice studio for ${m.title}`}
                    >
                      <AudioLines className="w-3.5 h-3.5 text-[#C66B43]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectMemory(m.id, "recipe-detail")}
                      className="inline-flex items-center gap-1 text-[#C66B43] hover:text-[#A85532] font-medium"
                    >
                      Open
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
