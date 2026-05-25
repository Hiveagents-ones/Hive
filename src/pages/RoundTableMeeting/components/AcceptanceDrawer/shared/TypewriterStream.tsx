import React from "react";
import styles from "./TypewriterStream.module.css";

interface Props {
  text: string;
  placeholder?: string;
}

export const TypewriterStream: React.FC<Props> = ({ text, placeholder }) => {
  if (!text) {
    return (
      <div className={styles.box}>
        <span className={styles.placeholder}>{placeholder || "等待..."}</span>
        <span className={styles.cursor} data-testid="typewriter-cursor">▍</span>
      </div>
    );
  }
  return (
    <div className={styles.box}>
      {text}
      <span className={styles.cursor} data-testid="typewriter-cursor">▍</span>
    </div>
  );
};
