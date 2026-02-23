export interface Movie {
  id: string;
  title: string;
  year: number;
  genre: string;
  rating: number;
  poster: string;
  description: string;
  // Rich metadata for analysis
  themes: string[];       // e.g. "redemption", "love", "survival"
  mood: string[];         // e.g. "dark", "uplifting", "tense"
  pacing: "slow" | "moderate" | "fast";
  era: "classic" | "90s" | "2000s" | "2010s" | "modern";
  director: string;
  complexity: "simple" | "layered" | "complex"; // narrative complexity
  tone: string[];         // e.g. "gritty", "epic", "cerebral", "fun"
}

export type ColumnId = "movies" | "liked" | "disliked";

export interface Column {
  id: ColumnId;
  title: string;
  movieIds: string[];
}

export interface BoardState {
  movies: Record<string, Movie>;
  columns: Record<ColumnId, Column>;
  columnOrder: ColumnId[];
}

// ── Analysis types ──────────────────────────────────────────────

export interface TraitScore {
  label: string;
  score: number;   // 0–100
  emoji: string;
}

export interface Conflict {
  trait: string;
  likedExamples: string[];
  dislikedExamples: string[];
  description: string;
}

export interface AnalysisResult {
  archetype: string;        // e.g. "The Cerebral Escapist"
  archetypeEmoji: string;
  summary: string;          // 2-3 sentence narrative
  topTraits: TraitScore[];  // top 3-4 defining traits
  genreBreakdown: { genre: string; liked: number; disliked: number }[];
  moodProfile: { mood: string; liked: number; disliked: number }[];
  conflicts: Conflict[];    // interesting contradictions
  insights: string[];       // 3-5 bullet-point observations
  ratingTendency: string;   // observation about IMDb ratings vs user taste
  recommendations: Recommendation[];
}

// ── Recommendation types ─────────────────────────────────────────

export interface RecommendationFeature {
  type: "genre" | "theme" | "mood" | "tone" | "director" | "complexity" | "pacing" | "era";
  value: string;
  strength: number;  // 0-1
}

export interface Recommendation {
  movie: Movie;
  score: number;
  rank: number;
  explanation: string;      // plain-English "why you'd like this"
  matchedFeatures: RecommendationFeature[];
}
