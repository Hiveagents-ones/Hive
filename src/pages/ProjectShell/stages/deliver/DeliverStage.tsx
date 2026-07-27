import { useEffect, useState } from "react";
import { CircleCheck, CircleX } from "lucide-react";
import {
  extendExecutionPreview,
  getExecutionRound,
  getExecutionPreview,
  type ExecutionRound,
  type PreviewSession,
} from "@/api/execution";
import { DocumentDelivery } from "./DocumentDelivery";
import { ScheduleCard } from "./ScheduleCard";
import styles from "./DeliverStage.module.css";

// 实际后端 acceptance_map 数据结构(来自 AcceptanceValidator)
// 来源: src/pages/Delivery/Delivery.tsx:24-44(同一后端字段的既有解析)
interface AcceptanceCheck {
  name: string;
  phase: string;
  passed: boolean;
  reason: string;
}

interface PerRequirementResult {
  score: number;
  passed: boolean;
  reason: string;
  content?: string;
}

interface RawAcceptanceMap {
  score: number;
  status: string;
  report_s3_key?: string;
  per_requirement: Record<string, PerRequirementResult>;
  checks: AcceptanceCheck[];
  recommendations: string[];
  user_experience: { score: number };
  /** 后端确认熔断标记(round 800-3 起):要求先经用户确认却未确认的需求 id */
  confirmation_blocked?: string[];
}

export interface DeliverStageProps {
  roundId: string;
  projectId: number | string;
  mode: "accept" | "deliver";
  previewUrl: string | null;
  /** Deliverable kind from lifecycle; "document" swaps in the file-list view. */
  artifactType?: string;
  /** When set, renders a "继续迭代" entry that re-opens clarify on this project. */
  onContinue?: (() => void) | null;
}

function isReworking(round: ExecutionRound, acceptance: RawAcceptanceMap | null): boolean {
  if (round.status === "failed") return true;
  return acceptance?.status === "failed";
}

