"use client";

import { useState, useEffect, useCallback } from "react";
import { DragDropContext, DropResult } from "@hello-pangea/dnd";
import { BoardState, ColumnId, AnalysisResult } from "@/types";
import { initialBoardState } from "@/data/movies";
import { analyzeMovieTaste } from "@/lib/analyzeMovieTaste";
import MovieColumn from "./MovieColumn";
import AnalysisModal from "./AnalysisModal";
import styles from "./MovieBoard.module.css";

export default function MovieBoard() {
  // ── Hydration guard: only render DnD on the client ──────────────
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  // ── Board state ──────────────────────────────────────────────────
  const [board, setBoard] = useState<BoardState>(initialBoardState);

  // ── Analysis state ───────────────────────────────────────────────
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [showModal, setShowModal] = useState(false);

  const likedCount = board.columns.liked.movieIds.length;
  const dislikedCount = board.columns.disliked.movieIds.length;
  const totalRated = likedCount + dislikedCount;
  const canAnalyze = likedCount + dislikedCount >= 1;

  // ── Drag & drop ──────────────────────────────────────────────────
  const onDragEnd = (result: DropResult) => {
    const { destination, source, draggableId } = result;

    if (!destination) return;
    if (
      destination.droppableId === source.droppableId &&
      destination.index === source.index
    ) return;

    const sourceColumnId = source.droppableId as ColumnId;
    const destColumnId = destination.droppableId as ColumnId;
    const sourceColumn = board.columns[sourceColumnId];
    const destColumn = board.columns[destColumnId];

    if (sourceColumnId === destColumnId) {
      const newMovieIds = Array.from(sourceColumn.movieIds);
      newMovieIds.splice(source.index, 1);
      newMovieIds.splice(destination.index, 0, draggableId);
      setBoard((prev) => ({
        ...prev,
        columns: {
          ...prev.columns,
          [sourceColumnId]: { ...sourceColumn, movieIds: newMovieIds },
        },
      }));
      return;
    }

    const sourceMovieIds = Array.from(sourceColumn.movieIds);
    sourceMovieIds.splice(source.index, 1);
    const destMovieIds = Array.from(destColumn.movieIds);
    destMovieIds.splice(destination.index, 0, draggableId);

    setBoard((prev) => ({
      ...prev,
      columns: {
        ...prev.columns,
        [sourceColumnId]: { ...sourceColumn, movieIds: sourceMovieIds },
        [destColumnId]: { ...destColumn, movieIds: destMovieIds },
      },
    }));
  };

  // ── Reset ────────────────────────────────────────────────────────
  const handleReset = () => {
    setBoard(initialBoardState);
    setAnalysisResult(null);
    setShowModal(false);
  };

  // ── Analyze ──────────────────────────────────────────────────────
  const handleAnalyze = () => {
    const likedMovies = board.columns.liked.movieIds.map(
      (id) => board.movies[id]
    );
    const dislikedMovies = board.columns.disliked.movieIds.map(
      (id) => board.movies[id]
    );
    // Pass every movie that was ever on the board so the recommender
    // knows what the user has already seen (regardless of panel).
    const allBoardMovies = Object.values(board.movies);
    const result = analyzeMovieTaste(likedMovies, dislikedMovies, allBoardMovies);
    setAnalysisResult(result);
    setShowModal(true);
  };

  const handleCloseModal = useCallback(() => setShowModal(false), []);

  // ── Render skeleton until mounted (prevents hydration mismatch) ──
  if (!mounted) {
    return (
      <div className={styles.boardWrapper}>
        <div className={styles.header} />
        <div className={styles.board} />
      </div>
    );
  }

  return (
    <div className={styles.boardWrapper}>
      <header className={styles.header}>
        <div className={styles.headerContent}>
          <div className={styles.logo}>🎬</div>
          <div>
            <h1 className={styles.title}>Movie Tracker</h1>
            <p className={styles.subtitle}>
              Drag movies to the panels below to track what you loved and what
              you didn&apos;t
            </p>
          </div>
        </div>
        <div className={styles.stats}>
          <div className={styles.stat}>
            <span className={styles.statValue}>{totalRated}</span>
            <span className={styles.statLabel}>Rated</span>
          </div>
          <div className={`${styles.stat} ${styles.statLiked}`}>
            <span className={styles.statValue}>{likedCount}</span>
            <span className={styles.statLabel}>👍 Liked</span>
          </div>
          <div className={`${styles.stat} ${styles.statDisliked}`}>
            <span className={styles.statValue}>{dislikedCount}</span>
            <span className={styles.statLabel}>👎 Disliked</span>
          </div>

          {canAnalyze && (
            <button className={styles.analyzeBtn} onClick={handleAnalyze}>
              🔍 Analyze My Taste
            </button>
          )}

          <button className={styles.resetBtn} onClick={handleReset}>
            ↺ Reset
          </button>
        </div>
      </header>

      <DragDropContext onDragEnd={onDragEnd}>
        <div className={styles.board}>
          {board.columnOrder.map((columnId) => {
            const column = board.columns[columnId];
            const movies = column.movieIds.map((id) => board.movies[id]);
            return (
              <MovieColumn key={column.id} column={column} movies={movies} />
            );
          })}
        </div>
      </DragDropContext>

      <footer className={styles.footer}>
        {canAnalyze ? (
          <p>
            You&apos;ve rated <strong>{totalRated}</strong> movie
            {totalRated !== 1 ? "s" : ""} — click{" "}
            <strong>Analyze My Taste</strong> to see your profile ✨
          </p>
        ) : (
          <p>Drag movies to the Liked or Disliked panels to start rating ✨</p>
        )}
      </footer>

      {showModal && analysisResult && (
        <AnalysisModal result={analysisResult} onClose={handleCloseModal} />
      )}
    </div>
  );
}
