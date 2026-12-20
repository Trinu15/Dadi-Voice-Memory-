import React, { useState } from "react";
import {
  Home,
  LayoutGrid,
  PlusCircle,
  AudioLines,
  BookOpen,
  Heart,
  Settings,
  Menu,
  X,
} from "lucide-react";
import { NavRoute } from "../types/memory";

interface AppShellProps {
  currentRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ route: NavRoute; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { route: "home", label: "Home", icon: Home },
  { route: "kitchen", label: "My Kitchen", icon: LayoutGrid },
  { route: "create", label: "Create Memory", icon: PlusCircle },
  { route: "voice-studio", label: "Voice Memories", icon: AudioLines },
  { route: "recipes", label: "My Recipes", icon: BookOpen },
  { route: "heritage", label: "Family Heritage", icon: Heart },
  { route: "settings", label: "Settings", icon: Settings },
];

const MOBILE_BOTTOM_ITEMS: Array<{ route: NavRoute; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { route: "kitchen", label: "Kitchen", icon: LayoutGrid },
  { route: "voice-studio", label: "Voices", icon: AudioLines },
  { route: "create", label: "Create", icon: PlusCircle },
  { route: "recipes", label: "Recipes", icon: BookOpen },
  { route: "heritage", label: "Heritage", icon: Heart },
];

function isRouteActive(current: NavRoute, target: NavRoute): boolean {
  if (current === target) return true;
  if (target === "recipes" && (current === "recipe-detail" || current === "cook-along")) return true;
  return false;
}

