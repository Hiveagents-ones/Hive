import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
// 来源: src/api/project.ts:35 getProjects(filters?: { status?: ... }): Promise<ProjectListItem[]>
import { getProjects } from "@/api/project";
// 来源: src/api/types.ts:182-197 ProjectListItem
import type { ProjectListItem } from "@/api/types";
import styles from "./ProjectsPage.module.css";

interface PhaseTag {
  label: string;
  color: string;
}

/**
 * Map a project's phase/status onto the display tag shown in the list row.
 *
 * 来源: src/api/types.ts:73-77 ProjectPhase ("conversation" | "team_building"
 * | "working" | "delivery"), :86 status ("draft" | "in_progress" |
 * "completed" | "cancelled").
 */
function getPhaseTag(project: ProjectListItem): PhaseTag {
  if (project.status === "completed") {
    return { label: "已交付", color: "#676d8d" };
  }
  switch (project.phase) {
    case "conversation":
      return { label: "确认方向", color: "#d4a020" };
    case "team_building":
    case "working":
      return { label: "团队开工", color: "#14c9c9" };
    case "delivery":
      return { label: "已交付", color: "#676d8d" };
    default:
      return { label: "确认方向", color: "#d4a020" };
  }
}

// ProjectListItem 只有 createdAt,没有独立的 updatedAt 字段
// (来源: src/api/types.ts:182-197);此处以 createdAt 展示"更新时间"。
function formatUpdatedAt(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    getProjects()
      .then((list) => setProjects(list))
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "加载失败");
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (error && !loading) {
    return (
      <div className={styles.error}>
        <div>{error}</div>
        <button type="button" onClick={load} className={styles.retryBtn}>
          重试
        </button>
      </div>
    );
  }

  if (loading || projects === null) {
    return <div className={styles.loading}>加载中…</div>;
  }

  return (
    <div className={styles.root}>
      <div className={styles.header}>
        <h1 className={styles.title}>我的项目</h1>
        <Link to="/" className={styles.newLink}>
          新建项目
        </Link>
      </div>
      {projects.length === 0 ? (
        <div className={styles.empty}>
          <Link to="/" className={styles.emptyLink}>
            还没有项目——说出你的需求，开始第一个 →
          </Link>
        </div>
      ) : (
        <div className={styles.list}>
          {projects.map((project) => {
            const tag = getPhaseTag(project);
            return (
              <Link
                key={project.id}
                to={`/project/${project.id}`}
                className={styles.row}
              >
                <span className={styles.name}>{project.name}</span>
                {project.executionSnapshot?.status === "waiting_user" && (
                  <span className={styles.waitingBadge}>等待确认</span>
                )}
                <span className={styles.tag}>
                  <span
                    className={styles.tagDot}
                    style={{ backgroundColor: tag.color }}
                  />
                  <span style={{ color: tag.color }}>{tag.label}</span>
                </span>
                <span className={styles.updatedAt}>
                  {formatUpdatedAt(project.createdAt)}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
