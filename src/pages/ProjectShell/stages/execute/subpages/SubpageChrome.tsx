import type { ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import styles from "./SubpageChrome.module.css";

export interface SubpageChromeProps {
  title: string;
  right?: ReactNode;
  children?: ReactNode;
}

/**
 * SubpageChrome - shared header for project subpages (worktree/replay/files).
 * Mirrors ProjectShell's header (logo) and adds a breadcrumb row that
 * navigates back to the parent ProjectShell, plus a right-side slot.
 */
export default function SubpageChrome({ title, right, children }: SubpageChromeProps) {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <span className={styles.logo}>ONES</span>
      </header>
      <div className={styles.breadcrumb}>
        <span
          className={styles.back}
          role="button"
          tabIndex={0}
          onClick={() => navigate(`/project/${projectId}`)}
        >
          ← 团队围观
        </span>
        <span className={styles.sep}>|</span>
        <span className={styles.title}>{title}</span>
        {right && <span className={styles.right}>{right}</span>}
      </div>
      <div className={styles.body}>{children}</div>
    </div>
  );
}
