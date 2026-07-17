import { useChatStreamStore } from "@/features/chat/chatStreamStore";
import couplingBtnIcon from "@/assets/coupling_btn_icon.png";
import styles from "./LaunchGate.module.css";

interface LaunchGateProps {
  onConfirm: () => void;
}

interface ChecklistItem {
  key: string;
  label: string;
  ready: boolean;
}

/**
 * LaunchGate - readiness gate for the "确认开始" action.
 *
 * Renders a full-width checklist bar while any of the three readiness
 * signals (requirements / quality tier / team) is unmet, then collapses
 * to the original confirm button once all are satisfied.
 *
 * Mounted only inside CouplingModule, which itself appears after
 * ``coupling.ready`` — so the quality item is satisfied on first paint and
 * the team item is the one that typically transitions pending → ready.
 */
export default function LaunchGate({ onConfirm }: LaunchGateProps) {
  const reqReady = useChatStreamStore((s) => s.requirements.items.length > 0);
  const couplingReady = useChatStreamStore((s) => s.coupling.ready);
  // Team estimate error also counts as satisfied: backend confirmTeam falls
  // back to a single "通用工程师" when team_plan is empty, so a failed
  // estimate must not permanently block launch.
  const teamReady = useChatStreamStore(
    (s) => s.teamEstimate.roles.length > 0 || !!s.teamEstimate.error,
  );

  const items: ChecklistItem[] = [
    { key: "req", label: "需求", ready: reqReady },
    { key: "coupling", label: "质量评级", ready: couplingReady },
    { key: "team", label: "团队", ready: teamReady },
  ];
  const allReady = reqReady && couplingReady && teamReady;

  return (
    <div className={styles.launchGate}>
      <div className={`${styles.bar} ${allReady ? styles.barReady : ""}`}>
        <div className={styles.checklist} aria-hidden={allReady}>
          {items.map((it) => (
            <span
              key={it.key}
              className={`${styles.chip} ${it.ready ? styles.chipReady : styles.chipPending}`}
            >
              {it.ready ? (
                <span className={styles.chipCheck}>✓</span>
              ) : (
                <span className={styles.spinner} />
              )}
              {it.ready ? it.label : `${it.label}组建中…`}
            </span>
          ))}
        </div>
        <button
          type="button"
          className={styles.confirmButton}
          onClick={onConfirm}
          disabled={!allReady}
          aria-hidden={!allReady}
          data-testid="launch-confirm"
        >
          <img src={couplingBtnIcon} alt="" className={styles.confirmButtonIcon} />
          确认开始
        </button>
      </div>
    </div>
  );
}
