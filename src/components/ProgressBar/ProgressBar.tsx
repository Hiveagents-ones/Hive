import { useNavigate } from "react-router-dom";
import { useState, useMemo } from "react";
import lodingIcon from "../../../src/assets/loding-icon.png";
import "./ProgressBar.css";
import type { LaunchPhase, LaunchSlotStatus } from "@/hooks/useLaunchSequence";
import { DoubleRightOutlined, DoubleLeftOutlined } from "@ant-design/icons";
export interface ProgressBarProps {
  progress?: number;
  phase?: string;
  currentAgent?: string;
  currentTask?: string;
  initialProgress?: number;
  projectDisplay?: () => void;
  teamSlots?: LaunchSlotStatus[];
  launchPhase?: LaunchPhase;
  launchError?: string | null;
}

const phaseDisplayMap: Record<string, string> = {
  initializing: "正在初始化...",
  ecs_starting: "正在启动执行环境...",
  ecs_started: "执行环境已就绪",
  information_gathering: "📚 正在收集相关信息...",
  executing: "正在执行任务...",
  completed: "执行完成",
  failed: "执行失败",
};

export function ProgressBar({
  progress = 0,
  phase,
  currentAgent,
  currentTask,
  initialProgress,
  projectDisplay,
  teamSlots = [],
  launchPhase: _lp,
  launchError,
}: ProgressBarProps) {
  const navigate = useNavigate();
  const displayProgress = progress > 0 ? progress : (initialProgress ?? 0);
  const [activeIndex, setActiveIndex] = useState(0);
  const totalAgents = teamSlots.length;

  if (projectDisplay && displayProgress >= 100) {
    projectDisplay();
  }

  // 自动适配 1 / 2 / 3+ 个卡片
  const visibleAgents = useMemo(() => {
    if (totalAgents === 0) return [];

    // 1个卡片 → 只显示1个
    if (totalAgents === 1) {
      return [teamSlots[0]];
    }

    // 2个卡片 → 左右切换显示
    if (totalAgents === 2) {
      const first = activeIndex === 0 ? teamSlots[0] : teamSlots[1];
      const second = activeIndex === 0 ? teamSlots[1] : teamSlots[0];
      return [first, second];
    }

    // 3个及以上 → 显示3个，多余隐藏
    const showItems: LaunchSlotStatus[] = [];
    for (let i = 0; i < 3; i++) {
      const idx = activeIndex + i;
      if (teamSlots[idx]) showItems.push(teamSlots[idx]);
    }

    return showItems;
  }, [activeIndex, teamSlots, totalAgents]);

  const handleNext = () => {
    if (totalAgents === 2) {
      setActiveIndex(activeIndex === 0 ? 1 : 0);
      return;
    }
    if (activeIndex + 3 <= totalAgents - 1) {
      setActiveIndex((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (totalAgents === 2) {
      setActiveIndex(activeIndex === 0 ? 1 : 0);
      return;
    }
    if (activeIndex > 0) {
      setActiveIndex((prev) => prev - 1);
    }
  };

  const getBubbleText = (slot: LaunchSlotStatus, pos: number) => {
    const isActive = pos === 1 || (totalAgents === 2 && pos === 1);
    return (
      <>
        <div className="bubble-subtitle">{slot.status}</div>
        <div className="bubble-title">
          {isActive ? (
            <div style={{ display: "flex", justifyContent: "flex-start" }}>
              <img
                src={lodingIcon}
                alt=""
                style={{ height: "30px", width: "30px" }}
              />{" "}
              {slot.name}{" "}
              <img
                src={lodingIcon}
                alt=""
                style={{ height: "30px", width: "30px" }}
              />
            </div>
          ) : (
            slot.name
          )}
        </div>
      </>
    );
  };

  return (
    <div className="progress-container">
      <div className="page-mask"></div>

      <div className="circle-progress">
        <div
          className="circle-progress-fill"
          style={{
            background: `conic-gradient(#fff ${displayProgress}%, rgba(255,255,255,0.2) ${displayProgress}%)`,
          }}
        >
          <span className="progress-text">{Math.round(displayProgress)}%</span>
        </div>
      </div>

      <div className="guide-section">
        <div className="guide-title">
          您的项目正在被创建，一会儿就好。在此期间，您可前往：
        </div>
        <div className="guide-buttons">
          <button
            className="guide-btn"
            onClick={() => navigate("/overviewHistory")}
          >
            1. 历史页面
            <span className="btn-desc">您可在此页面中找到该项目</span>
          </button>
          <button className="guide-btn" onClick={() => navigate("/")}>
            2. 新的项目
          </button>
          <button className="guide-btn" onClick={() => navigate("/community")}>
            3. 社区页面
          </button>
        </div>
      </div>
      {totalAgents > 0 && (
        <div className="agent-bubble-section">
          {/* 只有 >=2 个才显示箭头 */}
          {totalAgents >= 2 && (
            <button
              className="bubble-arrow bubble-arrow--left"
              onClick={handlePrev}
            >
              <DoubleLeftOutlined style={{ fontSize: "45px" }} />
            </button>
          )}

          {visibleAgents.map((slot, pos) => (
            <div
              key={slot.cardId}
              className={`agent-bubble-wrapper ${pos === 1 || (totalAgents === 2 && pos === 1) ? "agent-bubble-wrapper--active" : ""}`}
            >
              <div
                className={`agent-bubble ${pos === 1 || (totalAgents === 2 && pos === 1) ? "agent-bubble--active" : ""}`}
              >
                {getBubbleText(slot, pos)}
              </div>
              <div className="agent-avatar-wrapper">
                <div
                  className={`agent-avatar ${pos === 1 || (totalAgents === 2 && pos === 1) ? "agent-avatar--active" : "agent-avatar--faded"}`}
                >
                  {slot.avatar ? (
                    <img src={slot.avatar} alt={slot.name} />
                  ) : (
                    <span>{slot.name?.charAt(0) || "A"}</span>
                  )}
                </div>
                <div
                  className={`agent-name ${pos === 1 || (totalAgents === 2 && pos === 1) ? "agent-name--active" : ""}`}
                >
                  {slot.name}
                </div>
              </div>
            </div>
          ))}

          {totalAgents >= 2 && (
            <button
              className="bubble-arrow bubble-arrow--right"
              onClick={handleNext}
            >
              <DoubleRightOutlined style={{ fontSize: "45px" }} />
            </button>
          )}
        </div>
      )}

      {launchError && (
        <div className="launch-error">
          <span>{launchError}</span>
        </div>
      )}
    </div>
  );
}

export default ProgressBar;
