import { useEffect, useMemo, useState } from "react";
import {
  getExecutionArtifacts,
  getArtifactContent,
  type ExecutionArtifactListItem,
} from "@/api/execution";
import { MarkdownText } from "@/components/MarkdownText/MarkdownText";
import styles from "./DocumentDelivery.module.css";

interface DocumentDeliveryProps {
  roundId: string;
}

/**
 * Hide framework-internal artifacts from the document delivery list.
 *
 * The container writes bookkeeping files alongside real deliverables
 * (``.hivecore/`` ledger, ``ux-verify-*`` acceptance probes, ``*.log``
 * traces); these are noise for the end user.
 */
function isInternalFile(file: ExecutionArtifactListItem): boolean {
  const path = file.file_path ?? "";
  const name = file.file_name ?? "";
  return (
    path.startsWith(".hivecore/") ||
    path.includes("/.hivecore/") ||
    name.startsWith("ux-verify-") ||
    name.endsWith(".log")
  );
}

function formatSize(bytes: number): string {
  if (!bytes || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Pick the primary markdown document for inline preview.
 *
 * Heuristic: prefer a file whose name reads like a top-level document
 * (README / report / 方案 / 报告); otherwise fall back to the largest
 * ``.md`` file. Returns null when no markdown file exists.
 */
function pickMainDoc(
  files: ExecutionArtifactListItem[],
): ExecutionArtifactListItem | null {
  const mdFiles = files.filter((f) =>
    (f.file_name ?? "").toLowerCase().endsWith(".md"),
  );
  if (mdFiles.length === 0) return null;
  const preferred = mdFiles.find((f) => {
    const lower = (f.file_name ?? "").toLowerCase();
    const raw = f.file_name ?? "";
    return (
      lower.includes("readme") ||
      lower.includes("report") ||
      raw.includes("方案") ||
      raw.includes("报告")
    );
  });
  if (preferred) return preferred;
  return mdFiles.reduce((a, b) => (b.size_bytes > a.size_bytes ? b : a));
}

/**
 * Trigger a browser download for a DB-stored artifact (no presigned URL).
 *
 * Fetches the artifact body via the detail endpoint and hands it to the
 * browser as a Blob; files with a ``download_url`` use a plain anchor and
 * never reach here.
 */
async function downloadViaContent(file: ExecutionArtifactListItem): Promise<void> {
  const detail = await getArtifactContent(file.id);
  const blob = new Blob([detail.content], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.file_name || "download.txt";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

/**
 * Document-delivery view: replaces the preview iframe for ``document``
 * artifact-type rounds. Renders a file list with per-file download plus an
 * inline markdown preview of the primary document.
 */
export function DocumentDelivery({ roundId }: DocumentDeliveryProps) {
  const [files, setFiles] = useState<ExecutionArtifactListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mainContent, setMainContent] = useState<string | null>(null);
  const [loadedRoundId, setLoadedRoundId] = useState(roundId);

  // Render-phase reset (React's documented alternative to a reset effect):
  // clear transient state synchronously when the round changes, before the
  // load effect below refetches.
  if (roundId !== loadedRoundId) {
    setLoadedRoundId(roundId);
    setFiles([]);
    setLoading(true);
    setError(null);
    setMainContent(null);
  }

  useEffect(() => {
    let cancelled = false;
    getExecutionArtifacts(roundId)
      .then((all) => {
        if (cancelled) return;
        const visible = all.filter((f) => !isInternalFile(f));
        setFiles(visible);
        setLoading(false);
        const main = pickMainDoc(visible);
        if (main) {
          getArtifactContent(main.id)
            .then((detail) => {
              if (!cancelled) setMainContent(detail.content);
            })
            .catch(() => {
              // Preview is best-effort; the file list still stands.
              if (!cancelled) setMainContent(null);
            });
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [roundId]);

  const mainDoc = useMemo(() => pickMainDoc(files), [files]);

  if (loading) {
    return <div className={styles.loading}>文档加载中…</div>;
  }
  if (error) {
    return <div className={styles.empty}>文档列表加载失败:{error}</div>;
  }
  if (files.length === 0) {
    return <div className={styles.empty}>本轮暂无可下载的文档</div>;
  }

  return (
    <div className={styles.wrap}>
      {mainDoc && mainContent != null && (
        <div className={styles.docPreview}>
          <div className={styles.docTitle}>{mainDoc.file_name}</div>
          <MarkdownText text={mainContent} />
        </div>
      )}
      <ul className={styles.fileList}>
        {files.map((file) => (
          <li key={file.id} className={styles.fileItem}>
            <span className={styles.fileName} title={file.file_path}>
              {file.file_name}
            </span>
            <span className={styles.fileMeta}>
              <span className={styles.fileSize}>{formatSize(file.size_bytes)}</span>
              {file.download_url ? (
                <a
                  href={file.download_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.downloadLink}
                >
                  下载 ↓
                </a>
              ) : (
                <button
                  type="button"
                  className={styles.downloadLink}
                  onClick={() => void downloadViaContent(file)}
                >
                  下载 ↓
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default DocumentDelivery;
