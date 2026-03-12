import { Button, Tag } from "antd";
import type { AAProposalEvent, AAProposalChange } from "@/type/poke";
import styles from "./ProposalCard.module.css";

interface ProposalCardProps {
  proposal: AAProposalEvent;
  onConfirm: (proposalId: string) => void;
  onContinueEdit: () => void;
}

const ACTION_CONFIG: Record<
  AAProposalChange["action"],
  { label: string; color: string }
> = {
  create: { label: "新增", color: "green" },
  update: { label: "修改", color: "blue" },
  cancel: { label: "取消", color: "red" },
  keep: { label: "保留", color: "default" },
};

const ProposalCard: React.FC<ProposalCardProps> = ({
  proposal,
  onConfirm,
  onContinueEdit,
}) => {
  const visibleChanges = proposal.changes.filter((c) => c.action !== "keep");

  return (
    <div className={styles.proposalCard}>
      {proposal.explanation && (
        <div className={styles.explanation}>{proposal.explanation}</div>
      )}

      <div className={styles.changeList}>
        {visibleChanges.map((change, idx) => {
          const cfg = ACTION_CONFIG[change.action];
          return (
            <div key={idx} className={styles.changeItem}>
              <div className={styles.changeHeader}>
                <Tag color={cfg.color}>{cfg.label}</Tag>
                {change.action === "cancel" && change.reason && (
                  <span className={styles.reason}>{change.reason}</span>
                )}
              </div>
              <div className={styles.changeContent}>
                {change.action === "cancel" && change.currentContent && (
                  <div className={styles.strikethrough}>
                    {change.currentContent}
                  </div>
                )}
                {(change.action === "create" || change.action === "update") &&
                  change.newContent && (
                    <div className={styles.newContent}>{change.newContent}</div>
                  )}
              </div>
              {change.impact && (
                <div className={styles.impact}>影响: {change.impact}</div>
              )}
            </div>
          );
        })}
      </div>

      <div className={styles.actions}>
        <Button type="primary" size="small" onClick={() => onConfirm(proposal.proposalId)}>
          确认变更
        </Button>
        <Button size="small" onClick={onContinueEdit}>
          继续修改
        </Button>
      </div>
    </div>
  );
};

export default ProposalCard;