export function DeliverStage({
  roundId,
  projectId,
  mode,
  previewUrl,
  artifactType,
  onContinue,
}: DeliverStageProps) {
  const [round, setRound] = useState<ExecutionRound | null>(null);
  const [preview, setPreview] = useState<PreviewSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checksExpanded, setChecksExpanded] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [extendingPreview, setExtendingPreview] = useState(false);
  const [previewActionError, setPreviewActionError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([getExecutionRound(roundId), getExecutionPreview(roundId)])
      .then(([roundData, previewData]) => {
        if (cancelled) return;
        setRound(roundData);
        setPreview(previewData);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [roundId, reloadToken]);

  if (error && !loading) {
    return (
      <div className={styles.error}>
        <div>{error}</div>
        <button
          type="button"
          onClick={() => setReloadToken((t) => t + 1)}
          className={styles.retryBtn}
        >
          重试
        </button>
      </div>
    );
  }

  if (loading || !round) {
    return <div className={styles.loading}>加载中…</div>;
  }

  const acceptance = round.acceptance_map as unknown as RawAcceptanceMap | null;
  const score = acceptance ? Math.round(acceptance.score * 100) : null;
  const scoreOk = score != null && score >= 90;
  const reworking = isReworking(round, acceptance);
  const previewExpired = preview?.is_expired === true;
  const previewCanExtend = preview?.status === "running";
  const previewStopping = preview?.status === "stopping";
  const previewStopped = preview?.status === "stopped";
  const previewFailed = preview?.status === "error";
  const resolvedPreviewUrl = previewExpired || previewStopping || previewStopped || previewFailed
    ? null
    : previewUrl ?? preview?.preview_url ?? null;
  const perReqEntries =
    acceptance && acceptance.per_requirement && typeof acceptance.per_requirement === "object"
      ? Object.entries(acceptance.per_requirement)
      : [];
  const checksList = Array.isArray(acceptance?.checks) ? acceptance.checks : [];

  const confirmationBlocked = Array.isArray(acceptance?.confirmation_blocked)
    ? acceptance.confirmation_blocked
    : [];
  const isPartial = acceptance?.status === "partial";

  const statusText =
    mode === "deliver"
      ? isPartial
        ? "部分完成 · 存在未达标项"
        : "交付完成"
      : acceptance
        ? "验收完成,等待你确认"
        : "自动验收中";

  const roundNumber = round.round_number;
  const showRoundBadge = typeof roundNumber === "number" && roundNumber > 0;
  const roundBadgeText =
    roundNumber > 1 ? `第 ${roundNumber} 轮 · 增量` : `第 ${roundNumber} 轮`;
  const isDocument = artifactType === "document";

  const handleExtendPreview = async () => {
    setExtendingPreview(true);
    setPreviewActionError(null);
    try {
      await extendExecutionPreview(roundId, 24);
      setReloadToken((token) => token + 1);
    } catch (err: unknown) {
      setPreviewActionError(
        err instanceof Error ? err.message : "延长预览失败，请稍后重试",
      );
    } finally {
      setExtendingPreview(false);
    }
  };

  return (
    <div className={styles.stage}>
      {reworking && (
        <div className={styles.reworkBanner}>
          本轮未达标,团队自动返工中——不合格不交付
        </div>
      )}
      {confirmationBlocked.length > 0 && (
        <div className={styles.confirmationBlockedBanner}>
          ⚠️ 有 {confirmationBlocked.length} 项内容按你的要求需要先经你确认，
          但本轮未完成确认流程——相关内容未通过验收。可点击"继续迭代"
          重新发起，团队将通过确认卡向你确认后再实施。
        </div>
      )}
      <div className={styles.head}>
        <div className={styles.headLeft}>
          <div className={styles.statusText}>{statusText}</div>
          {showRoundBadge && (
            <span className={styles.roundBadge}>{roundBadgeText}</span>
          )}
        </div>
        {score != null && (
          <div className={scoreOk ? styles.scoreGood : styles.scoreBad}>{score}</div>
        )}
      </div>

      {onContinue && (
        <div className={styles.actions}>
          <button type="button" className={styles.continueBtn} onClick={onContinue}>
            继续迭代
          </button>
        </div>
      )}

      {isDocument ? (
        <DocumentDelivery roundId={roundId} />
      ) : (
        <div className={styles.previewSection}>
          {previewCanExtend && (
            <div className={styles.previewToolbar}>
              {preview?.expires_at && !previewExpired && (
                <span className={styles.previewExpiry}>
                  有效期至 {new Date(preview.expires_at).toLocaleString("zh-CN")}
                </span>
              )}
              <button
                type="button"
                className={styles.extendPreviewBtn}
                disabled={extendingPreview}
                onClick={handleExtendPreview}
              >
                {extendingPreview ? "正在延长…" : "延长 24 小时"}
              </button>
            </div>
          )}
          {previewActionError && (
            <div className={styles.previewActionError}>{previewActionError}</div>
          )}
          {resolvedPreviewUrl ? (
            <>
              <a
                href={resolvedPreviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.previewLink}
              >
                访问成品 ↗
              </a>
              <iframe
                src={resolvedPreviewUrl}
                title="成品预览"
                className={styles.previewFrame}
                sandbox="allow-scripts allow-same-origin"
              />
            </>
          ) : previewExpired ? (
            <div className={styles.previewPlaceholder}>成品预览已过期</div>
          ) : previewStopping ? (
            <div className={styles.previewPlaceholder}>成品预览正在停止…</div>
          ) : previewStopped ? (
            <div className={styles.previewPlaceholder}>成品预览已停止</div>
          ) : previewFailed ? (
            <div className={styles.previewPlaceholder}>成品预览暂不可用</div>
          ) : (
            <div className={styles.previewPlaceholder}>成品部署中…</div>
          )}
        </div>
      )}

      {acceptance && (
        <div className={styles.acceptanceSection}>
          {round.acceptance_report_url && (
            <a
              href={round.acceptance_report_url}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.reportLink}
            >
              完整报告 ↗
            </a>
          )}
          <ul className={styles.reqList}>
            {perReqEntries.map(([reqId, r]) => (
              <li key={reqId} className={styles.reqItem}>
                {r.passed ? (
                  <CircleCheck size={16} color="#14c9c9" />
                ) : (
                  <CircleX size={16} color="#e32019" />
                )}
                <span className={styles.reqReason}>{r.reason}</span>
              </li>
            ))}
          </ul>
          {checksList.length > 0 && (
            <div className={styles.checksBlock}>
              <button
                type="button"
                className={styles.checksToggle}
                onClick={() => setChecksExpanded((v) => !v)}
              >
                技术检查项 {checksExpanded ? "▲" : "▼"}
              </button>
              {checksExpanded && (
                <ul className={styles.checksList}>
                  {checksList.map((check, idx) => (
                    <li key={idx} className={styles.checkItem}>
                      {check.passed ? (
                        <CircleCheck size={14} color="#14c9c9" />
                      ) : (
                        <CircleX size={14} color="#e32019" />
                      )}
                      <span>{check.name}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {mode === "deliver" && round.delivery_manifest && (
        <ul className={styles.deliverableList}>
          {(round.delivery_manifest.deliverables ?? []).map((d) => (
            <li key={d.id} className={styles.deliverableItem}>
              <span className={styles.deliverableName}>{d.title}</span>
              <span className={styles.deliverableType}>
                {(d.items ?? []).map((item) => item.type).join(", ")}
              </span>
            </li>
          ))}
        </ul>
      )}

      {mode === "deliver" && <ScheduleCard projectId={projectId} />}
    </div>
  );
}

export default DeliverStage;
