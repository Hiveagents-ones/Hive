import { useNavigate } from "react-router-dom";
import { Tooltip } from "antd";
import styles from "./RoundContextTabs.module.css";

export type RoundContextTabKey = "meeting" | "office" | "desk";

interface RoundContextTabsProps {
  roundId: string;
  active: RoundContextTabKey;
  /** Optional callback fired before navigation. Useful for unsubscribing
   *  from per-page SSE streams or warning the user about unsaved state. */
  onSwitch?: (next: RoundContextTabKey) => boolean | void;
  className?: string;
}

interface TabDef {
  key: RoundContextTabKey;
  label: string;
  path: (roundId: string) => string;
  disabled?: boolean;
  tooltip?: string;
}

const TABS: TabDef[] = [
  {
    key: "meeting",
    label: "会议室",
    path: (id) => `/round/${id}`,
  },
  {
    key: "office",
    label: "办公室",
    path: (id) => `/workSpace/${id}`,
  },
  {
    key: "desk",
    label: "办公桌",
    path: () => "#",
    disabled: true,
    tooltip: "敬请期待 — 用于查看验收报告等需要决策/留存的内容",
  },
];

/**
 * Header tabs shown on round-context pages (RoundTable / WorkSpace /
 * future Desk) so users can switch between collaboration modes for the
 * same round without losing the roundId in the URL.
 *
 * Not a global header — pages outside the round workflow (home, login,
 * personal center, history list) intentionally do not render this.
 */
const RoundContextTabs = ({
  roundId,
  active,
  onSwitch,
  className,
}: RoundContextTabsProps) => {
  const navigate = useNavigate();

  if (!roundId) return null;

  const handleClick = (tab: TabDef) => {
    if (tab.disabled) return;
    if (tab.key === active) return;
    if (onSwitch && onSwitch(tab.key) === false) return;
    navigate(tab.path(roundId));
  };

  return (
    <div className={`${styles.tabs} ${className ?? ""}`.trim()}>
      {TABS.map((tab) => {
        const isActive = tab.key === active;
        const cls = [
          styles.tab,
          isActive ? styles.tabActive : "",
          tab.disabled ? styles.tabDisabled : "",
        ]
          .filter(Boolean)
          .join(" ");
        const button = (
          <div
            className={cls}
            onClick={() => handleClick(tab)}
            role="tab"
            aria-selected={isActive}
            aria-disabled={tab.disabled || undefined}
          >
            {tab.label}
          </div>
        );
        if (tab.tooltip) {
          return (
            <Tooltip key={tab.key} title={tab.tooltip}>
              {button}
            </Tooltip>
          );
        }
        return <span key={tab.key}>{button}</span>;
      })}
    </div>
  );
};

export default RoundContextTabs;
