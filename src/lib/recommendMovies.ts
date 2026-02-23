/**
 * recommendMovies.ts
 *
 * Content-based filtering recommendation engine.
 *
 * HOW IT WORKS
 * ────────────
 * 1. Build a "taste vector" from the user's liked movies — weighted frequency
 *    maps for genres, themes, moods, tones, directors, pacing, complexity, era.
 *
 * 2. Build a "repulsion vector" from disliked movies — same structure.
 *    Repulsion is applied as a penalty during scoring.
 *
 * 3. For every candidate movie (catalog + unwatched board movies), compute a
 *    relevance score by:
 *      a. Summing positive signal from each feature overlap with the taste vector
 *      b. Subtracting penalty for overlap with the repulsion vector
 *      c. Adding a small quality bonus (IMDb rating normalised to 0-10 pts)
 *      d. Applying a "safe-bet" penalty for genres the user actively disliked
 *         (unless the candidate also strongly matches liked themes/tone)
 *
 * 4. Sort candidates by score, pick the top-N.
 *
 * 5. For each recommendation, explain WHY in plain English by inspecting which
 *    signals contributed most to its score.
 */

import { Movie, Recommendation, RecommendationFeature } from "@/types";

// ─── Feature weights ─────────────────────────────────────────────────────────
// These control how much each dimension contributes to the final score.

const W = {
  genre:      18,   // genre match is a strong signal
  theme:      14,   // themes are highly personal
  mood:       10,
  tone:       10,
  director:   20,   // director loyalty is very meaningful
  complexity:  8,
  pacing:      8,
  era:         6,
  rating:     10,   // quality bonus (max 10 pts for a 10.0 rated film)
};

// Penalty multipliers
const DISLIKE_GENRE_PENALTY   = 22;  // per disliked-genre overlap
const DISLIKE_THEME_PENALTY   = 10;
const DISLIKE_MOOD_PENALTY    = 8;
const DISLIKE_TONE_PENALTY    = 8;

// ─── Types ───────────────────────────────────────────────────────────────────

interface FreqMap { [key: string]: number }

interface TasteVector {
  genres:      FreqMap;
  themes:      FreqMap;
  moods:       FreqMap;
  tones:       FreqMap;
  directors:   FreqMap;
  complexity:  FreqMap;
  pacing:      FreqMap;
  eras:        FreqMap;
  totalLiked:  number;
}

interface ScoredCandidate {
  movie:       Movie;
  rawScore:    number;
  matchedFeatures: RecommendationFeature[];
}

// local alias so internal code stays readable
type MatchedFeature = RecommendationFeature;

// ─── helpers ─────────────────────────────────────────────────────────────────

function buildFreqMap(items: string[]): FreqMap {
  return items.reduce<FreqMap>((acc, item) => {
    acc[item] = (acc[item] ?? 0) + 1;
    return acc;
  }, {});
}

/** Normalise a freq map so the highest value = 1.0 */
function normalise(freq: FreqMap): FreqMap {
  const max = Math.max(1, ...Object.values(freq));
  return Object.fromEntries(Object.entries(freq).map(([k, v]) => [k, v / max]));
}

// ─── Build taste vector ───────────────────────────────────────────────────────

function buildTasteVector(movies: Movie[]): TasteVector {
  return {
    genres:     normalise(buildFreqMap(movies.map(m => m.genre))),
    themes:     normalise(buildFreqMap(movies.flatMap(m => m.themes))),
    moods:      normalise(buildFreqMap(movies.flatMap(m => m.mood))),
    tones:      normalise(buildFreqMap(movies.flatMap(m => m.tone))),
    directors:  normalise(buildFreqMap(movies.map(m => m.director))),
    complexity: normalise(buildFreqMap(movies.map(m => m.complexity))),
    pacing:     normalise(buildFreqMap(movies.map(m => m.pacing))),
    eras:       normalise(buildFreqMap(movies.map(m => m.era))),
    totalLiked: movies.length,
  };
}

// ─── Score a single candidate ─────────────────────────────────────────────────

