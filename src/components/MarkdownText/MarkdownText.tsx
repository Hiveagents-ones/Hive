import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import styles from "./MarkdownText.module.css";

interface Props {
  /** Raw markdown / plain text emitted by an agent or the backend. */
  text: string;
  /** Extra class on the wrapper (for context-specific spacing). */
  className?: string;
}

/**
 * Compact markdown renderer for round-table / acceptance surfaces.
 *
 * The dashboard's chat (``Dialog``), desk report (``Desk``) and delivery
 * README already render markdown; the round-table meeting + acceptance drawer
 * historically dumped raw ``{content}`` strings (incl. fenced code, lists and
 * even raw JSON). This component gives those surfaces the same GFM-aware
 * rendering with tighter, bubble/card-friendly spacing.
 *
 * Plain text passes through unchanged (markdown is a superset), so it is safe
 * to wrap fields that may or may not contain markdown.
 */
export const MarkdownText: React.FC<Props> = ({ text, className }) => (
  <div className={`${styles.md}${className ? ` ${className}` : ""}`}>
    <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
  </div>
);

export default MarkdownText;
