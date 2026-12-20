import React from "react";
import { ArrowRight, Mic, Eye, Scale, BookOpen, Play } from "lucide-react";
import { NavRoute } from "../types/memory";
import { HERO_KITCHEN_IMAGE, GAJAR_HALWA_IMAGE } from "../data/demoMemories";
import { SafeImage } from "./SafeImage";

interface LandingViewProps {
  onNavigate: (route: NavRoute) => void;
  onStartDemoScene: (target: NavRoute, sceneHint?: string) => void;
}

const FEATURES = [
  {
    number: "01",
    title: "Her Voice, Forever",
    description:
      "Preserve original voice recordings and connect them to individual recipe steps without ever replacing her voice with synthetic speech.",
    icon: Mic,
  },
  {
    number: "02",
    title: "AI Understands Every Move",
    description:
      "Understand cooking actions, ingredients, and visible changes from family videos while clearly flagging what remains uncertain.",
    icon: Eye,
  },
  {
    number: "03",
    title: "From Andaaz to Measurements",
    description:
      "Interpret colloquial phrases like “thoda sa ghee” or “ek chutki elaichi” using visual evidence—never inventing exact grams.",
    icon: Scale,
  },
  {
    number: "04",
    title: "A Living Family Cookbook",
    description:
      "Keep generations of recipes, variations, spoken notes, and stories organized safely alongside the voices that taught them.",
    icon: BookOpen,
  },
];

const HOW_IT_WORKS = [
  {
    step: "1",
    title: "Upload or record a cooking video",
    detail: "Share a phone clip from your kitchen or record directly as a loved one teaches a dish.",
  },
  {
    step: "2",
    title: "Listen and observe every stage",
    detail: "Multimodal AI transcribes spoken instructions and studies visual changes across extracted frames.",
  },
  {
    step: "3",
    title: "Align words with cooking moments",
    detail: "Each spoken instruction is linked to its exact timestamp, stage, and beginner-friendly step.",
  },
  {
    step: "4",
    title: "Receive a voice-anchored recipe",
    detail: "Cook along calmly while replaying her original voice right when you need to hear it.",
  },
];

const DEMO_SCENES: Array<{ scene: string; title: string; route: NavRoute; hint: string }> = [
  { scene: "01", title: "The Problem", route: "home", hint: "scroll-phrases" },
  { scene: "02", title: "Upload Video", route: "create", hint: "upload" },
  { scene: "03", title: "AI Understanding", route: "voice-studio", hint: "timeline" },
  { scene: "04", title: "Voice Memory Studio", route: "voice-studio", hint: "voice" },
  { scene: "05", title: "PinchSense AI", route: "voice-studio", hint: "pinchsense" },
  { scene: "06", title: "Generated Recipe", route: "recipe-detail", hint: "recipe" },
  { scene: "07", title: "Cook Along Mode", route: "cook-along", hint: "cook" },
];

