"use client";

import { useEffect, useRef } from "react";
import { AnalysisResult } from "@/types";
import RecommendationCard from "./RecommendationCard";
import styles from "./AnalysisModal.module.css";

interface AnalysisModalProps {
  result: AnalysisResult;
  onClose: () => void;
}

export default function AnalysisModal({ result, onClose }: AnalysisModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);

  // Close on Escape key
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  // Close on backdrop click
  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === overlayRef.current) onClose();
  };

  return (
    <div
      className={styles.overlay}
      ref={overlayRef}
      onClick={handleOverlayClick}
      role="dialog"
      aria-modal="true"
      aria-label="Movie taste analysis"
    >
      <div className={styles.modal}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.archetypeBlock}>
            <span className={styles.archetypeEmoji}>{result.archetypeEmoji}</span>
            <div>
              <p className={styles.archetypeLabel}>Your Movie Archetype</p>
              <h2 className={styles.archetypeName}>{result.archetype}</h2>
            </div>
          </div>
          <button className={styles.closeBtn} onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className={styles.body}>
          {/* Summary */}
          <p className={styles.summary}>{result.summary}</p>

          {/* Top Traits */}
          {result.topTraits.length > 0 && (
            <section className={styles.section}>
              <h3 className={styles.sectionTitle}>🎯 Taste Profile</h3>
              <div className={styles.traits}>
                {result.topTraits.map((trait) => (
                  <div key={trait.label} className={styles.traitRow}>
                    <span className={styles.traitEmoji}>{trait.emoji}</span>
                    <span className={styles.traitLabel}>{trait.label}</span>
                    <div className={styles.barTrack}>
                      <div
                        className={styles.barFill}
                        style={{ width: `${trait.score}%` }}
                      />
                    </div>
                    <span className={styles.traitScore}>{trait.score}%</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Genre Breakdown */}
          {result.genreBreakdown.length > 0 && (
            <section className={styles.section}>
              <h3 className={styles.sectionTitle}>🎬 Genre Breakdown</h3>
              <div className={styles.genreGrid}>
                {result.genreBreakdown.map((g) => (
                  <div key={g.genre} className={styles.genreCard}>
                    <span className={styles.genreName}>{g.genre}</span>
                    <div className={styles.genreStats}>
                      {g.liked > 0 && (
                        <span className={styles.genreLiked}>👍 {g.liked}</span>
                      )}
                      {g.disliked > 0 && (
                        <span className={styles.genreDisliked}>
                          👎 {g.disliked}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Mood Profile */}
          {result.moodProfile.length > 0 && (
            <section className={styles.section}>
              <h3 className={styles.sectionTitle}>🌡️ Mood Affinity</h3>
              <div className={styles.moodGrid}>
                {result.moodProfile.map((m) => {
                  const total = m.liked + m.disliked;
                  const likedPct = Math.round((m.liked / total) * 100);
                  return (
                    <div key={m.mood} className={styles.moodRow}>
                      <span className={styles.moodLabel}>{m.mood}</span>
                      <div className={styles.moodBar}>
                        <div
                          className={styles.moodLikedFill}
                          style={{ width: `${likedPct}%` }}
                          title={`Liked: ${m.liked}`}
                        />
                        <div
                          className={styles.moodDislikedFill}
                          style={{ width: `${100 - likedPct}%` }}
                          title={`Disliked: ${m.disliked}`}
                        />
                      </div>
                      <span className={styles.moodStats}>
                        <span className={styles.moodLikedText}>+{m.liked}</span>
                        {m.disliked > 0 && (
                          <span className={styles.moodDislikedText}>
                            −{m.disliked}
                          </span>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Conflicts */}
          {result.conflicts.length > 0 && (
            <section className={styles.section}>
              <h3 className={styles.sectionTitle}>⚡ Interesting Contradictions</h3>
              <div className={styles.conflicts}>
                {result.conflicts.map((c) => (
                  <div key={c.trait} className={styles.conflictCard}>
                    <p className={styles.conflictTrait}>
                      Mixed feelings about <strong>{c.trait}</strong>
                    </p>
                    <p className={styles.conflictDesc}>{c.description}</p>
                    <div className={styles.conflictExamples}>
                      <div className={styles.conflictLiked}>
                        <span className={styles.conflictIcon}>👍</span>
                        {c.likedExamples.join(", ")}
                      </div>
                      <div className={styles.conflictDisliked}>
                        <span className={styles.conflictIcon}>👎</span>
                        {c.dislikedExamples.join(", ")}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Insights */}
          {result.insights.length > 0 && (
            <section className={styles.section}>
              <h3 className={styles.sectionTitle}>💡 Key Insights</h3>
              <ul className={styles.insights}>
                {result.insights.map((insight, i) => (
                  <li key={i} className={styles.insightItem}>
                    {insight}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Rating tendency */}
          <div className={styles.ratingNote}>
            <span className={styles.ratingIcon}>⭐</span>
            <p>{result.ratingTendency}</p>
          </div>

          {/* Recommendations */}
          {result.recommendations.length > 0 && (
            <section className={styles.section}>
              <div className={styles.recHeader}>
                <h3 className={styles.sectionTitle}>🍿 Recommended For You</h3>
                <span className={styles.recSubtitle}>
                  Based on your taste profile
                </span>
              </div>
              <div className={styles.recommendations}>
                {result.recommendations.map((rec) => (
                  <RecommendationCard key={rec.movie.id} rec={rec} />
                ))}
              </div>
            </section>
          )}
        </div>

        <div className={styles.footer}>
          <button className={styles.doneBtn} onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
