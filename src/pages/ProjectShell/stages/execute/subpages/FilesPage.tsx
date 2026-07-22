import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getExecutionArtifacts, type ExecutionArtifactListItem } from "@/api/execution";
import { useLifecycleStore } from "../../../store/lifecycleStore";
import { buildDirTree } from "./artifactsTree";
import SubpageChrome from "./SubpageChrome";
import styles from "./FilesPage.module.css";

/** Format a byte count as a human-readable size ("B" / "KB" / "MB"). */
function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Format an ISO timestamp as a short Chinese relative-time string. */
function formatRelative(isoAt: string, now: number = Date.now()): string {
  const diffMin = Math.floor((now - Date.parse(isoAt)) / 60000);
  if (diffMin < 1) return "刚刚";
  if (diffMin < 60) return `${diffMin} 分钟前`;
  return `${Math.floor(diffMin / 60)} 小时前`;
}

function ChangeBadge({ changeType }: { changeType: ExecutionArtifactListItem["change_type"] }) {
  if (changeType === "added") {
    return <span className={`${styles.badge} ${styles.badgeAdded}`}>新增</span>;
  }
  if (changeType === "modified") {
    return <span className={`${styles.badge} ${styles.badgeModified}`}>修改</span>;
  }
  return null;
}

/** ArtifactsPage (routed as FilesPage) - lists delivered artifacts with a first-level directory filter. */
export default function FilesPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { lifecycle } = useLifecycleStore();
  const [artifacts, setArtifacts] = useState<ExecutionArtifactListItem[]>([]);
  const [selectedPrefix, setSelectedPrefix] = useState("");

  useEffect(() => {
    if (!lifecycle && projectId) {
      void useLifecycleStore.load(projectId);
    }
  }, [lifecycle, projectId]);

  const roundId = lifecycle?.round?.id;
  const executing = lifecycle?.stage === "execute";

  useEffect(() => {
    if (!roundId) return;
    void getExecutionArtifacts(roundId).then(setArtifacts);
  }, [roundId]);

  // Artifacts only land at round end — while executing, poll so the list
  // flips from the guidance empty-state to real files without a reload.
  useEffect(() => {
    if (!roundId || !executing) return;
    const timer = setInterval(() => {
      void getExecutionArtifacts(roundId).then(setArtifacts);
    }, 45_000);
    return () => clearInterval(timer);
  }, [roundId, executing]);

  const dirTree = useMemo(() => buildDirTree(artifacts), [artifacts]);

  const filteredArtifacts = useMemo(() => {
    const list = selectedPrefix
      ? artifacts.filter((a) => a.file_path.startsWith(`${selectedPrefix}/`))
      : artifacts;
    return [...list].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  }, [artifacts, selectedPrefix]);

  const dirCount = Math.max(dirTree.length - 1, 0);

  const downloadAll = () => {
    for (const artifact of filteredArtifacts) {
      if (!artifact.download_url) continue;
      window.open(artifact.download_url, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <SubpageChrome
      title="产出文件"
      right={
        <div className={styles.actions}>
          <span className={styles.stats}>
            {artifacts.length} 个文件 · {dirCount} 个目录
          </span>
          {projectId && (
            <Link to={`/project/${projectId}/worktree`} className={styles.worktreeLink}>
              在工作树查看改动
            </Link>
          )}
          <button
            type="button"
            className={styles.downloadAllBtn}
            onClick={downloadAll}
            disabled={filteredArtifacts.every((a) => !a.download_url)}
          >
            下载全部
          </button>
        </div>
      }
    >
      <div className={styles.layout}>
        <div className={styles.sidebar}>
          {dirTree.map((dir) => (
            <div
              key={dir.prefix || "__all__"}
              role="button"
              tabIndex={0}
              className={`${styles.dirItem} ${
                selectedPrefix === dir.prefix ? styles.dirItemActive : ""
              }`}
              onClick={() => setSelectedPrefix(dir.prefix)}
            >
              <span className={styles.dirIcon}>{dir.prefix ? "📁" : "🗂"}</span>
              <span className={styles.dirName}>{dir.name}</span>
              <span className={styles.dirCount}>{dir.count}</span>
            </div>
          ))}
        </div>
        <div className={styles.list}>
          {filteredArtifacts.length === 0 && (
            <div className={styles.empty}>
              {executing ? (
                <>
                  产出文件将在本轮完成后生成
                  {projectId && (
                    <>
                      ,执行中可
                      <Link to={`/project/${projectId}/worktree`}>在工作树查看实时改动</Link>
                    </>
                  )}
                </>
              ) : (
                "暂无文件"
              )}
            </div>
          )}
          {filteredArtifacts.map((artifact) => (
            <div key={artifact.id} className={styles.row} data-testid="artifact-row">
              <span className={styles.fileIcon}>📄</span>
              <span className={styles.fileMeta}>
                <span className={styles.fileName}>{artifact.file_name}</span>
                <span className={styles.filePath}>{artifact.file_path}</span>
              </span>
              <ChangeBadge changeType={artifact.change_type} />
              <span className={styles.size}>{formatSize(artifact.size_bytes)}</span>
              <span className={styles.time}>{formatRelative(artifact.created_at)}</span>
              {artifact.download_url && (
                <button
                  type="button"
                  className={styles.downloadBtn}
                  aria-label="下载"
                  onClick={() =>
                    window.open(artifact.download_url ?? "", "_blank", "noopener,noreferrer")
                  }
                >
                  ⬇
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </SubpageChrome>
  );
}
