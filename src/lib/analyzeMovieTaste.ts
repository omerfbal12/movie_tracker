import { Movie, AnalysisResult, TraitScore, Conflict, Recommendation } from "@/types";
import { recommendMovies } from "./recommendMovies";
import { CATALOG } from "@/data/catalog";

// ─── helpers ────────────────────────────────────────────────────────────────

function countFrequency<T extends string>(items: T[]): Record<string, number> {
  return items.reduce<Record<string, number>>((acc, item) => {
    acc[item] = (acc[item] ?? 0) + 1;
    return acc;
  }, {});
}

function topN(freq: Record<string, number>, n: number): string[] {
  return Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k]) => k);
}

function avg(nums: number[]): number {
  if (nums.length === 0) return 0;
  return nums.reduce((s, n) => s + n, 0) / nums.length;
}

// ─── archetype map ───────────────────────────────────────────────────────────

interface Archetype {
  name: string;
  emoji: string;
  // Returns a score 0-100 for how well this fits the profile
  score: (profile: TasteProfile) => number;
}

interface TasteProfile {
  likedMovies: Movie[];
  dislikedMovies: Movie[];
  likedGenres: Record<string, number>;
  dislikedGenres: Record<string, number>;
  likedThemes: Record<string, number>;
  dislikedThemes: Record<string, number>;
  likedMoods: Record<string, number>;
  dislikedMoods: Record<string, number>;
  likedTones: Record<string, number>;
  dislikedTones: Record<string, number>;
  likedComplexity: Record<string, number>;
  likedPacing: Record<string, number>;
  avgLikedRating: number;
  avgDislikedRating: number;
}

const ARCHETYPES: Archetype[] = [
  {
    name: "The Cerebral Escapist",
    emoji: "🧠",
    score: ({ likedThemes, likedTones, likedComplexity }) => {
      let s = 0;
      s += (likedThemes["reality vs illusion"] ?? 0) * 20;
      s += (likedThemes["identity"] ?? 0) * 15;
      s += (likedTones["cerebral"] ?? 0) * 20;
      s += (likedComplexity["complex"] ?? 0) * 25;
      s += (likedComplexity["layered"] ?? 0) * 10;
      return Math.min(s, 100);
    },
  },
  {
    name: "The Emotional Storyteller",
    emoji: "💛",
    score: ({ likedMoods, likedThemes, likedTones }) => {
      let s = 0;
      s += (likedMoods["uplifting"] ?? 0) * 20;
      s += (likedMoods["emotional"] ?? 0) * 20;
      s += (likedMoods["bittersweet"] ?? 0) * 15;
      s += (likedThemes["redemption"] ?? 0) * 15;
      s += (likedThemes["love"] ?? 0) * 10;
      s += (likedTones["sentimental"] ?? 0) * 20;
      return Math.min(s, 100);
    },
  },
  {
    name: "The Adrenaline Junkie",
    emoji: "⚡",
    score: ({ likedPacing, likedMoods, likedTones }) => {
      let s = 0;
      s += (likedPacing["fast"] ?? 0) * 25;
      s += (likedMoods["intense"] ?? 0) * 20;
      s += (likedMoods["adrenaline"] ?? 0) * 25;
      s += (likedTones["epic"] ?? 0) * 15;
      s += (likedTones["intense"] ?? 0) * 15;
      return Math.min(s, 100);
    },
  },
  {
    name: "The Dark Realist",
    emoji: "🌑",
    score: ({ likedMoods, likedTones, likedThemes }) => {
      let s = 0;
      s += (likedMoods["dark"] ?? 0) * 25;
      s += (likedMoods["gritty"] ?? 0) * 20;
      s += (likedTones["gritty"] ?? 0) * 20;
      s += (likedThemes["corruption"] ?? 0) * 15;
      s += (likedThemes["morality"] ?? 0) * 20;
      return Math.min(s, 100);
    },
  },
  {
    name: "The Hopeful Dreamer",
    emoji: "🌅",
    score: ({ likedMoods, likedThemes, likedTones }) => {
      let s = 0;
      s += (likedMoods["uplifting"] ?? 0) * 25;
      s += (likedMoods["hopeful"] ?? 0) * 25;
      s += (likedThemes["hope"] ?? 0) * 20;
      s += (likedThemes["dreams"] ?? 0) * 15;
      s += (likedTones["feel-good"] ?? 0) * 15;
      return Math.min(s, 100);
    },
  },
  {
    name: "The Eclectic Critic",
    emoji: "🎨",
    score: ({ likedMovies, likedGenres }) => {
      const uniqueGenres = Object.keys(likedGenres).length;
      const s = uniqueGenres * 15 + (likedMovies.length > 5 ? 25 : 0);
      return Math.min(s, 100);
    },
  },
  {
    name: "The Nostalgia Buff",
    emoji: "📽️",
    score: ({ likedMovies }) => {
      const classicCount = likedMovies.filter(
        (m) => m.era === "classic" || m.era === "90s"
      ).length;
      return Math.min(classicCount * 30, 100);
    },
  },
  {
    name: "The Blockbuster Fan",
    emoji: "🍿",
    score: ({ likedTones, likedComplexity, likedPacing }) => {
      let s = 0;
      s += (likedTones["fun"] ?? 0) * 20;
      s += (likedTones["epic"] ?? 0) * 15;
      s += (likedComplexity["simple"] ?? 0) * 20;
      s += (likedPacing["fast"] ?? 0) * 15;
      return Math.min(s, 100);
    },
  },
  {
    name: "The Auteur Admirer",
    emoji: "🎬",
    score: ({ likedMovies }) => {
      const directorFreq = countFrequency(likedMovies.map((m) => m.director));
      const maxRepeat = Math.max(0, ...Object.values(directorFreq));
      return Math.min(maxRepeat * 35, 100);
    },
  },
];

