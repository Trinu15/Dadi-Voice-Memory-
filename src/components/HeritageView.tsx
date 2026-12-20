import React, { useEffect, useMemo, useState } from "react";
import { Edit3, Trash2, AudioLines, ArrowRight, X } from "lucide-react";
import { HERITAGE_COLLECTIONS } from "../data/demoMemories";
import { HeritageCollection, NavRoute, RecipeMemory } from "../types/memory";
import { SafeImage } from "./SafeImage";
import { ConfirmDialog } from "./ConfirmDialog";

interface HeritageViewProps {
  memories: RecipeMemory[];
  onSelectMemory: (id: string, route: NavRoute) => void;
  onUpdateMemoryMeta: (
    id: string,
    updates: Partial<Pick<RecipeMemory, "title" | "cookName" | "language" | "collections">>
  ) => void;
  onDeleteMemory: (id: string) => void;
  onNotify: (title: string, description?: string, variant?: "success" | "info" | "error") => void;
}

export const HeritageView: React.FC<HeritageViewProps> = ({
  memories,
  onSelectMemory,
  onUpdateMemoryMeta,
  onDeleteMemory,
  onNotify,
}) => {
  const [activeCollection, setActiveCollection] = useState<"All" | HeritageCollection>("All");
  const [editingMemory, setEditingMemory] = useState<RecipeMemory | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCook, setEditCook] = useState("");
  const [editLang, setEditLang] = useState("");
  const [editCols, setEditCols] = useState<HeritageCollection[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<RecipeMemory | null>(null);

  const visibleMemories = useMemo(() => {
    if (activeCollection === "All") return memories;
    return memories.filter((m) => m.collections.includes(activeCollection));
  }, [memories, activeCollection]);

  const openEditModal = (m: RecipeMemory) => {
    setEditingMemory(m);
    setEditTitle(m.title);
    setEditCook(m.cookName);
    setEditLang(m.language);
    setEditCols(m.collections);
  };

  useEffect(() => {
    if (!editingMemory) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setEditingMemory(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [editingMemory]);

  const toggleCollection = (col: HeritageCollection) => {
    setEditCols((prev) => (prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]));
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMemory) return;
    if (!editTitle.trim()) {
      onNotify("Recipe name required", "Please enter a title before saving.", "error");
      return;
    }
    onUpdateMemoryMeta(editingMemory.id, {
      title: editTitle.trim(),
      cookName: editCook.trim() || editingMemory.cookName,
      language: editLang.trim() || editingMemory.language,
      collections: editCols,
    });
    setEditingMemory(null);
    onNotify("Memory updated", "Saved changes to your digital family cookbook.", "success");
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 lg:py-12">
      <div className="pb-8 border-b border-[#E9D9C7] max-w-3xl">
        <p className="text-xs uppercase tracking-[0.18em] text-[#C66B43] font-medium mb-2">
          Family Heritage
        </p>
        <h1 className="font-display text-3xl sm:text-5xl text-[#29221E] leading-tight text-balance">
          More than recipes. These are pieces of our family history.
        </h1>
        <p className="text-sm text-[#82776E] mt-3 leading-relaxed">
          Organize preserved kitchen memories into family collections, edit attribution details, or
          revisit original recordings across generations.
        </p>
      </div>

      {/* Interactive Collection Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 mt-7">
        {HERITAGE_COLLECTIONS.map((col) => {
          const active = activeCollection === col;
          return (
            <button
              key={col}
              type="button"
              onClick={() => setActiveCollection(col)}
              className={`px-4 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors border ${
                active
                  ? "bg-[#29221E] text-[#FAF7F1] border-[#29221E]"
                  : "bg-white text-[#82776E] border-[#E9D9C7] hover:text-[#29221E]"
              }`}
            >
              {col}
            </button>
          );
        })}
      </div>

      {visibleMemories.length === 0 ? (
        <div className="mt-10 bg-white border border-[#E9D9C7] rounded-2xl p-12 text-center">
          <p className="font-display text-2xl text-[#29221E]">This collection is empty</p>
          <p className="text-sm text-[#82776E] mt-2">
            Assign any saved recipe to “{activeCollection}” using the edit action on a memory card.
          </p>
          <button
            type="button"
            onClick={() => setActiveCollection("All")}
            className="mt-5 px-4 py-2 text-xs font-medium border border-[#E9D9C7] rounded-lg hover:bg-[#FAF7F1] transition-colors"
          >
            Show all memories
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleMemories.map((m) => (
            <article
              key={m.id}
              className="bg-white border border-[#E9D9C7] rounded-2xl overflow-hidden flex flex-col"
            >
              <div className="relative aspect-[4/3] bg-[#F3ECE2]">
                <SafeImage
                  src={m.heroImage}
                  alt={m.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#29221E]/60 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 text-xs text-[#FAF7F1] flex items-center justify-between">
                  <span>{m.datePreserved}</span>
                  <span>{m.isDemo ? "Demo" : "Original"}</span>
                </div>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <h2 className="font-display text-2xl text-[#29221E] leading-snug">{m.title}</h2>
                  <p className="text-xs text-[#82776E] mt-1">
                    {m.cookName} · {m.language}
                  </p>
                  <p className="text-xs text-[#6B785F] mt-2">
                    {m.hasOriginalMedia
                      ? "Original voice recording saved"
                      : `${m.transcript.length} timestamped demo cues`}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-[#E9D9C7] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(m)}
                      aria-label={`Edit ${m.title}`}
                      className="p-2 text-[#82776E] hover:text-[#29221E] border border-[#E9D9C7] rounded-lg transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(m)}
                      aria-label={`Delete ${m.title}`}
                      className="p-2 text-[#82776E] hover:text-[#A8432A] border border-[#E9D9C7] rounded-lg transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectMemory(m.id, "voice-studio")}
                      aria-label={`Listen to ${m.title}`}
                      className="p-2 text-[#C66B43] border border-[#E9D9C7] rounded-lg hover:border-[#C66B43] transition-colors"
                    >
                      <AudioLines className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectMemory(m.id, "recipe-detail")}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#29221E] hover:text-[#C66B43] transition-colors"
                  >
                    Read
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Edit Metadata Modal */}
      {editingMemory && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#29221E]/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingMemory(null);
          }}
        >
          <form
            onSubmit={handleSaveEdit}
            className="bg-white border border-[#E9D9C7] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl text-[#29221E]">Edit Memory</h3>
              <button
                type="button"
                onClick={() => setEditingMemory(null)}
                aria-label="Close"
                className="text-[#82776E] hover:text-[#29221E]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#29221E] mb-1">Recipe name</label>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF7F1] border border-[#E9D9C7] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#29221E] mb-1">Family member</label>
              <input
                type="text"
                value={editCook}
                onChange={(e) => setEditCook(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF7F1] border border-[#E9D9C7] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#29221E] mb-1">Language</label>
              <input
                type="text"
                value={editLang}
                onChange={(e) => setEditLang(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF7F1] border border-[#E9D9C7] rounded-lg"
              />
            </div>

            <div>
              <p className="text-xs font-medium text-[#29221E] mb-2">Collections</p>
              <div className="space-y-1.5">
                {HERITAGE_COLLECTIONS.filter((c) => c !== "All").map((col) => {
                  const typed = col as HeritageCollection;
                  return (
                    <label key={col} className="flex items-center gap-2 text-xs text-[#29221E] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editCols.includes(typed)}
                        onChange={() => toggleCollection(typed)}
                        className="accent-[#C66B43]"
                      />
                      <span>{col}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E9D9C7]">
              <button
                type="button"
                onClick={() => setEditingMemory(null)}
                className="px-4 py-2 text-xs font-medium border border-[#E9D9C7] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium bg-[#29221E] text-[#FAF7F1] rounded-lg hover:bg-[#C66B43]"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove this family memory?"
        description={
          deleteTarget
            ? `This will remove "${deleteTarget.title}" and its saved notes from your local family cookbook.`
            : ""
        }
        confirmLabel="Remove Memory"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteMemory(deleteTarget.id);
            onNotify("Memory removed", `"${deleteTarget.title}" was deleted from your cookbook.`, "info");
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
