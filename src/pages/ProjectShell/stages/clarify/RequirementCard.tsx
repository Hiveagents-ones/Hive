import { CircleCheck, Circle } from "lucide-react";
import type { Requirement } from "@/features/chat/chatStreamStore.types";
import styles from "./ClarifyStage.module.css";

// 完成态判断沿用 src/pages/HomeV2/modules/requirements/Requirements.tsx 的既有约定
// (line 201/338/366):deliveryStandards.length > 0 视为已细化完成。
function isDone(req: Requirement): boolean {
  return req.deliveryStandards.length > 0;
}

export interface RequirementCardProps {
  items: Requirement[];
  onConfirm: () => void;
}

export function RequirementCard({ items, onConfirm }: RequirementCardProps) {
  const remaining = items.filter((r) => !isDone(r)).length;
  const canConfirm = items.length > 0 && remaining === 0;

  return (
    <div className={styles.reqCol}>
      <div className={styles.reqColTitle}>需求卡片</div>
      <ul className={styles.reqList}>
        {items.map((req) => {
          const done = isDone(req);
          return (
            <li key={req.id} className={styles.reqItem}>
              {done ? (
                <CircleCheck size={16} color="#14c9c9" />
              ) : (
                <Circle size={16} color="#cad3e4" />
              )}
              <span className={done ? styles.reqTextDone : styles.reqTextPending}>
                {req.content || "需求梳理中…"}
              </span>
            </li>
          );
        })}
      </ul>
      <div className={styles.reqColFooter}>
        <div
          className={
            items.length === 0
              ? styles.reqHintEmpty
              : remaining > 0
                ? styles.reqHint
                : styles.reqHintReady
          }
        >
          {items.length === 0
            ? "AA 正在帮你梳理需求…"
            : remaining > 0
              ? `还差 ${remaining} 项即可开工`
              : "可以开工了"}
        </div>
        <button
          type="button"
          className={canConfirm ? styles.confirmBtn : styles.confirmBtnDisabled}
          disabled={!canConfirm}
          onClick={onConfirm}
        >
          确认并开工
        </button>
      </div>
    </div>
  );
}

export default RequirementCard;