// ─── conflict detection ──────────────────────────────────────────────────────

function detectConflicts(
  likedMovies: Movie[],
  dislikedMovies: Movie[]
): Conflict[] {
  const conflicts: Conflict[] = [];

  // Genre conflicts
  const likedGenres = new Set(likedMovies.map((m) => m.genre));
  const dislikedGenres = new Set(dislikedMovies.map((m) => m.genre));
  for (const genre of likedGenres) {
    if (dislikedGenres.has(genre)) {
      conflicts.push({
        trait: `${genre} films`,
        likedExamples: likedMovies
          .filter((m) => m.genre === genre)
          .map((m) => m.title),
        dislikedExamples: dislikedMovies
          .filter((m) => m.genre === genre)
          .map((m) => m.title),
        description: `You liked some ${genre} films but not others — you're selective within the genre, likely caring more about execution than category.`,
      });
    }
  }

  // Mood conflicts
  const likedMoodSet = new Set(likedMovies.flatMap((m) => m.mood));
  const dislikedMoodSet = new Set(dislikedMovies.flatMap((m) => m.mood));
  const moodOverlap = [...likedMoodSet].filter((m) => dislikedMoodSet.has(m));
  for (const mood of moodOverlap.slice(0, 2)) {
    const likedEx = likedMovies
      .filter((m) => m.mood.includes(mood))
      .map((m) => m.title);
    const dislikedEx = dislikedMovies
      .filter((m) => m.mood.includes(mood))
      .map((m) => m.title);
    if (likedEx.length > 0 && dislikedEx.length > 0) {
      conflicts.push({
        trait: `"${mood}" mood`,
        likedExamples: likedEx,
        dislikedExamples: dislikedEx,
        description: `Both liked and disliked movies share a "${mood}" mood — suggesting that mood alone doesn't drive your preferences; story and execution matter more.`,
      });
    }
  }

  // Complexity conflicts
  const likedComplex = new Set(likedMovies.map((m) => m.complexity));
  const dislikedComplex = new Set(dislikedMovies.map((m) => m.complexity));
  for (const c of likedComplex) {
    if (dislikedComplex.has(c)) {
      conflicts.push({
        trait: `${c} narratives`,
        likedExamples: likedMovies
          .filter((m) => m.complexity === c)
          .map((m) => m.title),
        dislikedExamples: dislikedMovies
          .filter((m) => m.complexity === c)
          .map((m) => m.title),
        description: `You've both embraced and rejected ${c} storytelling — narrative depth alone doesn't win you over; there's something else at play.`,
      });
    }
  }

  // Deduplicate by trait label and cap at 3
  const seen = new Set<string>();
  return conflicts
    .filter((c) => {
      if (seen.has(c.trait)) return false;
      seen.add(c.trait);
      return true;
    })
    .slice(0, 3);
}

