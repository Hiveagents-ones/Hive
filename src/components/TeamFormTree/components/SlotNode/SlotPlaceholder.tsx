/**
 * SlotPlaceholder - 空槽位占位组件
 *
 * 显示在空槽位中，提示用户可以拖入智能体。
 */

import React from "react";

export interface SlotPlaceholderProps {
  /** 占位文本 */
  text?: string;
  /** 是否为拖拽目标 */
  isDropTarget?: boolean;
}

/**
 * SlotPlaceholder 组件
 */
export const SlotPlaceholder: React.FC<SlotPlaceholderProps> = ({
  text = "拖入智能体",
  isDropTarget = false,
}) => {
  return (
    <div
      className={`slot-placeholder ${isDropTarget ? "slot-placeholder--drop-target" : ""}`}
    >
      <div className="slot-placeholder__icon">
        <svg
          width="32"
          height="32"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="16" />
          <line x1="8" y1="12" x2="16" y2="12" />
        </svg>
      </div>
      <span className="slot-placeholder__text">{text}</span>
    </div>
  );
};

export default SlotPlaceholder;
