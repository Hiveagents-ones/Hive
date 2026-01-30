/**
 * DraggableCard - 可拖拽卡片组件
 *
 * 在槽位内显示智能体卡片，支持拖拽交换。
 */

import React, { useCallback, useRef, useState } from "react";
import { Card, Avatar, Button, Typography } from "antd";
import { UserOutlined } from "@ant-design/icons";
import type { SlotCardData } from "../../types";
import { ShineBorder } from "@/components/ShineBorder/ShineBorder";
import { SunLoading } from "@/components/SunLoading";
import treeIcon from "../../../../assets/treeIcon.png";

const { Title, Text } = Typography;

export interface DraggableCardProps {
  /** 卡片数据 */
  cardData: SlotCardData;
  /** 槽位 ID */
  slotId: string;
  /** 分组 ID */
  groupId: string;
  /** 是否可拖拽 */
  draggable?: boolean;
  /** 是否锁定 */
  isLocked?: boolean;
  /** 是否正在被拖拽 */
  isDragging?: boolean;
  /** 是否正在执行交换动画 */
  isSwapping?: boolean;
  /** 是否显示 loading（Metaso Agent 专属） */
  isLoading?: boolean;
  /** 是否为主槽位 */
  isPrimarySlot?: boolean;
  /** 拖拽开始回调 */
  onDragStart?: (
    cardData: SlotCardData,
    slotId: string,
    groupId: string,
  ) => void;
  /** 拖拽结束回调 */
  onDragEnd?: () => void;
  /** 了解更多点击回调 */
  onKnowMore?: () => void;
  /** 换一个 Agent 点击回调 */
  onChangeAgent?: () => void;
}

/**
 * DraggableCard 组件
 */