function scoreCandidate(
  candidate: Movie,
  likedVec: TasteVector,
  dislikedVec: TasteVector,
): ScoredCandidate {
  let score = 0;
  const matchedFeatures: MatchedFeature[] = [];

  // ── Positive signals ──────────────────────────────────────────────

  // Genre
  const genreStrength = likedVec.genres[candidate.genre] ?? 0;
  if (genreStrength > 0) {
    score += W.genre * genreStrength;
    matchedFeatures.push({ type: "genre", value: candidate.genre, strength: genreStrength });
  }

  // Themes
  for (const theme of candidate.themes) {
    const s = likedVec.themes[theme] ?? 0;
    if (s > 0) {
      score += W.theme * s;
      matchedFeatures.push({ type: "theme", value: theme, strength: s });
    }
  }

  // Mood
  for (const m of candidate.mood) {
    const s = likedVec.moods[m] ?? 0;
    if (s > 0) {
      score += W.mood * s;
      matchedFeatures.push({ type: "mood", value: m, strength: s });
    }
  }

  // Tone
  for (const t of candidate.tone) {
    const s = likedVec.tones[t] ?? 0;
    if (s > 0) {
      score += W.tone * s;
      matchedFeatures.push({ type: "tone", value: t, strength: s });
    }
  }

  // Director
  const dirStrength = likedVec.directors[candidate.director] ?? 0;
  if (dirStrength > 0) {
    score += W.director * dirStrength;
    matchedFeatures.push({ type: "director", value: candidate.director, strength: dirStrength });
  }

  // Complexity
  const cxStrength = likedVec.complexity[candidate.complexity] ?? 0;
  if (cxStrength > 0) {
    score += W.complexity * cxStrength;
    matchedFeatures.push({ type: "complexity", value: candidate.complexity, strength: cxStrength });
  }

  // Pacing
  const pacStrength = likedVec.pacing[candidate.pacing] ?? 0;
  if (pacStrength > 0) {
    score += W.pacing * pacStrength;
    matchedFeatures.push({ type: "pacing", value: candidate.pacing, strength: pacStrength });
  }

  // Era
  const eraStrength = likedVec.eras[candidate.era] ?? 0;
  if (eraStrength > 0) {
    score += W.era * eraStrength;
    matchedFeatures.push({ type: "era", value: candidate.era, strength: eraStrength });
  }

  // Quality bonus: normalise rating (0–10) to 0–W.rating pts
  score += (candidate.rating / 10) * W.rating;

  // ── Negative signals (repulsion) ──────────────────────────────────

  if (dislikedVec.totalLiked > 0) {
    const dislikeGenre = dislikedVec.genres[candidate.genre] ?? 0;
    score -= DISLIKE_GENRE_PENALTY * dislikeGenre;

    for (const theme of candidate.themes) {
      score -= DISLIKE_THEME_PENALTY * (dislikedVec.themes[theme] ?? 0);
    }
    for (const m of candidate.mood) {
      score -= DISLIKE_MOOD_PENALTY * (dislikedVec.moods[m] ?? 0);
    }
    for (const t of candidate.tone) {
      score -= DISLIKE_TONE_PENALTY * (dislikedVec.tones[t] ?? 0);
    }
  }

  return { movie: candidate, rawScore: score, matchedFeatures };
}

// ─── Explanation builder ──────────────────────────────────────────────────────

