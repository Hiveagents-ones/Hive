import lodingIcon from "../../../src/assets/loding-icon.png";
import "./ProgressBar.css";
import type {
  LaunchPhase,
  LaunchSlotStatus,
} from "@/hooks/useLaunchSequence";

// 进度组件 Props 类型
export interface ProgressBarProps {
  /** 当前进度百分比（0-100），来自 SSE 实时数据 */
  progress?: number;
  /** 执行阶段描述 */
  phase?: string;
  /** 当前正在执行的 Agent 名称 */
  currentAgent?: string;
  /** 当前任务描述 */
  currentTask?: string;
  /** 兼容旧接口：初始进度 @deprecated 使用 progress */
  initialProgress?: number;
  /** 兼容旧接口：完成回调 @deprecated 使用父组件控制 */
  projectDisplay?: () => void;
  /** Agent 启动状态列表 */
  teamSlots?: LaunchSlotStatus[];
  /** 启动阶段 */
  launchPhase?: LaunchPhase;
  /** 启动错误信息 */
  launchError?: string | null;
}

// 执行阶段名称中文映射
const phaseDisplayMap: Record<string, string> = {
  initializing: "正在初始化...",
  ecs_starting: "正在启动执行环境...",
  ecs_started: "执行环境已就绪",
  information_gathering: "📚 正在收集相关信息...",
  executing: "正在执行任务...",
  completed: "执行完成",
  failed: "执行失败",
};

// Agent 状态文字映射
const slotStatusText: Record<LaunchSlotStatus["status"], string> = {
  pending: "等待",
  creating: "创建中...",
  ready: "✓",
  error: "失败",
};

export function ProgressBar({
  progress = 0,
  phase,
  currentAgent,
  currentTask,
  initialProgress,
  projectDisplay,
  teamSlots,
  // launchPhase is accepted but not directly rendered (used by parent for sequencing)
  launchPhase: _lp,
  launchError,
}: ProgressBarProps) {
  void _lp;
  const displayProgress = progress > 0 ? progress : initialProgress ?? 0;

  if (projectDisplay && displayProgress >= 100) {
    projectDisplay();
  }

  const hasLaunchSlots = teamSlots && teamSlots.length > 0;

  // 动态生成进度描述
  const getProgressMessage = () => {
    if (phase) {
      return phaseDisplayMap[phase] ?? phase;
    }
    if (displayProgress < 30) {
      return "正在为各 Agent 分派第一轮任务......";
    }
    if (displayProgress < 70) {
      return "正在准备进入协作工作状态......";
    }
    return "AI 团队已准备就绪，即将进入工作界面";
  };

  // 获取当前 Agent 显示文本
  const getAgentMessage = () => {
    if (currentAgent) {
      return `当前 Agent: ${currentAgent}`;
    }
    return "";
  };

  // 获取当前任务显示文本
  const getTaskMessage = () => {
    if (currentTask) {
      return currentTask;
    }
    return "";
  };

  return (
    <div className="progress-container">
      <div className="page-mask"></div>
      {/* 圆形进度条 */}
      <div className="circle-progress">
        <div
          className="circle-progress-fill"
          style={{
            background: `conic-gradient(#fff ${displayProgress}%, rgba(255,255,255,0.2) ${displayProgress}%)`,
          }}
        >
          <span className="progress-text">
            {Math.round(displayProgress)}%
          </span>
        </div>
      </div>

      {/* Agent 状态卡片区域 */}
      {hasLaunchSlots && (
        <div className="launch-agents-grid">
          {teamSlots.map((slot) => (
            <div
              key={slot.cardId}
              className={`launch-agent-card launch-agent-card--${slot.status}`}
            >
              <div className="launch-agent-avatar">
                {slot.avatar ? (
                  <img src={slot.avatar} alt={slot.name} />
                ) : (
                  <span className="launch-agent-avatar-fallback">
                    {slot.name?.charAt(0) || "A"}
                  </span>
                )}
              </div>
              <div className="launch-agent-info">
                <div className="launch-agent-name">{slot.name}</div>
                <div className="launch-agent-role">{slot.role}</div>
              </div>
              <div
                className={`launch-agent-status launch-agent-status--${slot.status}`}
              >
                {slotStatusText[slot.status]}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 错误提示 */}
      {launchError && (
        <div className="launch-error">
          <span>{launchError}</span>
        </div>
      )}

      <div className="progress-content">
        {hasLaunchSlots ? (
          /* 有 launch 数据时，单行描述 */
          <div style={{ opacity: 0.6 }}>{getProgressMessage()}</div>
        ) : (
          /* 无 launch 数据时，保持原有行为 */
          <>
            <div className="progress-phase">{getProgressMessage()}</div>
            {currentAgent && (
              <div className="progress-agent">{getAgentMessage()}</div>
            )}
            {currentTask && (
              <div className="progress-task">{getTaskMessage()}</div>
            )}
            {!phase && !currentAgent && !currentTask && (
              <>
                <div>正在为各 Agent 分派第一轮任务......</div>
                <div>正在准备进入协作工作状态......</div>
                <div>
                  <img src={lodingIcon} alt="" />
                  AI 团队已准备就绪，即将进入工作界面
                  <img src={lodingIcon} alt="" />
                </div>
              </>
            )}
          </>
        )}
      </div>
      {/* 线性进度条 */}
      <div className="linear-progress">
        <div
          className="linear-progress-fill"
          style={{ width: `${displayProgress}%` }}
        />
      </div>
    </div>
  );
}

export default ProgressBar;