// ─── insight generation ──────────────────────────────────────────────────────

function generateInsights(profile: TasteProfile): string[] {
  const insights: string[] = [];
  const {
    likedMovies,
    dislikedMovies,
    likedGenres,
    likedThemes,
    likedMoods,
    likedTones,
    likedComplexity,
    likedPacing,
    avgLikedRating,
    avgDislikedRating,
  } = profile;

  // Director loyalty
  const directorFreq = countFrequency(likedMovies.map((m) => m.director));
  const topDirector = topN(directorFreq, 1)[0];
  if (topDirector && directorFreq[topDirector] >= 2) {
    insights.push(
      `You have a clear affinity for ${topDirector}'s work — ${directorFreq[topDirector]} of their films made your liked list.`
    );
  }

  // Pacing preference
  const fastCount = likedPacing["fast"] ?? 0;
  const slowCount = likedPacing["slow"] ?? 0;
  if (fastCount > slowCount + 1) {
    insights.push(
      `You gravitate toward fast-paced films — you prefer stories that keep you on the edge of your seat over slow-burn narratives.`
    );
  } else if (slowCount > fastCount + 1) {
    insights.push(
      `You have patience for slow-burn storytelling — you're comfortable with films that take their time to build atmosphere and character.`
    );
  }

  // Complexity preference
  const complexCount = likedComplexity["complex"] ?? 0;
  const simpleCount = likedComplexity["simple"] ?? 0;
  if (complexCount >= 2) {
    insights.push(
      `You're drawn to narratively complex films — you enjoy stories that demand your full attention and reward repeat viewings.`
    );
  } else if (simpleCount >= 2) {
    insights.push(
      `You appreciate clean, accessible storytelling — you value emotional clarity over convoluted plots.`
    );
  }

  // Top theme
  const topTheme = topN(likedThemes, 1)[0];
  if (topTheme) {
    insights.push(
      `"${topTheme}" is your most recurring theme — it appears across multiple films you enjoyed, suggesting a deep resonance with this subject.`
    );
  }

  // Rating tendency
  const ratedHighAndLiked = likedMovies.filter((m) => m.rating >= 8.5).length;
  const ratedHighAndDisliked = dislikedMovies.filter(
    (m) => m.rating >= 8.5
  ).length;
  if (ratedHighAndDisliked >= 1) {
    insights.push(
      `You're not swayed by critical consensus — you disliked ${ratedHighAndDisliked} highly-rated film(s), showing independent taste.`
    );
  } else if (ratedHighAndLiked >= 3) {
    insights.push(
      `Your taste aligns well with critical acclaim — most of your liked films are also highly rated by critics.`
    );
  }

  // Mood tendency
  const darkCount = (likedMoods["dark"] ?? 0) + (likedTones["gritty"] ?? 0);
  const upliftingCount =
    (likedMoods["uplifting"] ?? 0) + (likedTones["feel-good"] ?? 0);
  if (darkCount > upliftingCount + 1) {
    insights.push(
      `You lean toward darker, more intense cinema — you're not looking for feel-good escapism but something with more emotional weight.`
    );
  } else if (upliftingCount > darkCount + 1) {
    insights.push(
      `You're drawn to uplifting stories — films that leave you feeling something positive tend to resonate most with you.`
    );
  }

  // Era preference
  const classicEraCount = likedMovies.filter(
    (m) => m.era === "classic" || m.era === "90s"
  ).length;
  const modernEraCount = likedMovies.filter(
    (m) => m.era === "modern" || m.era === "2010s"
  ).length;
  if (classicEraCount > modernEraCount + 1) {
    insights.push(
      `Your taste skews toward classic and 90s cinema — you may feel that storytelling from that era had a different quality that modern films lack.`
    );
  } else if (modernEraCount > classicEraCount + 1) {
    insights.push(
      `You're drawn to contemporary filmmaking — modern production values and current storytelling styles resonate with you.`
    );
  }

  // Top genre
  const topGenre = topN(likedGenres, 1)[0];
  if (topGenre && (likedGenres[topGenre] ?? 0) >= 2) {
    insights.push(
      `${topGenre} is your dominant genre — it shows up the most across your liked films.`
    );
  }

  return insights.slice(0, 5);
}