export const DraggableCard: React.FC<DraggableCardProps> = ({
  cardData,
  slotId,
  groupId,
  draggable = true,
  isLocked = false,
  isDragging = false,
  isSwapping = false,
  isLoading = false,
  isPrimarySlot = false,
  onDragStart,
  onDragEnd,
  onKnowMore,
  onChangeAgent,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isLocalDragging, setIsLocalDragging] = useState(false);

  // 拖拽开始处理
  const handleDragStart = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      if (!draggable || isLocked) {
        e.preventDefault();
        return;
      }

      const target = e.currentTarget;
      const innerDiv = target.querySelector(
        ".draggable-card__inner",
      ) as HTMLElement;

      // 如果是秘塔Agent（透明背景），临时添加背景色用于拖拽图像
      if (cardData.isMetaso && innerDiv) {
        innerDiv.style.backgroundColor = "#1a2e2e";
        innerDiv.style.borderRadius = "8px";
      }

      // 设置拖拽数据
      e.dataTransfer.setData(
        "application/json",
        JSON.stringify({
          cardData,
          slotId,
          groupId,
        }),
      );
      e.dataTransfer.effectAllowed = "move";

      // 延迟隐藏原卡片（让浏览器先截取拖拽图像）
      requestAnimationFrame(() => {
        setIsLocalDragging(true);
        // 恢复秘塔Agent的透明背景
        if (cardData.isMetaso && innerDiv) {
          innerDiv.style.backgroundColor = "";
          innerDiv.style.borderRadius = "";
        }
      });

      // 回调
      if (onDragStart) {
        onDragStart(cardData, slotId, groupId);
      }
    },
    [cardData, slotId, groupId, draggable, isLocked, onDragStart],
  );

  // 拖拽结束处理
  const handleDragEnd = useCallback(
    (_e: React.DragEvent<HTMLDivElement>) => {
      setIsLocalDragging(false);
      if (onDragEnd) {
        onDragEnd();
      }
    },
    [onDragEnd],
  );

  const { isMetaso } = cardData;

  // 使用 nodrag 和 nopan 类告诉 ReactFlow 不要处理这个元素的拖拽
  const dragClasses = draggable && !isLocked ? "nodrag nopan" : "";
  // 合并外部传入的 isDragging 和本地的 isLocalDragging 状态
  const isDraggingState = isDragging || isLocalDragging;

  return (
    <div
      ref={cardRef}
      className={`draggable-card ${dragClasses} ${isDraggingState ? "draggable-card--dragging" : ""} ${isSwapping ? "draggable-card--swapping" : ""} ${isLocked ? "draggable-card--locked" : ""}`}
      draggable={draggable && !isLocked}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="draggable-card__inner">
        {isMetaso && (
          <ShineBorder
            borderWidth={3}
            shineColor={["#bee21f", "#76c99b"]}
            style={{ borderRadius: "25px" }}
          />
        )}
        <Card
          style={{
            backgroundColor: isMetaso
              ? "transparent"
              : "var(--color-bg-flow-three)",
            border: "none",
            borderRadius: "8px",
            width: "100%",
          }}
          styles={{
            body: { padding: "12px 16px" },
          }}
        >
          <div
            className="draggable-card__content"
            style={{ textAlign: "left" }}
          >
            {/* 头部：头像 + 标题 */}
            <div
              style={{
                display: "flex",
                justifyContent: isMetaso ? "center" : "flex-start",
              }}
            >
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {cardData.avatar ? (
                  <img
                    src={cardData.avatar}
                    alt={cardData.title}
                    style={{ width: 42, height: 42, borderRadius: "50%" }}
                  />
                ) : (
                  <Avatar
                    style={{ backgroundColor: "#87d068" }}
                    icon={<UserOutlined />}
                  />
                )}
              </div>
              <div>
                <Title
                  level={5}
                  style={{
                    marginLeft: "15px",
                    color: "#C7FFFE",
                    fontSize: "16px",
                    marginBottom: 0,
                  }}
                >
                  {cardData.title}
                </Title>
              </div>
              <div>
                {isMetaso ? (
                  <div style={{ marginLeft: "-90px", color: "#C7FFFE" }}>
                    <br />
                    <img
                      src={treeIcon}
                      alt="Logo"
                      className="tree-icon-image"
                    />
                    <span className="tree-span">
                      {cardData.subtitle || "Powered By META SOTA"}
                    </span>
                    <img
                      src={treeIcon}
                      alt="Logo"
                      className="tree-icon-image"
                    />
                  </div>
                ) : (
                  <Text style={{ color: "#94a3b8", marginLeft: "30px" }}>
                    {cardData.price}
                  </Text>
                )}
              </div>
            </div>

            {/* 分隔线和内容 */}
            <div style={{ display: "flex" }}>
              <span className="gradient-line" />

              {isMetaso && isLoading ? (
                <div>
                  <div style={{ color: "#C7FFFE" }}>
                    为了确保高质量的交付水平，我们将此部分交由专属 Agent「
                    {cardData.title}」完成。
                    <br />
                    制作密塔Agent需要时间，请耐心等候。
                  </div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "center",
                      alignItems: "center",
                      height: "2.5rem",
                      width: "2.5rem",
                      margin: "20px auto 0px",
                    }}
                  >
                    <SunLoading />
                  </div>
                </div>
              ) : (
                <div style={{ flex: 1 }}>
                  {cardData.description ? (
                    <Text style={{ color: "#C7FFFE", marginTop: "10px" }}>
                      <div style={{ marginTop: "10px" }}>
                        {cardData.description}
                      </div>
                    </Text>
                  ) : (
                    <div className="container-str">
                      {(cardData.skills || []).slice(0, 5).map((skill, idx) => (
                        <Button
                          key={idx}
                          className={`btn-str ${
                            isMetaso ? "exclussive-btn-str" : "custom-btn-str"
                          }`}
                        >
                          {skill}
                        </Button>
                      ))}
                    </div>
                  )}

                  {/* 按钮区域 */}
                  <div style={{ display: "flex", justifyContent: "center" }}>
                    <Button className="marquee-btn" onClick={onKnowMore}>
                      {cardData.buttonText || "了解更多"}
                    </Button>
                  </div>

                  {/* 换一个 Agent 链接（仅主槽位显示） */}
                  {isPrimarySlot && (
                    <div className="marquee-link" onClick={onChangeAgent}>
                      想换一个Agent？点这里
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default DraggableCard;