export const LandingView: React.FC<LandingViewProps> = ({ onNavigate, onStartDemoScene }) => {
  const scrollToWisdom = () => {
    const el = document.getElementById("living-wisdom");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="bg-[#FAF7F1] text-[#29221E]">
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 pt-10 pb-16 lg:pt-14 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center">
            <p className="text-xs uppercase tracking-[0.18em] text-[#C66B43] font-medium mb-4">
              A digital family cookbook
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] leading-[1.08] tracking-[-0.02em] text-[#29221E] text-balance">
              Some recipes deserve to live forever.
            </h1>
            <p className="mt-6 text-base sm:text-[17px] leading-relaxed text-[#82776E] max-w-xl">
              Turn your grandmother's cooking videos into step-by-step recipes while preserving her
              original voice, cooking wisdom, and the memories behind every dish.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 mt-9">
              <button
                type="button"
                onClick={() => onNavigate("create")}
                className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-medium bg-[#29221E] text-[#FAF7F1] rounded-lg hover:bg-[#C66B43] transition-colors whitespace-nowrap"
              >
                Preserve a Recipe
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate("voice-studio")}
                className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-medium text-[#29221E] border border-[#E9D9C7] bg-white rounded-lg hover:border-[#C66B43] transition-colors whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 text-[#C66B43]" />
                Explore the Experience
              </button>
            </div>

            <div className="mt-9 pt-6 border-t border-[#E9D9C7] flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#82776E]">
              <span>Original voice preservation</span>
              <span aria-hidden="true">·</span>
              <span>Multimodal cooking cues</span>
              <span aria-hidden="true">·</span>
              <span>No synthetic voice cloning</span>
            </div>
          </div>

          <div className="lg:col-span-7 flex">
            <div className="relative w-full rounded-2xl overflow-hidden bg-[#E9D9C7] aspect-[16/10] lg:aspect-auto lg:min-h-[460px]">
              <SafeImage
                src={HERO_KITCHEN_IMAGE}
                alt="An Indian grandmother smiling as she teaches her granddaughter to stir a brass kadhai in a sunlit traditional kitchen"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#29221E]/65 via-[#29221E]/10 to-transparent" />
              <div className="absolute bottom-0 inset-x-0 p-6 sm:p-8">
                <p className="font-display italic text-lg sm:text-xl text-[#FAF7F1] leading-snug max-w-lg">
                  "Doodh tab daalna jab gajar naram ho jaye."
                </p>
                <p className="text-xs text-[#E9D9C7] mt-1.5">
                  Demo memory · Dadi's Gajar Ka Halwa · Lucknow Kitchen
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* The Problem — Intangible Wisdom Strip */}
      <section id="living-wisdom" className="border-y border-[#E9D9C7] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[#82776E] font-medium mb-3">
                The problem
              </p>
              <h2 className="font-display text-3xl sm:text-4xl text-[#29221E] leading-tight text-balance">
                Ordinary recipe apps lose what matters most.
              </h2>
              <p className="mt-4 text-sm sm:text-base text-[#82776E] leading-relaxed">
                Grandmothers rarely cook from grams and timers. Generations of instinct live inside
                quiet pauses, hand gestures, and everyday expressions that disappear when typed into
                a rigid ingredients list.
              </p>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-6">
              {[
                { phrase: "Thoda sa ghee daal.", meaning: "Add just enough ghee to coat the pan warmly." },
                { phrase: "Jab tak achha colour na aa jaye.", meaning: "Wait for the colour to deepen before moving on." },
                { phrase: "Bas halka sa bhun lena.", meaning: "Sauté gently—never rush or scorch the edges." },
                { phrase: "Doodh tab daalna jab gajar naram ho jaye.", meaning: "Watch how the carrots soften before adding milk." },
              ].map((item) => (
                <div key={item.phrase} className="pt-4 border-t border-[#E9D9C7]">
                  <p className="font-display italic text-xl text-[#29221E] leading-snug">
                    “{item.phrase}”
                  </p>
                  <p className="text-sm text-[#82776E] mt-2 leading-relaxed">{item.meaning}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Feature Highlights */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 py-16 lg:py-24">
        <div className="max-w-2xl mb-12">
          <p className="text-xs uppercase tracking-[0.18em] text-[#C66B43] font-medium mb-3">
            Built for family memory
          </p>
          <h2 className="font-display text-3xl sm:text-4xl text-[#29221E] text-balance">
            Preserve the voice. Understand the cooking. Save the tradition.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-10">
          {FEATURES.map(({ number, title, description, icon: Icon }) => (
            <div key={number} className="flex items-start gap-5 pb-8 border-b border-[#E9D9C7]">
              <div className="w-11 h-11 rounded-xl bg-white border border-[#E9D9C7] flex items-center justify-center shrink-0 text-[#C66B43]">
                <Icon className="w-5 h-5 stroke-[1.6]" />
              </div>
              <div>
                <p className="font-mono font-tabular text-xs text-[#82776E] mb-1">{number}.</p>
                <h3 className="font-display text-2xl text-[#29221E]">{title}</h3>
                <p className="text-sm text-[#82776E] leading-relaxed mt-2">{description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="bg-[#F3ECE2]/65 border-y border-[#E9D9C7]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-16 lg:py-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-[#82776E] font-medium mb-3">
                How it works
              </p>
              <h2 className="font-display text-3xl sm:text-4xl text-[#29221E]">
                From family video to heirloom cookbook.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("create")}
              className="text-sm font-medium text-[#C66B43] hover:text-[#A85532] inline-flex items-center gap-1.5 transition-colors self-start md:self-auto"
            >
              Try with your own video
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="bg-white border border-[#E9D9C7] rounded-2xl p-6 flex flex-col"
              >
                <span className="font-display text-4xl text-[#C66B43]/80 font-tabular leading-none">
                  0{item.step}
                </span>
                <h3 className="font-display text-xl text-[#29221E] mt-5 leading-snug">
                  {item.title}
                </h3>
                <p className="text-sm text-[#82776E] leading-relaxed mt-3">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Preloaded Guided Demo Journey */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center bg-white border border-[#E9D9C7] rounded-2xl p-6 sm:p-10">
          <div className="lg:col-span-5">
            <p className="text-xs uppercase tracking-[0.18em] text-[#89977C] font-medium mb-3">
              Interactive demo walkthrough
            </p>
            <h2 className="font-display text-2xl sm:text-3xl text-[#29221E] text-balance">
              Explore Dadi's Gajar Ka Halwa
            </h2>
            <p className="text-sm text-[#82776E] leading-relaxed mt-3">
              Step through the complete journey using our clearly labeled demonstration memory—from
              spoken Hindi phrases and PinchSense AI interpretation to Cook Along mode.
            </p>
            <div className="aspect-[16/10] rounded-xl overflow-hidden mt-6 bg-[#F3ECE2]">
              <SafeImage
                src={GAJAR_HALWA_IMAGE}
                alt="Traditional Gajar Ka Halwa in a brass bowl topped with almonds and pistachios"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 divide-y divide-[#E9D9C7]">
            {DEMO_SCENES.map((item) => (
              <button
                key={item.scene}
                type="button"
                onClick={() => {
                  if (item.hint === "scroll-phrases") {
                    scrollToWisdom();
                  } else {
                    onStartDemoScene(item.route, item.hint);
                  }
                }}
                className="w-full py-4 flex items-center justify-between gap-4 text-left group hover:bg-[#FAF7F1]/70 px-3 -mx-3 rounded-lg transition-colors"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <span className="font-mono font-tabular text-xs text-[#C66B43] shrink-0">
                    Scene {item.scene}
                  </span>
                  <span className="font-display text-lg text-[#29221E] group-hover:text-[#C66B43] transition-colors truncate">
                    {item.title}
                  </span>
                </div>
                <ArrowRight className="w-4 h-4 text-[#82776E] group-hover:text-[#C66B43] group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Emotional Closing Section */}
      <section className="max-w-4xl mx-auto px-4 sm:px-8 pt-6 pb-20 lg:pb-28 text-center">
        <div className="border-t border-[#E9D9C7] pt-16">
          <h2 className="font-display text-3xl sm:text-5xl text-[#29221E] leading-tight text-balance">
            One day, you might forget how she made it. Don't let that happen.
          </h2>
          <p className="text-base text-[#82776E] leading-relaxed mt-5 max-w-xl mx-auto">
            Preserve the little instructions, familiar expressions, and cooking wisdom that make
            every family recipe special.
          </p>
          <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <button
              type="button"
              onClick={() => onNavigate("create")}
              className="inline-flex items-center gap-2 px-7 py-3.5 text-sm font-medium bg-[#C66B43] text-white rounded-lg hover:bg-[#A85532] transition-colors whitespace-nowrap"
            >
              Start Your First Memory
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("kitchen")}
              className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-medium text-[#29221E] hover:text-[#C66B43] transition-colors whitespace-nowrap"
            >
              Open My Kitchen
            </button>
          </div>
          <p className="font-display italic text-sm text-[#82776E] mt-12">
            “Technology can generate recipes. But only Dadi Voice Memory preserves the way your
            family makes them.”
          </p>
        </div>
      </section>
    </div>
  );
};