// ─── rating tendency sentence ────────────────────────────────────────────────

function ratingTendencyText(
  likedMovies: Movie[],
  dislikedMovies: Movie[]
): string {
  const avgLiked = avg(likedMovies.map((m) => m.rating));
  const avgDisliked = avg(dislikedMovies.map((m) => m.rating));

  if (dislikedMovies.length === 0) {
    return `Your liked films average an IMDb score of ${avgLiked.toFixed(1)} — a strong baseline.`;
  }
  if (avgLiked > avgDisliked + 0.5) {
    return `Your liked films average ${avgLiked.toFixed(1)} on IMDb vs ${avgDisliked.toFixed(1)} for disliked — your taste largely aligns with critical consensus.`;
  }
  if (avgDisliked > avgLiked + 0.3) {
    return `Interestingly, your disliked films average ${avgDisliked.toFixed(1)} on IMDb vs ${avgLiked.toFixed(1)} for liked — you're a contrarian who doesn't always follow the crowd.`;
  }
  return `Your liked (${avgLiked.toFixed(1)}) and disliked (${avgDisliked.toFixed(1)}) films have similar IMDb scores — you clearly judge on personal taste, not ratings.`;
}

// ─── top traits ──────────────────────────────────────────────────────────────

function buildTopTraits(profile: TasteProfile): TraitScore[] {
  const { likedMovies, likedMoods, likedTones, likedComplexity, likedPacing } =
    profile;
  const total = likedMovies.length || 1;

  const candidates: TraitScore[] = [
    {
      label: "Cerebral",
      score: Math.round(
        (((likedTones["cerebral"] ?? 0) + (likedComplexity["complex"] ?? 0)) /
          (total * 2)) *
          100
      ),
      emoji: "🧠",
    },
    {
      label: "Emotional",
      score: Math.round(
        (((likedMoods["emotional"] ?? 0) + (likedTones["emotional"] ?? 0)) /
          (total * 2)) *
          100
      ),
      emoji: "💛",
    },
    {
      label: "Action-Oriented",
      score: Math.round(
        (((likedPacing["fast"] ?? 0) + (likedTones["intense"] ?? 0)) /
          (total * 2)) *
          100
      ),
      emoji: "⚡",
    },
    {
      label: "Dark & Gritty",
      score: Math.round(
        (((likedMoods["dark"] ?? 0) + (likedTones["gritty"] ?? 0)) /
          (total * 2)) *
          100
      ),
      emoji: "🌑",
    },
    {
      label: "Uplifting",
      score: Math.round(
        (((likedMoods["uplifting"] ?? 0) + (likedTones["feel-good"] ?? 0)) /
          (total * 2)) *
          100
      ),
      emoji: "🌅",
    },
    {
      label: "Stylish",
      score: Math.round(((likedTones["stylish"] ?? 0) / total) * 100),
      emoji: "✨",
    },
    {
      label: "Epic Scale",
      score: Math.round(((likedTones["epic"] ?? 0) / total) * 100),
      emoji: "🏔️",
    },
    {
      label: "Thoughtful Pacing",
      score: Math.round(
        (((likedPacing["slow"] ?? 0) + (likedPacing["moderate"] ?? 0)) /
          (total * 2)) *
          100
      ),
      emoji: "🎭",
    },
  ];

  return candidates
    .filter((t) => t.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);
}

// ─── summary sentence ────────────────────────────────────────────────────────

function buildSummary(
  archetype: string,
  profile: TasteProfile,
  conflicts: Conflict[]
): string {
  const { likedMovies, likedGenres, likedThemes } = profile;
  const topGenre = topN(likedGenres, 1)[0] ?? "diverse";
  const topTheme = topN(likedThemes, 1)[0] ?? "compelling stories";
  const conflictNote =
    conflicts.length > 0
      ? ` You show some interesting contradictions — your taste doesn't fit neatly into one box.`
      : "";

  return (
    `As ${archetype.startsWith("The") ? archetype : "the " + archetype}, you're drawn to films that explore "${topTheme}" with ${topGenre !== "diverse" ? topGenre.toLowerCase() + " as your go-to genre" : "a variety of genres"}. ` +
    `You've rated ${likedMovies.length} film${likedMovies.length !== 1 ? "s" : ""} positively, revealing a viewer who values ${
      (profile.likedComplexity["complex"] ?? 0) >= 2
        ? "depth and narrative complexity"
        : "emotional resonance and strong storytelling"
    }.` +
    conflictNote
  );
}

