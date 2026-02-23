"use client";

import { Draggable } from "@hello-pangea/dnd";
import { Movie } from "@/types";
import styles from "./MovieCard.module.css";

interface MovieCardProps {
  movie: Movie;
  index: number;
}

export default function MovieCard({ movie, index }: MovieCardProps) {
  return (
    <Draggable draggableId={movie.id} index={index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          className={`${styles.card} ${snapshot.isDragging ? styles.dragging : ""}`}
        >
          <div className={styles.poster}>{movie.poster}</div>
          <div className={styles.info}>
            <div className={styles.header}>
              <h3 className={styles.title}>{movie.title}</h3>
              <span className={styles.year}>{movie.year}</span>
            </div>
            <div className={styles.meta}>
              <span className={styles.genre}>{movie.genre}</span>
              <span className={styles.rating}>⭐ {movie.rating}</span>
            </div>
            <p className={styles.description}>{movie.description}</p>
          </div>
        </div>
      )}
    </Draggable>
  );
}
