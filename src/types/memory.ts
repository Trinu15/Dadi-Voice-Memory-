export type NavRoute =
  | "home"
  | "kitchen"
  | "create"
  | "voice-studio"
  | "recipes"
  | "recipe-detail"
  | "cook-along"
  | "heritage"
  | "settings";

export type ConfidenceLevel = "high" | "medium" | "uncertain";

export type HeritageCollection =
  | "Dadi's Recipes"
  | "Festive Special"
  | "Traditional Sweets"
  | "Family Favourites"
  | "Regional Recipes";

export interface TranscriptSegment {
  id: string;
  timestampSec: number;
  endSec: number;
  text: string;
  englishTranslation: string;
  confidence: ConfidenceLevel;
  linkedStepId?: string;
  sourceNote?: string;
}

export interface PinchSenseItem {
  id: string;
  name: string;
  spokenQuantity: string;
  visualObservation: string;
  aiInterpretation: string;
  measurementStatus: "unknown" | "approximate_range" | "user_confirmed";
  approximateRange?: string;
  userConfirmedQuantity?: string;
  confidence: ConfidenceLevel;
  timestampSec?: number;
}

export interface CookStateStage {
  id: string;
  timestampSec: number;
  title: string;
  visualObservation: string;
  spokenInstruction: string;
  confidence: ConfidenceLevel;
  frameUrl?: string;
}

export interface RecipeStep {
  id: string;
  stepNumber: number;
  title: string;
  instruction: string;
  originalPhrase: string;
  timestampSec: number;
  endSec: number;
  visualCue: string;
  howDadiKnowsItsReady: string;
  tip?: string;
  frameUrl?: string;
  linkedTranscriptId?: string;
}

export interface RecipeVariation {
  id: string;
  authorLabel: string; // e.g., "Dadi's Version", "Mother's Version", "My Version"
  authorName: string;
  isOriginal?: boolean;
  dateSaved: string;
  duration: string;
  keyIngredientsDiff: string;
  methodDiff: string;
  quantityNotes: string;
  specialInstruction: string;
  hasVoiceMemory: boolean;
}

export interface RecipeMemory {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  cookName: string;
  language: string;
  cuisine: string;
  familyStory?: string;
  collections: HeritageCollection[];
  heroImage: string;
  prepTime: string;
  cookTime: string;
  totalDurationSec: number;
  difficulty: "Gentle" | "Moderate" | "Heirloom Craft";
  servings: string;
  datePreserved: string;
  isDemo: boolean;
  hasOriginalMedia: boolean;
  /** Runtime object URL or data URL for user-uploaded video (session-only for large videos) */
  videoObjectUrl?: string;
  /** SHA-256 hash to prevent duplicate uploads and redundant AI/S3 costs */
  mediaHash?: string;
  /** S3 object key when uploaded via configured AWS API Gateway + presigned PUT */
  awsObjectKey?: string;
  waveformBars: number[];
  analysisSummary: string;
  uncertaintyNote: string;
  transcript: TranscriptSegment[];
  ingredients: PinchSenseItem[];
  stages: CookStateStage[];
  steps: RecipeStep[];
  variations: RecipeVariation[];
  completedStepIds?: string[];
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: "success" | "info" | "error";
}

export interface CookingCheckResult {
  observedAppearance: string;
  observedDifference: string;
  suggestedNextAction: string;
  confidence: ConfidenceLevel;
  visualCaveat: string;
}
