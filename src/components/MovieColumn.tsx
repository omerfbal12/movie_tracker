"use client";

import { Droppable } from "@hello-pangea/dnd";
import { Movie, Column } from "@/types";
import MovieCard from "./MovieCard";
import styles from "./MovieColumn.module.css";

interface MovieColumnProps {
  column: Column;
  movies: Movie[];
}

export default function MovieColumn({ column, movies }: MovieColumnProps) {
  const isLiked = column.id === "liked";
  const isDisliked = column.id === "disliked";
  const isMain = column.id === "movies";

  return (
    <div
      className={`${styles.column} ${isLiked ? styles.likedColumn : ""} ${
        isDisliked ? styles.dislikedColumn : ""
      } ${isMain ? styles.mainColumn : ""}`}
    >
      <div className={styles.columnHeader}>
        <h2 className={styles.columnTitle}>{column.title}</h2>
        <span className={styles.count}>{movies.length}</span>
      </div>

      <Droppable droppableId={column.id}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={`${styles.dropZone} ${
              snapshot.isDraggingOver ? styles.draggingOver : ""
            } ${
              snapshot.isDraggingOver && isLiked ? styles.draggingOverLiked : ""
            } ${
              snapshot.isDraggingOver && isDisliked
                ? styles.draggingOverDisliked
                : ""
            }`}
          >
            {movies.length === 0 && !snapshot.isDraggingOver && (
              <div className={styles.emptyState}>
                {isLiked && (
                  <>
                    <span className={styles.emptyIcon}>👍</span>
                    <p>Drop movies you liked here</p>
                  </>
                )}
                {isDisliked && (
                  <>
                    <span className={styles.emptyIcon}>👎</span>
                    <p>Drop movies you disliked here</p>
                  </>
                )}
                {isMain && (
                  <>
                    <span className={styles.emptyIcon}>🎬</span>
                    <p>No movies left!</p>
                  </>
                )}
              </div>
            )}
            {movies.map((movie, index) => (
              <MovieCard key={movie.id} movie={movie} index={index} />
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </div>
  );
}