// ─── main export ─────────────────────────────────────────────────────────────

/**
 * @param likedMovies    Movies the user dragged to the Liked panel
 * @param dislikedMovies Movies the user dragged to the Disliked panel
 * @param allBoardMovies Every movie that was ever on the board (so the
 *                       recommender knows what the user has already seen)
 */
export function analyzeMovieTaste(
  likedMovies: Movie[],
  dislikedMovies: Movie[],
  allBoardMovies: Movie[]
): AnalysisResult {
  // Build frequency maps
  const likedGenres = countFrequency(likedMovies.map((m) => m.genre));
  const dislikedGenres = countFrequency(dislikedMovies.map((m) => m.genre));
  const likedThemes = countFrequency(likedMovies.flatMap((m) => m.themes));
  const dislikedThemes = countFrequency(
    dislikedMovies.flatMap((m) => m.themes)
  );
  const likedMoods = countFrequency(likedMovies.flatMap((m) => m.mood));
  const dislikedMoods = countFrequency(dislikedMovies.flatMap((m) => m.mood));
  const likedTones = countFrequency(likedMovies.flatMap((m) => m.tone));
  const dislikedTones = countFrequency(dislikedMovies.flatMap((m) => m.tone));
  const likedComplexity = countFrequency(likedMovies.map((m) => m.complexity));
  const likedPacing = countFrequency(likedMovies.map((m) => m.pacing));

  const profile: TasteProfile = {
    likedMovies,
    dislikedMovies,
    likedGenres,
    dislikedGenres,
    likedThemes,
    dislikedThemes,
    likedMoods,
    dislikedMoods,
    likedTones,
    dislikedTones,
    likedComplexity,
    likedPacing,
    avgLikedRating: avg(likedMovies.map((m) => m.rating)),
    avgDislikedRating: avg(dislikedMovies.map((m) => m.rating)),
  };

  // Pick best archetype
  const scoredArchetypes = ARCHETYPES.map((a) => ({
    ...a,
    computed: a.score(profile),
  })).sort((a, b) => b.computed - a.computed);

  const bestArchetype = scoredArchetypes[0];

  // Build genre breakdown (only genres that appear in either list)
  const allGenres = new Set([
    ...Object.keys(likedGenres),
    ...Object.keys(dislikedGenres),
  ]);
  const genreBreakdown = [...allGenres]
    .map((genre) => ({
      genre,
      liked: likedGenres[genre] ?? 0,
      disliked: dislikedGenres[genre] ?? 0,
    }))
    .sort((a, b) => b.liked + b.disliked - (a.liked + a.disliked));

  // Mood profile
  const allMoods = new Set([
    ...Object.keys(likedMoods),
    ...Object.keys(dislikedMoods),
  ]);
  const moodProfile = [...allMoods]
    .map((mood) => ({
      mood,
      liked: likedMoods[mood] ?? 0,
      disliked: dislikedMoods[mood] ?? 0,
    }))
    .filter((m) => m.liked + m.disliked >= 2)
    .sort((a, b) => b.liked - a.liked)
    .slice(0, 6);

  const conflicts = detectConflicts(likedMovies, dislikedMovies);
  const insights = generateInsights(profile);
  const topTraits = buildTopTraits(profile);
  const summary = buildSummary(bestArchetype.name, profile, conflicts);
  const ratingTendency = ratingTendencyText(likedMovies, dislikedMovies);

  // ── Recommendations ────────────────────────────────────────────
  // "Seen" = every movie that appeared on the board (regardless of panel)
  const seenIds = new Set(allBoardMovies.map((m) => m.id));
  const recommendations: Recommendation[] = recommendMovies(
    likedMovies,
    dislikedMovies,
    seenIds,
    CATALOG,
    5
  );

  return {
    archetype: bestArchetype.name,
    archetypeEmoji: bestArchetype.emoji,
    summary,
    topTraits,
    genreBreakdown,
    moodProfile,
    conflicts,
    insights,
    ratingTendency,
    recommendations,
  };
}
