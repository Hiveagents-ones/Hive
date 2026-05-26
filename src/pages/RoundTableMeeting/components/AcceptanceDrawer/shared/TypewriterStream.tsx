import React, { useState, useEffect, useRef } from "react";
import styles from "./TypewriterStream.module.css";

interface Props {
  text: string;
  placeholder?: string;
  animated?: boolean;
}

export const TypewriterStream: React.FC<Props> = ({
  text,
  placeholder,
  animated = true,
}) => {
  const [displayed, setDisplayed] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const prevTextRef = useRef(text);

  useEffect(() => {
    if (!animated) {
      setDisplayed(text);
      setIsTyping(false);
      return;
    }

    if (text === prevTextRef.current) return;

    const prev = prevTextRef.current;
    prevTextRef.current = text;

    // If text shrank or changed dramatically, restart animation
    if (!text.startsWith(prev) || text.length < prev.length) {
      setDisplayed("");
      setIsTyping(true);
      let i = 0;
      const timer = setInterval(() => {
        i += 1;
        if (i >= text.length) {
          clearInterval(timer);
          setDisplayed(text);
          setIsTyping(false);
        } else {
          setDisplayed(text.slice(0, i));
        }
      }, 18);
      return () => clearInterval(timer);
    }

    // Append new chars one by one
    if (text.length > prev.length) {
      setIsTyping(true);
      let i = prev.length;
      const timer = setInterval(() => {
        i += 1;
        if (i >= text.length) {
          clearInterval(timer);
          setDisplayed(text);
          setIsTyping(false);
        } else {
          setDisplayed(text.slice(0, i));
        }
      }, 18);
      return () => clearInterval(timer);
    }
  }, [text, animated]);

  const showCursor = isTyping || !displayed;

  if (!displayed) {
    return (
      <div className={styles.box}>
        <span className={styles.placeholder}>{placeholder || "等待..."}</span>
        {showCursor && (
          <span className={styles.cursor} data-testid="typewriter-cursor">
            ▍
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={styles.box}>
      {displayed}
      {showCursor && (
        <span className={styles.cursor} data-testid="typewriter-cursor">
          ▍
        </span>
      )}
    </div>
  );
};