function buildExplanation(
  candidate: Movie,
  features: MatchedFeature[],
  likedMovies: Movie[],
  dislikedMovies: Movie[],
): string {
  // Sort features by contribution (weight × strength)
  const weightOf = (f: MatchedFeature): number => {
    const map: Record<MatchedFeature["type"], number> = {
      director: W.director, genre: W.genre, theme: W.theme,
      mood: W.mood, tone: W.tone, complexity: W.complexity,
      pacing: W.pacing, era: W.era,
    };
    return map[f.type] * f.strength;
  };

  const sorted = [...features].sort((a, b) => weightOf(b) - weightOf(a));
  const top = sorted.slice(0, 3);

  const parts: string[] = [];

  for (const f of top) {
    switch (f.type) {
      case "director": {
        const dirMovies = likedMovies.filter(m => m.director === f.value).map(m => m.title);
        if (dirMovies.length > 0) {
          parts.push(
            `You loved ${dirMovies.slice(0, 2).join(" and ")} — ${candidate.director} directed this one too.`
          );
        }
        break;
      }
      case "genre": {
        const genreCount = likedMovies.filter(m => m.genre === f.value).length;
        parts.push(
          `${candidate.genre} is your go-to genre (${genreCount} liked film${genreCount !== 1 ? "s" : ""}).`
        );
        break;
      }
      case "theme": {
        const themeMovies = likedMovies.filter(m => m.themes.includes(f.value)).map(m => m.title);
        if (themeMovies.length > 0) {
          parts.push(
            `The theme of "${f.value}" runs through your favourites like ${themeMovies[0]}${themeMovies[1] ? ` and ${themeMovies[1]}` : ""}.`
          );
        }
        break;
      }
      case "mood": {
        const moodMovies = likedMovies.filter(m => m.mood.includes(f.value)).map(m => m.title);
        if (moodMovies.length > 0) {
          parts.push(
            `You gravitate toward "${f.value}" films — ${moodMovies[0]}${moodMovies[1] ? ` and ${moodMovies[1]}` : ""} share this quality.`
          );
        }
        break;
      }
      case "tone": {
        const toneMovies = likedMovies.filter(m => m.tone.includes(f.value)).map(m => m.title);
        if (toneMovies.length > 0) {
          parts.push(
            `Its "${f.value}" tone matches films you've enjoyed, like ${toneMovies[0]}.`
          );
        }
        break;
      }
      case "complexity": {
        const label = f.value === "complex" ? "narratively complex"
                    : f.value === "layered"  ? "layered"
                    :                          "clean and accessible";
        parts.push(`Like your favourite films, this one has ${label} storytelling.`);
        break;
      }
      case "pacing": {
        const label = f.value === "fast" ? "fast-paced" : f.value === "slow" ? "slow-burn" : "well-paced";
        parts.push(`Its ${label} rhythm matches films you consistently enjoy.`);
        break;
      }
      case "era": {
        const eraLabel: Record<string, string> = {
          classic: "classic cinema era", "90s": "90s", "2000s": "2000s",
          "2010s": "2010s", modern: "modern era",
        };
        parts.push(`You tend to enjoy films from the ${eraLabel[f.value] ?? f.value}.`);
        break;
      }
    }
  }

  // Deduplicate and cap
  const seen = new Set<string>();
  const unique = parts.filter(p => { if (seen.has(p)) return false; seen.add(p); return true; });

  return unique.slice(0, 2).join(" ") || `This film shares key qualities with movies you've enjoyed.`;
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function recommendMovies(
  likedMovies: Movie[],
  dislikedMovies: Movie[],
  seenIds: Set<string>,
  catalog: Movie[],
  topK = 5,
): Recommendation[] {
  if (likedMovies.length === 0) return [];

  const likedVec    = buildTasteVector(likedMovies);
  const dislikedVec = buildTasteVector(dislikedMovies);

  // Filter out anything the user has already seen (liked, disliked, or on the board)
  const candidates = catalog.filter(m => !seenIds.has(m.id));

  if (candidates.length === 0) return [];

  // Score every candidate
  const scored: ScoredCandidate[] = candidates.map(m =>
    scoreCandidate(m, likedVec, dislikedVec)
  );

  // Sort descending by raw score
  scored.sort((a, b) => b.rawScore - a.rawScore);

  // Ensure genre diversity in the top results: don't return more than 2 per genre
  const genreCount: Record<string, number> = {};
  const diverse: ScoredCandidate[] = [];
  for (const sc of scored) {
    const g = sc.movie.genre;
    if ((genreCount[g] ?? 0) < 2) {
      diverse.push(sc);
      genreCount[g] = (genreCount[g] ?? 0) + 1;
    }
    if (diverse.length >= topK) break;
  }

  // Build final recommendations with explanations
  return diverse.map((sc, rank) => ({
    movie: sc.movie,
    score: Math.round(sc.rawScore * 10) / 10,
    rank: rank + 1,
    explanation: buildExplanation(sc.movie, sc.matchedFeatures, likedMovies, dislikedMovies),
    matchedFeatures: sc.matchedFeatures
      .sort((a, b) => {
        const weightOf = (f: MatchedFeature) => {
          const map: Record<MatchedFeature["type"], number> = {
            director: W.director, genre: W.genre, theme: W.theme,
            mood: W.mood, tone: W.tone, complexity: W.complexity,
            pacing: W.pacing, era: W.era,
          };
          return map[f.type] * f.strength;
        };
        return weightOf(b) - weightOf(a);
      })
      .slice(0, 4),
  }));
}
