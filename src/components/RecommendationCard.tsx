"use client";

import { Recommendation } from "@/types";
import styles from "./RecommendationCard.module.css";

interface RecommendationCardProps {
  rec: Recommendation;
}

const FEATURE_EMOJI: Record<string, string> = {
  genre:      "🎬",
  theme:      "💡",
  mood:       "🌡️",
  tone:       "🎨",
  director:   "🎥",
  complexity: "🧩",
  pacing:     "⏱️",
  era:        "📅",
};

export default function RecommendationCard({ rec }: RecommendationCardProps) {
  const { movie, rank, explanation, matchedFeatures } = rec;

  return (
    <div className={styles.card}>
      {/* Rank badge */}
      <div className={styles.rank}>#{rank}</div>

      {/* Poster + core info */}
      <div className={styles.poster}>{movie.poster}</div>

      <div className={styles.body}>
        <div className={styles.titleRow}>
          <h4 className={styles.title}>{movie.title}</h4>
          <span className={styles.year}>{movie.year}</span>
        </div>

        <div className={styles.meta}>
          <span className={styles.genre}>{movie.genre}</span>
          <span className={styles.rating}>⭐ {movie.rating}</span>
        </div>

        <p className={styles.description}>{movie.description}</p>

        {/* Why you'd like it */}
        <div className={styles.whyBox}>
          <span className={styles.whyLabel}>Why you&apos;d like it</span>
          <p className={styles.whyText}>{explanation}</p>
        </div>

        {/* Matched feature tags */}
        {matchedFeatures.length > 0 && (
          <div className={styles.tags}>
            {matchedFeatures.slice(0, 4).map((f, i) => (
              <span key={i} className={styles.tag}>
                {FEATURE_EMOJI[f.type] ?? "•"} {f.value}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
