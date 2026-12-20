/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { INITIAL_DEMO_MEMORIES } from "./data/demoMemories";
import {
  HeritageCollection,
  NavRoute,
  RecipeMemory,
  RecipeVariation,
  ToastMessage,
} from "./types/memory";
import {
  loadMemoriesFromStorage,
  resetMemoriesStorage,
  saveMemoriesToStorage,
} from "./utils/media";
import { AppShell } from "./components/AppShell";
import { LandingView } from "./components/LandingView";
import { DashboardView } from "./components/DashboardView";
import { CreateMemoryView } from "./components/CreateMemoryView";
import { VoiceStudioView } from "./components/VoiceStudioView";
import { RecipeDetailView } from "./components/RecipeDetailView";
import { CookAlongView } from "./components/CookAlongView";
import { RecipesListView } from "./components/RecipesListView";
import { HeritageView } from "./components/HeritageView";
import { SettingsView } from "./components/SettingsView";
import { ToastContainer } from "./components/ToastContainer";

export default function App() {
  const [memories, setMemories] = useState<RecipeMemory[]>(() =>
    loadMemoriesFromStorage(INITIAL_DEMO_MEMORIES)
  );
  const [route, setRoute] = useState<NavRoute>("home");
  const [activeMemoryId, setActiveMemoryId] = useState<string>(
    INITIAL_DEMO_MEMORIES[0].id
  );
  const [voiceStudioTab, setVoiceStudioTab] = useState<"timeline" | "pinchsense">(
    "timeline"
  );
  const [voiceStudioSeekSec, setVoiceStudioSeekSec] = useState<number | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    saveMemoriesToStorage(memories);
  }, [memories]);

  const activeMemory = useMemo(
    () => memories.find((m) => m.id === activeMemoryId) || memories[0] || INITIAL_DEMO_MEMORIES[0],
    [memories, activeMemoryId]
  );

  const pushToast = useCallback(
    (title: string, description?: string, variant: "success" | "info" | "error" = "info") => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, title, description, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleNavigate = useCallback((nextRoute: NavRoute) => {
    if (nextRoute === "voice-studio") {
      setVoiceStudioSeekSec(null);
      setVoiceStudioTab("timeline");
    } else {
      setVoiceStudioSeekSec(null);
    }
    setRoute(nextRoute);
  }, []);

  const handleSelectMemory = (id: string, targetRoute: NavRoute) => {
    setActiveMemoryId(id);
    setVoiceStudioSeekSec(null);
    if (targetRoute === "voice-studio") {
      setVoiceStudioTab("timeline");
    }
    setRoute(targetRoute);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleStartDemoScene = (target: NavRoute, sceneHint?: string) => {
    const demoHalwa = memories.find((m) => m.id === "gajar-ka-halwa-demo") || memories[0];
    if (demoHalwa) setActiveMemoryId(demoHalwa.id);
    setVoiceStudioSeekSec(null);
    if (sceneHint === "pinchsense") {
      setVoiceStudioTab("pinchsense");
    } else {
      setVoiceStudioTab("timeline");
    }
    setRoute(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleMemoryCreated = (newMemory: RecipeMemory) => {
    setMemories((prev) => [newMemory, ...prev]);
    setActiveMemoryId(newMemory.id);
    setVoiceStudioSeekSec(null);
    setVoiceStudioTab("timeline");
    setRoute("voice-studio");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleUpdateIngredientQuantity = (
    memoryId: string,
    ingredientId: string,
    value: string
  ) => {
    setMemories((prev) =>
      prev.map((m) => {
        if (m.id !== memoryId) return m;
        return {
          ...m,
          ingredients: m.ingredients.map((ing) =>
            ing.id === ingredientId
              ? {
                  ...ing,
                  userConfirmedQuantity: value,
                  measurementStatus: "user_confirmed" as const,
                }
              : ing
          ),
        };
      })
    );
  };

  const handleAddVariation = (memoryId: string, variation: RecipeVariation) => {
    setMemories((prev) =>
      prev.map((m) =>
        m.id === memoryId ? { ...m, variations: [...m.variations, variation] } : m
      )
    );
  };

  const handleToggleStepComplete = (memoryId: string, stepId: string) => {
    setMemories((prev) =>
      prev.map((m) => {
        if (m.id !== memoryId) return m;
        const current = m.completedStepIds || [];
        const exists = current.includes(stepId);
        return {
          ...m,
          completedStepIds: exists
            ? current.filter((id) => id !== stepId)
            : [...current, stepId],
        };
      })
    );
  };

  const handleUpdateMemoryMeta = (
    id: string,
    updates: Partial<Pick<RecipeMemory, "title" | "cookName" | "language" | "collections">>
  ) => {
    setMemories((prev) =>
      prev.map((m) =>
        m.id === id
          ? {
              ...m,
              ...updates,
              collections: (updates.collections ?? m.collections) as HeritageCollection[],
            }
          : m
      )
    );
  };

  const handleDeleteMemory = (id: string) => {
    const target = memories.find((m) => m.id === id);
    if (target?.videoObjectUrl && target.videoObjectUrl.startsWith("blob:")) {
      URL.revokeObjectURL(target.videoObjectUrl);
    }
    const remaining = memories.filter((m) => m.id !== id);
    if (remaining.length === 0) {
      setMemories(INITIAL_DEMO_MEMORIES);
      setActiveMemoryId(INITIAL_DEMO_MEMORIES[0].id);
      setVoiceStudioSeekSec(null);
      pushToast("Demo library restored", "Your library cannot be empty, so default samples were restored.", "info");
      return;
    }
    setMemories(remaining);
    if (activeMemoryId === id) {
      setActiveMemoryId(remaining[0].id);
      setVoiceStudioSeekSec(null);
    }
  };

  const handleResetDemoData = () => {
    resetMemoriesStorage();
    setMemories(INITIAL_DEMO_MEMORIES);
    setActiveMemoryId(INITIAL_DEMO_MEMORIES[0].id);
    pushToast("Demo library restored", "Dadi's Gajar Ka Halwa and defaults are back.", "success");
  };

  const renderView = () => {
    switch (route) {
      case "home":
        return (
          <LandingView
            onNavigate={handleNavigate}
            onStartDemoScene={handleStartDemoScene}
          />
        );
      case "kitchen":
        return (
          <DashboardView
            memories={memories}
            onNavigate={handleNavigate}
            onSelectMemory={handleSelectMemory}
          />
        );
      case "create":
        return (
          <CreateMemoryView
            existingHashes={memories.map((m) => m.mediaHash).filter((h): h is string => Boolean(h))}
            onMemoryCreated={handleMemoryCreated}
            onNotify={pushToast}
            onExploreDemo={() => handleStartDemoScene("voice-studio", "timeline")}
          />
        );
      case "voice-studio":
        return (
          <VoiceStudioView
            memories={memories}
            activeMemory={activeMemory}
            initialFocusTab={voiceStudioTab}
            initialSeekSec={voiceStudioSeekSec}
            onSelectMemoryId={(id) => {
              setVoiceStudioSeekSec(null);
              setActiveMemoryId(id);
            }}
            onUpdateIngredientQuantity={handleUpdateIngredientQuantity}
            onNavigate={handleNavigate}
            onNotify={pushToast}
          />
        );
      case "recipes":
        return (
          <RecipesListView
            memories={memories}
            onNavigate={handleNavigate}
            onSelectMemory={handleSelectMemory}
          />
        );
      case "recipe-detail":
        return (
          <RecipeDetailView
            memory={activeMemory}
            onNavigate={handleNavigate}
            onUpdateIngredientQuantity={handleUpdateIngredientQuantity}
            onAddVariation={handleAddVariation}
            onOpenVoiceAtTime={(sec) => {
              setVoiceStudioTab("timeline");
              setVoiceStudioSeekSec(sec);
              setRoute("voice-studio");
            }}
            onNotify={pushToast}
          />
        );
      case "cook-along":
        return (
          <CookAlongView
            memory={activeMemory}
            onToggleStepComplete={handleToggleStepComplete}
            onNavigate={handleNavigate}
            onOpenVoiceAtTime={(sec) => {
              setVoiceStudioTab("timeline");
              setVoiceStudioSeekSec(sec);
              setRoute("voice-studio");
            }}
            onNotify={pushToast}
          />
        );
      case "heritage":
        return (
          <HeritageView
            memories={memories}
            onSelectMemory={handleSelectMemory}
            onUpdateMemoryMeta={handleUpdateMemoryMeta}
            onDeleteMemory={handleDeleteMemory}
            onNotify={pushToast}
          />
        );
      case "settings":
        return (
          <SettingsView
            memories={memories}
            onResetDemoData={handleResetDemoData}
            onNotify={pushToast}
          />
        );
    }
  };

  return (
    <AppShell currentRoute={route} onNavigate={handleNavigate}>
      {renderView()}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </AppShell>
  );
}