export const AppShell: React.FC<AppShellProps> = ({ currentRoute, onNavigate, children }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  React.useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  const handleNav = (route: NavRoute) => {
    onNavigate(route);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // On Landing ("home"), show a crisp editorial 3-zone top bar + full-width canvas
  if (currentRoute === "home") {
    return (
      <div className="min-h-screen bg-[#FAF7F1] text-[#29221E] flex flex-col">
        <header className="sticky top-0 z-40 bg-[#FAF7F1]/95 backdrop-blur-sm border-b border-[#E9D9C7]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
            {/* Zone 1: Single text element wordmark */}
            <button
              type="button"
              onClick={() => handleNav("home")}
              className="font-display text-lg sm:text-xl font-semibold tracking-tight text-[#29221E] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C66B43] rounded"
            >
              Dadi Voice Memory
            </button>

            {/* Zone 2: 5 concise single-line text links */}
            <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#82776E]">
              <button
                type="button"
                onClick={() => handleNav("kitchen")}
                className="hover:text-[#29221E] transition-colors whitespace-nowrap shrink-0"
              >
                My Kitchen
              </button>
              <button
                type="button"
                onClick={() => handleNav("voice-studio")}
                className="hover:text-[#29221E] transition-colors whitespace-nowrap shrink-0"
              >
                Voice Memories
              </button>
              <button
                type="button"
                onClick={() => handleNav("recipes")}
                className="hover:text-[#29221E] transition-colors whitespace-nowrap shrink-0"
              >
                My Recipes
              </button>
              <button
                type="button"
                onClick={() => handleNav("heritage")}
                className="hover:text-[#29221E] transition-colors whitespace-nowrap shrink-0"
              >
                Family Heritage
              </button>
              <button
                type="button"
                onClick={() => handleNav("settings")}
                className="hover:text-[#29221E] transition-colors whitespace-nowrap shrink-0"
              >
                Settings
              </button>
            </nav>

            {/* Zone 3: 1 primary action (plus mobile menu icon on small screens) */}
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => handleNav("create")}
                className="hidden sm:inline-flex px-4 py-2 text-xs font-medium bg-[#29221E] text-[#FAF7F1] rounded-lg hover:bg-[#C66B43] transition-colors whitespace-nowrap shrink-0"
              >
                Preserve a Recipe
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label="Open navigation menu"
                aria-expanded={mobileMenuOpen}
                className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#29221E] hover:bg-[#E9D9C7]/50 transition-colors"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <div className="lg:hidden border-t border-[#E9D9C7] bg-[#FAF7F1] px-4 py-4 space-y-1">
              {NAV_ITEMS.map(({ route, label, icon: Icon }) => (
                <button
                  key={route}
                  type="button"
                  onClick={() => handleNav(route)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isRouteActive(currentRoute, route)
                      ? "bg-[#E9D9C7]/70 text-[#29221E]"
                      : "text-[#82776E] hover:text-[#29221E] hover:bg-[#E9D9C7]/35"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}
        </header>

        <main className="flex-1">{children}</main>

        <footer className="border-t border-[#E9D9C7] bg-[#FAF7F1]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <p className="font-display text-lg text-[#29221E]">Dadi Voice Memory</p>
              <p className="text-xs text-[#82776E] mt-1">
                Don't just save her recipe. Save the way she tells it.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-6 text-xs text-[#82776E]">
              <button type="button" onClick={() => handleNav("kitchen")} className="hover:text-[#29221E] transition-colors">
                My Kitchen
              </button>
              <button type="button" onClick={() => handleNav("voice-studio")} className="hover:text-[#29221E] transition-colors">
                Voice Memories
              </button>
              <button type="button" onClick={() => handleNav("heritage")} className="hover:text-[#29221E] transition-colors">
                Family Heritage
              </button>
              <button type="button" onClick={() => handleNav("settings")} className="hover:text-[#29221E] transition-colors">
                Privacy & Architecture
              </button>
            </div>
          </div>
        </footer>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F1] text-[#29221E] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-white border-r border-[#E9D9C7]">
        <div className="px-6 py-7 border-b border-[#E9D9C7]/70">
          <button
            type="button"
            onClick={() => handleNav("home")}
            className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C66B43] rounded"
          >
            <span className="font-display text-xl font-semibold tracking-tight text-[#29221E] block">
              Dadi Voice Memory
            </span>
          </button>
          <p className="text-[11px] text-[#82776E] mt-1.5 leading-snug">
            Preserve the voice. Save the tradition.
          </p>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map(({ route, label, icon: Icon }) => {
            const active = isRouteActive(currentRoute, route);
            return (
              <button
                key={route}
                type="button"
                onClick={() => handleNav(route)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm transition-colors whitespace-nowrap ${
                  active
                    ? "bg-[#FAF7F1] text-[#29221E] font-medium border border-[#E9D9C7]"
                    : "text-[#82776E] hover:text-[#29221E] hover:bg-[#FAF7F1]/70 border border-transparent"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? "text-[#C66B43]" : ""}`} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-5 py-5 border-t border-[#E9D9C7]/70">
          <p className="font-display italic text-xs text-[#82776E] leading-relaxed">
            "Her words. Her voice. Her way of cooking. Preserved."
          </p>
        </div>
      </aside>

      {/* Mobile Compact Header (h-14 = 56px, well under 15% cap with bottom bar) */}
      <header className="lg:hidden sticky top-0 z-40 h-14 bg-white/95 backdrop-blur-sm border-b border-[#E9D9C7] px-4 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => handleNav("home")}
          className="font-display text-lg font-semibold text-[#29221E] whitespace-nowrap truncate"
        >
          Dadi Voice Memory
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-label="Open menu"
          aria-expanded={mobileMenuOpen}
          className="inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#29221E] hover:bg-[#FAF7F1] transition-colors shrink-0"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-x-0 top-14 z-40 bg-white border-b border-[#E9D9C7] shadow-lg px-4 py-3 space-y-1">
          {NAV_ITEMS.map(({ route, label, icon: Icon }) => (
            <button
              key={route}
              type="button"
              onClick={() => handleNav(route)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isRouteActive(currentRoute, route)
                  ? "bg-[#FAF7F1] text-[#29221E]"
                  : "text-[#82776E] hover:text-[#29221E]"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 pb-20 lg:pb-10">{children}</main>

      {/* Mobile Bottom Navigation (h-14 = 56px; combined mobile chrome = 112px <= 15% of 844px iPhone screen) */}
      <nav
        aria-label="Quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white/95 backdrop-blur-sm border-t border-[#E9D9C7] flex items-center justify-around px-1"
      >
        {MOBILE_BOTTOM_ITEMS.map(({ route, label, icon: Icon }) => {
          const active = isRouteActive(currentRoute, route);
          return (
            <button
              key={route}
              type="button"
              onClick={() => handleNav(route)}
              className={`flex flex-col items-center justify-center gap-0.5 min-w-[56px] h-11 rounded-lg text-[10px] font-medium transition-colors ${
                active ? "text-[#C66B43]" : "text-[#82776E]"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
