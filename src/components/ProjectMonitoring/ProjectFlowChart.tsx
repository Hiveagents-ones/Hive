import React, { useEffect, useRef, useState, useCallback } from "react";
import { Graph } from "@antv/x6";
import { FullscreenExitOutlined, FullscreenOutlined } from "@ant-design/icons";
import "./ProjectFlowChart.css";
import { Steps } from "antd";
// 定义每一轮阶段二的数据结构
type RoundStage2Data = {
  nodes: any[];
  edges: any[];
  label: string; // 阶段二的标题
};
// 步骤条组件
const StepBar: React.FC<{
  steps: Array<{
    key: string;
    title: string;
    description: string;
    status: "completed" | "inProgress" | "waiting";
  }>;
  currentStep: number;
  onStepClick?: (stepKey: string) => void;
  isFullscreen: boolean;
}> = ({ steps,  isFullscreen }) => {
  return (
    <div className={isFullscreen ? "step-bar-container" : "step-bar-containerB"}>
      {/* <div > */}
      <div className="step-bar-content" style={{background: "var(--v-work-demand-bg-color)",}}>
        {/* 左侧：流程步骤 */}
        <div style={{marginTop:'20px'}}>
          <Steps
            current={1}
            items={steps.map((step) => ({
              title: step.title,
              description: step.description,
            }))}
          />
        </div>

        {/* 右侧：状态说明 */}
        <div className="step-bar-right">
          <div className="status-legend">
            <div className="legend-item">
              <span
                className="legend-dot error"
                style={{ backgroundColor: "#7B2222" }}
              ></span>
              <span style={{ color: "#C31D1D99" }}>报错</span>
            </div>
            <div className="legend-item">
              <span
                className="legend-dot working"
                style={{ backgroundColor: "#4D6F8A" }}
              ></span>
              <span style={{ color: "#4D6F8A99" }}>工作中</span>
            </div>
            <div className="legend-item">
              <span
                className="legend-dot completed"
                style={{ backgroundColor: "#487A2F" }}
              ></span>
              <span style={{ color: "#487A2F99" }}>已完成</span>
            </div>
            <div className="legend-item">
              <span
                className="legend-dot waiting"
                style={{ backgroundColor: "#9E762F" }}
              ></span>
              <span style={{ color: "#9E762F99" }}>等待中</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const ProjectFlowChart: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<Graph | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [, setShowScrollbar] = useState(false);
  const [containerHeight, setContainerHeight] = useState(800);
  const [originalWidth, setOriginalWidth] = useState(0);
  const [, setIsExitingFullscreen] = useState(false);
  const [currentRound, setCurrentRound] = useState(1); // 当前轮次
  const [totalRounds] = useState(3); // 总轮数
  const [, setCurrentStep] = useState(1); // 当前步骤（0: 阶段一, 1: 阶段二, 2: 阶段三）

  // --- 固定部分：阶段一、阶段三、交付等 ---
  const fixedNodes = [
    {
      id: "stage1",
      shape: "rect",
      x: 170,
      y: -70,
      width: 618,
      height: 374,
      attrs: {
        body: {
          fill: "rgba(102, 255, 102, 0.1)",
          stroke: "#BAE1B2",
          strokeWidth: 1,
          rx: 8,
          ry: 8,
        },

        label: {
          text: "阶段一 已完成",
          fill: "#4D8A7E99",
          fontSize: 16,
          fontWeight: 500,
          x: -280,
          y: -150,
          textAnchor: "left",
        },
      },
      data: { isGroup: true },
      zIndex: -1,
    },
    {
      id: "n1",
      shape: "rect",
      x: 350,
      y: -40,
      width: 287,
      height: 83,
      attrs: {
        body: {
          fill: {
            type: "linearGradient",
            x1: 0,
            y1: 0,
            x2: 1,
            y2: 0, // 从左到右
            stops: [
              { offset: "0%", color: "#BAE1B2", opacity: 1 }, // 起始色
              { offset: "100%", color: "#D6DB98", opacity: 1 }, // 结束色
            ],
          },
          stroke: "#006667",
          strokeWidth: 1,
          rx: 6,
          ry: 6,
        },
        label: {
          text: "✅ 创建项目空间",
          fill: "#4D8A7E99",
          fontSize: 16,
          textAnchor: "middle",
          verticalAnchor: "middle",
        },
      },
    },
    {
      id: "n2",
      shape: "rect",
      x: 350,
      y: 80,
      width: 287,
      height: 83,
      attrs: {
        body: {
          fill: {
            type: "linearGradient",
            x1: 0,
            y1: 0,
            x2: 1,
            y2: 0, // 从左到右
            stops: [
              { offset: "0%", color: "#BAE1B2", opacity: 1 }, // 起始色
              { offset: "100%", color: "#D6DB98", opacity: 1 }, // 结束色
            ],
          },
          stroke: "#006667",
          strokeWidth: 1,
          rx: 6,
          ry: 6,
        },
        label: {
          text: "✅ 初始化跨Agent共享记忆",
          fill: "#4D8A7E99",
          fontSize: 16,
          textAnchor: "middle",
          verticalAnchor: "middle",
        },
      },
    },
    {
      id: "n3",
      shape: "rect",
      x: 350,
      y: 200,
      width: 287,
      height: 83,
      attrs: {
        body: {
          fill: {
            type: "linearGradient",
            x1: 0,
            y1: 0,
            x2: 1,
            y2: 0, // 从左到右
            stops: [
              { offset: "0%", color: "#BAE1B2", opacity: 1 }, // 起始色
              { offset: "100%", color: "#D6DB98", opacity: 1 }, // 结束色
            ],
          },
          stroke: "#006667",
          strokeWidth: 1,
          rx: 6,
          ry: 6,
        },
        label: {
          text: "✅ 为每个Agent分配任务",
          fill: "#4D8A7E99",
          fontSize: 16,
          textAnchor: "middle",
          verticalAnchor: "middle",
        },
      },
    },

    {
      id: "stage3",
      shape: "rect",
      x: 200,
      y: 1110,
      width: 563,
      height: 110,
      attrs: {
        body: {
          fill: "rgba(250, 173, 20, 0.05)",
          stroke: "#E1CFB2",
          strokeWidth: 1,
          rx: 8,
          ry: 8,
        },
        label: {
          text: "阶段三 等待",
          fill: "#AB801B99",
          fontSize: 16,
          x: -230,
          y: -30,
        },
      },
      data: { isGroup: true },
      zIndex: -1,
    },
    {
      id: "n13",
      shape: "rect",
      x: 350,
      y: 1120,
      width: 287,
      height: 83,
      attrs: {
        body: {
          fill: {
            type: "linearGradient", // 渐变类型：线性
            x1: 0,
            y1: 0,
            x2: 1,
            y2: 0, // 渐变方向：从左到右（0,0 → 1,0）
            stops: [
              { offset: "0%", color: "#F5E6C8", opacity: 1 }, // 截图 0% 色标
              { offset: "57%", color: "#CE9D6D", opacity: 1 }, // 截图 57% 色标
              { offset: "86%", color: "#E7B8B2", opacity: 1 }, // 截图 86% 色标
              { offset: "100%", color: "#E7B8B2", opacity: 1 }, // 截图 100% 色标（与86%一致）
            ],
          },
          stroke: "#92400E",
          strokeWidth: 1,
          rx: 6,
          ry: 6,
        },
        label: {
          text: "📦 交付",
          fill: "#9E762F",
          fontSize: 16,
          textAnchor: "middle",
          verticalAnchor: "middle",
        },
      },
    },
  ];

  const fixedEdges = [
    {
      source: "n1",
      target: "n2",
      attrs: {
        line: {
          stroke: "#4D8A7E99",
          strokeWidth: 2,
          targetMarker: { name: "classic", size: 6 },
        },
      },
      connector: { name: "rounded" },
    },
    {
      source: "n2",
      target: "n3",
      attrs: {
        line: {
          stroke: "#4D8A7E99",
          strokeWidth: 2,
          targetMarker: { name: "classic", size: 6 },
        },
      },
      connector: { name: "rounded" },
    },
  ];

  // --- 可切换部分：阶段二的多轮内容 ---
  // 第一轮阶段二数据
  const round1Stage2Data: RoundStage2Data = {
    label: "阶段二 第一轮验收",
    nodes: [
      {
        id: "stage2",
        shape: "rect",
        x: 50,
        y: 340,
        width: 845,
        height: 744,
        attrs: {
          body: {
            fill: "rgba(24, 144, 255, 0.05)",
            stroke: "#1890ff",
            strokeWidth: 1,
            rx: 8,
            ry: 8,
          },
          label: {
            text: "阶段二 第一轮验收",
            fill: "#1B7BAB99",
            fontSize: 16,
            x: -330,
            y: -330,
          },
        },
        data: { isGroup: true },
        zIndex: -1,
      },

      {
        id: "n4",
        shape: "rect",
        x: 383,
        y: 350,
        width: 224,
        height: 50,
        attrs: {
          body: {
            fill: "#EFF7E7",
            stroke: "#116700",
            strokeWidth: 1,
            rx: 25,
            ry: 25,
          },
          label: {
            text: "第一轮开始",
            fill: "#4D8A7E99",
            fontSize: 16,
            textAnchor: "middle",
            verticalAnchor: "middle",
          },
        },
      },
      {
        id: "n5",
        shape: "rect",
        x: 350,
        y: 420,
        width: 287,
        height: 83,
        attrs: {
          body: {
            fill: {
              type: "linearGradient",
              x1: 0,
              y1: 0,
              x2: 1,
              y2: 0, // 从左到右
              stops: [
                { offset: "0%", color: "#BAE1B2", opacity: 1 }, // 起始色
                { offset: "100%", color: "#D6DB98", opacity: 1 }, // 结束色
              ],
            },
            stroke: "#52c41a",
            strokeWidth: 1,
            rx: 6,
            ry: 6,
          },
          label: {
            text: "✅ 任务1：竞品分析",
            fill: "#4D8A7E99",
            fontSize: 16,
            textAnchor: "middle",
            verticalAnchor: "middle",
          },
        },
      },
      {
        id: "n6",
        shape: "rect",
        x: 350,
        y: 540,
        width: 287,
        height: 83,
        attrs: {
          body: {
            fill: {
              type: "linearGradient",
              x1: 0,
              y1: 0,
              x2: 1,
              y2: 0, // 从左到右
              stops: [
                { offset: "0%", color: "#BAE1B2", opacity: 1 }, // 起始色
                { offset: "100%", color: "#D6DB98", opacity: 1 }, // 结束色
              ],
            },
            stroke: "#52c41a",
            strokeWidth: 1,
            rx: 6,
            ry: 6,
          },
          label: {
            text: "✅ 任务2：用户画像",
            fill: "#4D8A7E99",
            fontSize: 16,
            textAnchor: "middle",
            verticalAnchor: "middle",
          },
        },
      },
      {
        id: "n7",
        shape: "rect",
        x: 350,
        y: 650,
        width: 287,
        height: 83,
        attrs: {
          body: {
            fill: {
              type: "linearGradient", // 渐变类型：线性
              x1: 0,
              y1: 0,
              x2: 1,
              y2: 0, // 渐变方向：从左到右（0,0 → 1,0）
              stops: [
                { offset: "0%", color: "#9FB6D9", opacity: 1 }, // 截图 0% 色标
                { offset: "48%", color: "#7FBCD4", opacity: 1 }, // 截图 48% 色标
                { offset: "100%", color: "#C2ECFF", opacity: 1 }, // 截图 100% 色标
              ],
            },
            stroke: "#0284C7",
            strokeWidth: 1,
            rx: 6,
            ry: 6,
          },
          // 主标题文本（第一行）
          text1: {
            text: "</> 任务3：功能架构",
            fill: "#4D6F8A99",
            fontSize: 16,
            x: 5, // 节点宽度180，90是水平中心
            y: -10, // 垂直位置偏上
            textAnchor: "middle",
            dominantBaseline: "middle",
          },
          // 子标题文本（第二行）
          text2: {
            text: "● （当前正在进行的步骤）",
            fill: "#4D6F8A99",
            fontSize: 10,
            x: 5, // 和主标题同水平中心
            y: 12, // 垂直位置偏下，和主标题拉开距离
            textAnchor: "middle",
            dominantBaseline: "middle",
          },
        },
        // 关键：显式声明要渲染的文本元素
        markup: [
          {
            tagName: "rect",
            selector: "body",
          },
          {
            tagName: "text",
            selector: "text1", // 对应attrs里的text1
          },
          {
            tagName: "text",
            selector: "text2", // 对应attrs里的text2
          },
        ],
      },
      {
        id: "n8",
        shape: "rect",
        x: 120,
        y: 830,
        width: 287,
        height: 83,
        attrs: {
          body: {
            fill: {
              type: "linearGradient", // 渐变类型：线性
              x1: 0,
              y1: 0,
              x2: 1,
              y2: 0, // 渐变方向：从左到右（0,0 → 1,0）
              stops: [
                { offset: "0%", color: "#9FB6D9", opacity: 1 }, // 截图 0% 色标
                { offset: "48%", color: "#7FBCD4", opacity: 1 }, // 截图 48% 色标
                { offset: "100%", color: "#C2ECFF", opacity: 1 }, // 截图 100% 色标
              ],
            },
            stroke: "#0284C7",
            strokeWidth: 1,
            rx: 6,
            ry: 6,
          },
          label: {
            text: "</> 任务4：技术选型",
            fill: "#4D6F8A99",
            fontSize: 16,
            textAnchor: "middle",
            verticalAnchor: "middle",
          },
        },
      },
      {
        id: "n9",
        shape: "rect",
        x: 550,
        y: 830,
        width: 287,
        height: 83,
        attrs: {
          body: {
            fill: {
              type: "linearGradient", // 渐变类型：线性
              x1: 0,
              y1: 0,
              x2: 1,
              y2: 0, // 渐变方向：从左到右（0,0 → 1,0）
              stops: [
                { offset: "0%", color: "#E84A5F", opacity: 1 }, // 截图 0% 色标
                { offset: "70%", color: "#FF7A5C", opacity: 1 }, // 截图 70% 色标
                { offset: "100%", color: "#FFC1B6", opacity: 1 }, // 截图 100% 色标
              ],
            },
            stroke: "#9F1239",
            strokeWidth: 1,
            rx: 6,
            ry: 6,
          },
          label: {
            text: "⚠️ 任务5：原型交互",
            fill: "#69343499",
            fontSize: 16,
            textAnchor: "middle",
            verticalAnchor: "middle",
          },
          subLabel: {
            text: "审核退回",
            fill: "#666",
            fontSize: 10,
            x: 90,
            y: 45,
            textAnchor: "middle",
          },
        },
      },
      {
        id: "n10",
        shape: "rect",
        x: 350,
        y: 990,
        width: 287,
        height: 83,
        attrs: {
          body: {
            fill: {
              type: "linearGradient",
              x1: 0,
              y1: 0,
              x2: 1,
              y2: 0, // 从左到右
              stops: [
                { offset: "0%", color: "#BAE1B2", opacity: 1 }, // 起始色
                { offset: "100%", color: "#D6DB98", opacity: 1 }, // 结束色
              ],
            },
            stroke: "#52c41a",
            strokeWidth: 1,
            rx: 6,
            ry: 6,
          },
          label: {
            text: "✅ 第一轮 验收",
            fill: "#4D8A7E99",
            fontSize: 16,
            textAnchor: "middle",
            verticalAnchor: "middle",
          },
        },
      },
    ],
    edges: [
      {
        source: "n3",
        target: "n4",
        attrs: {
          line: {
            stroke: "#4D8A7E99",
            strokeWidth: 2,
            targetMarker: { name: "classic", size: 6 },
          },
        },
        connector: { name: "rounded" },
      },
      {
        source: "n4",
        target: "n5",
        attrs: {
          line: {
            stroke: "#4D8A7E99",
            strokeWidth: 2,
            targetMarker: { name: "classic", size: 6 },
          },
        },
        connector: { name: "rounded" },
      },
      {
        source: "n5",
        target: "n6",
        attrs: {
          line: {
            stroke: "#4D8A7E99",
            strokeWidth: 2,
            targetMarker: { name: "classic", size: 6 },
          },
        },
        connector: { name: "rounded" },
      },
      {
        source: "n6",
        target: "n7",
        attrs: {
          line: {
            stroke: "#4D8A7E99",
            strokeWidth: 2,
            targetMarker: { name: "classic", size: 6 },
          },
        },
        connector: { name: "rounded" },
      },
      {
        source: "n7",
        target: "n8",
        attrs: {
          line: {
            stroke: "#4D8A7E99",
            strokeWidth: 2,
            targetMarker: { name: "classic", size: 6 },
          },
        },
        connector: { name: "rounded" },
      },
      {
        source: "n7",
        target: "n9",
        attrs: {
          line: {
            stroke: "#4D8A7E99",
            strokeWidth: 2,
            targetMarker: { name: "classic", size: 6 },
          },
        },
        connector: { name: "rounded" },
      },
      {
        source: "n8",
        target: "n10",
        attrs: {
          line: {
            stroke: "#4D8A7E99",
            strokeWidth: 2,
            targetMarker: { name: "classic", size: 6 },
          },
        },
        connector: { name: "rounded" },
      },
      {
        source: "n9",
        target: "n10",
        attrs: {
          line: {
            stroke: "#4D8A7E99",
            strokeWidth: 2,
            targetMarker: { name: "classic", size: 6 },
          },
        },
        connector: { name: "rounded" },
      },
      {
        source: "n10",
        target: "n13",
        attrs: {
          line: {
            stroke: "#4D8A7E99",
            strokeWidth: 2,
            targetMarker: { name: "classic", size: 6 },
          },
        },
        connector: { name: "rounded" },
      },
    ],
  };

  // 第二轮阶段二数据
  const round2Stage2Data: RoundStage2Data = {
    label: "阶段二 第二轮验收已完成",
    nodes: [
      {
        id: "stage2",
        shape: "rect",
        x: 50,
        y: 350,
        width: 845,
        height: 500,
        attrs: {
          body: {
            fill: "rgba(24, 144, 255, 0.05)",
            stroke: "#1890ff",
            strokeWidth: 1,
            rx: 8,
            ry: 8,
          },
          label: {
            text: "阶段二 第二轮验收已完成",
            fill: "#1890ff",
            fontSize: 16,
            x: -300,
            y: -220,
          },
        },
        data: { isGroup: true },
        zIndex: -1,
      },
      {
        id: "round2_start",
        shape: "rect",
        x: 382,
        y: 360,
        width: 224,
        height: 50,
        attrs: {
          body: {
            fill: "#EFF7E7",
            stroke: "#116700",
            strokeWidth: 1,
            rx: 25,
            ry: 25,
          },
          label: {
            text: "第二轮修复",
            fill: "#4D8A7E99",
            fontSize: 16,
            textAnchor: "middle",
            verticalAnchor: "middle",
          },
        },
      },
      {
        id: "round2_task",
        shape: "rect",
        x: 350,
        y: 550,
        width: 287,
        height: 83,
        attrs: {
          body: {
            fill: {
              type: "linearGradient", // 渐变类型：线性
              x1: 0,
              y1: 0,
              x2: 1,
              y2: 0, // 渐变方向：从左到右（0,0 → 1,0）
              stops: [
                { offset: "0%", color: "#9FB6D9", opacity: 1 }, // 截图 0% 色标
                { offset: "48%", color: "#7FBCD4", opacity: 1 }, // 截图 48% 色标
                { offset: "100%", color: "#C2ECFF", opacity: 1 }, // 截图 100% 色标
              ],
            },
            stroke: "#1890ff",
            strokeWidth: 1,
            rx: 6,
            ry: 6,
          },
          label: {
            text: "补充4种异常场景交互方案",
            fill: "#4D6F8A99",
            fontSize: 16,
            textAnchor: "middle",
            verticalAnchor: "middle",
          },
        },
      },
      {
        id: "round2_check",
        shape: "rect",
        x: 350,
        y: 750,
        width: 287,
        height: 83,
        attrs: {
          body: {
            fill: {
              type: "linearGradient",
              x1: 0,
              y1: 0,
              x2: 1,
              y2: 0, // 从左到右
              stops: [
                { offset: "0%", color: "#BAE1B2", opacity: 1 }, // 起始色
                { offset: "100%", color: "#D6DB98", opacity: 1 }, // 结束色
              ],
            },
            stroke: "#52c41a",
            strokeWidth: 1,
            rx: 6,
            ry: 6,
          },
          label: {
            text: "✅ 第二轮验收",
            fill: "#4D8A7E99",
            fontSize: 16,
            textAnchor: "middle",
            verticalAnchor: "middle",
          },
        },
      },
    ],
    edges: [
      {
        source: "n3",
        target: "round2_start",
        attrs: {
          line: {
            stroke: "#4D8A7E99",
            strokeWidth: 2,
            targetMarker: { name: "classic", size: 6 },
          },
        },
        connector: { name: "rounded" },
      },
      {
        source: "round2_start",
        target: "round2_task",
        attrs: {
          line: {
            stroke: "#4D8A7E99",
            strokeWidth: 2,
            targetMarker: { name: "classic", size: 6 },
          },
        },
        connector: { name: "rounded" },
      },
      {
        source: "round2_task",
        target: "round2_check",
        attrs: {
          line: {
            stroke: "#4D8A7E99",
            strokeWidth: 2,
            targetMarker: { name: "classic", size: 6 },
          },
        },
        connector: { name: "rounded" },
      },
      {
        source: "round2_check",
        target: "n13",
        attrs: {
          line: {
            stroke: "#4D8A7E99",
            strokeWidth: 2,
            targetMarker: { name: "classic", size: 6 },
          },
        },
        connector: { name: "rounded" },
      },
    ],
  };

  // 第三轮阶段二数据
  const round3Stage2Data: RoundStage2Data = {
    label: "阶段二 第三轮验收已完成",
    nodes: [
      {
        id: "stage2",
        shape: "rect",
        x: 50,
        y: 350,
        width: 845,
        height: 500,
        attrs: {
          body: {
            fill: "rgba(24, 144, 255, 0.05)",
            stroke: "#1890ff",
            strokeWidth: 1,
            rx: 8,
            ry: 8,
          },
          label: {
            text: "阶段二 第三轮验收已完成",
            fill: "#1890ff",
            fontSize: 16,
            x: -300,
            y: -210,
          },
        },
        data: { isGroup: true },
        zIndex: -1,
      },
      {
        id: "round3_start",
        shape: "rect",
        x: 382,
        y: 360,
        width: 224,
        height: 50,
        attrs: {
          body: {
            fill: "#EFF7E7",
            stroke: "#116700",
            strokeWidth: 1,
            rx: 25,
            ry: 25,
          },
          label: {
            text: "第三轮优化",
            fill: "#4D8A7E99",
            fontSize: 16,
            textAnchor: "middle",
            verticalAnchor: "middle",
          },
        },
      },
      {
        id: "round3_task",
        shape: "rect",
        x: 350,
        y: 550,
        width: 287,
        height: 83,
        attrs: {
          body: {
            fill: {
              type: "linearGradient", // 渐变类型：线性
              x1: 0,
              y1: 0,
              x2: 1,
              y2: 0, // 渐变方向：从左到右（0,0 → 1,0）
              stops: [
                { offset: "0%", color: "#9FB6D9", opacity: 1 }, // 截图 0% 色标
                { offset: "48%", color: "#7FBCD4", opacity: 1 }, // 截图 48% 色标
                { offset: "100%", color: "#C2ECFF", opacity: 1 }, // 截图 100% 色标
              ],
            },
            stroke: "#1890ff",
            strokeWidth: 1,
            rx: 6,
            ry: 6,
          },
          label: {
            text: "性能优化及兼容性测试",
            fill: "#4D6F8A99",
            fontSize: 16,
            textAnchor: "middle",
            verticalAnchor: "middle",
          },
        },
      },
      {
        id: "round3_check",
        shape: "rect",
        x: 350,
        y: 750,
        width: 287,
        height: 83,
        attrs: {
          body: {
            fill: {
              type: "linearGradient",
              x1: 0,
              y1: 0,
              x2: 1,
              y2: 0, // 从左到右
              stops: [
                { offset: "0%", color: "#BAE1B2", opacity: 1 }, // 起始色
                { offset: "100%", color: "#D6DB98", opacity: 1 }, // 结束色
              ],
            },
            stroke: "#52c41a",
            strokeWidth: 1,
            rx: 6,
            ry: 6,
          },
          label: {
            text: "✅ 第三轮验收",
            fill: "#4D8A7E99",
            fontSize: 16,
            textAnchor: "middle",
            verticalAnchor: "middle",
          },
        },
      },
    ],
    edges: [
      {
        source: "n3",
        target: "round3_start",
        attrs: {
          line: {
            stroke: "#4D8A7E99",
            strokeWidth: 2,
            targetMarker: { name: "classic", size: 6 },
          },
        },
        connector: { name: "rounded" },
      },
      {
        source: "round3_start",
        target: "round3_task",
        attrs: {
          line: {
            stroke: "#4D8A7E99",
            strokeWidth: 2,
            targetMarker: { name: "classic", size: 6 },
          },
        },
        connector: { name: "rounded" },
      },
      {
        source: "round3_task",
        target: "round3_check",
        attrs: {
          line: {
            stroke: "#4D8A7E99",
            strokeWidth: 2,
            targetMarker: { name: "classic", size: 6 },
          },
        },
        connector: { name: "rounded" },
      },
      {
        source: "round3_check",
        target: "n13",
        attrs: {
          line: {
            stroke: "#4D8A7E99",
            strokeWidth: 2,
            targetMarker: { name: "classic", size: 6 },
          },
        },
        connector: { name: "rounded" },
      },
    ],
  };

  // 所有轮次的阶段二数据
  const allRoundsStage2Data: Record<number, RoundStage2Data> = {
    1: round1Stage2Data,
    2: round2Stage2Data,
    3: round3Stage2Data,
  };

  // 步骤数据
  const steps = [
    {
      key: "1",
      title: "完成",
      description: "阶段1 - 项目初始化",
      status: "completed" as const,
    },
    {
      key: "2",
      title: "进行中",
      description: "阶段2 - 执行与验收",
      status: "inProgress" as const,
    },
    {
      key: "3",
      title: "等待",
      description: "阶段3 - 交付",
      status: "waiting" as const,
    },
  ];

  // 步骤点击事件
  const handleStepClick = (stepKey: string) => {
    console.log("点击步骤:", stepKey);
    if (stepKey === "step1") {
      setCurrentStep(0);
      // 这里可以添加切换到阶段一的逻辑
    } else if (stepKey === "step2") {
      setCurrentStep(1);
      // 这里可以添加切换到阶段二的逻辑
    } else if (stepKey === "step3") {
      setCurrentStep(2);
      // 这里可以添加切换到阶段三的逻辑
    }
  };

  // 切换轮次
  const handleNextRound = useCallback(() => {
    console.log("handleNextRound called, currentRound:", currentRound);
    if (currentRound < totalRounds) {
      setCurrentRound((prev) => {
        const newValue = prev + 1;
        console.log("Setting round to:", newValue);
        return newValue;
      });
    }
  }, [currentRound, totalRounds]);

  const handlePrevRound = useCallback(() => {
    console.log("handlePrevRound called, currentRound:", currentRound);
    if (currentRound > 1) {
      setCurrentRound((prev) => {
        const newValue = prev - 1;
        console.log("Setting round to:", newValue);
        return newValue;
      });
    }
  }, [currentRound]);

  // 添加轮次切换按钮到画布
  const addRoundSwitchButtons = useCallback(() => {
    if (!graphRef.current) return;
    const graph = graphRef.current;

    // 删除现有的切换按钮
    const prevBtn = graph.getCellById("prevRoundBtn");
    const nextBtn = graph.getCellById("nextRoundBtn");
    if (prevBtn) {
      console.log("Removing previous button");
      graph.removeCell(prevBtn);
    }
    if (nextBtn) {
      console.log("Removing next button");
      graph.removeCell(nextBtn);
    }

    // 获取阶段二的位置和尺寸 - 使用更兼容的方法
    const stage2Node = graph.getCellById("stage2");
    if (!stage2Node) {
      console.error("Stage2 node not found!");
      return;
    }

    // 使用更兼容的方法获取节点位置和尺寸
    const stage2X = 50; // 从节点数据中获取
    const stage2Y = 450;
    const stage2Width = 760;
    const stage2Height = currentRound === 1 ? 470 : 370;

    // 计算按钮位置 - 在蓝色框内部，距离边缘20px
    const buttonY = stage2Y + stage2Height / 2;
    const buttonLeftX = stage2X + 20; // 内部左侧，距离左边缘20px
    const buttonRightX = stage2X + stage2Width - 20 - 36; // 内部右侧，距离右边缘20px，减去按钮宽度36px

    // 使用全局点击事件监听
    const handleNodeClick = (args: any) => {
      const cell = args.cell;
      if (!cell) return;

      console.log("Node clicked:", cell.id, "data:", cell.getData?.());
      if (cell.id === "prevRoundBtn") {
        handlePrevRound();
      } else if (cell.id === "nextRoundBtn") {
        handleNextRound();
      }
    };

    // 移除之前的事件监听器
    graph.off("cell:click");
    // 添加新的点击事件监听
    graph.on("cell:click", handleNodeClick);

    // 添加上一轮按钮
    if (currentRound > 1) {
      graph.addNode({
        id: "prevRoundBtn",
        shape: "rect",
        x: buttonLeftX,
        y: buttonY - 18,
        width: 36,
        height: 36,
        attrs: {
          body: {
            fill: "rgba(255, 255, 255, 0.95)",
            stroke: "#1890ff",
            strokeWidth: 1,
            rx: 18,
            ry: 18,
            cursor: "pointer",
            pointerEvents: "visible",
          },
          label: {
            text: "←",
            fill: "#1890ff",
            fontSize: 18,
            fontWeight: "bold",
            textAnchor: "middle",
            verticalAnchor: "middle",
            cursor: "pointer",
            pointerEvents: "none",
          },
        },
        zIndex: 1000,
        data: { isButton: true, action: "prev" },
        // 确保按钮可点击
        draggable: false,
      });
    }

    // 添加下一轮按钮
    if (currentRound < totalRounds) {
      console.log("Adding next round button");
      const nextBtn = graph.addNode({
        id: "nextRoundBtn",
        shape: "rect",
        x: buttonRightX,
        y: buttonY - 18,
        width: 36,
        height: 36,
        attrs: {
          body: {
            fill: "rgba(255, 255, 255, 0.95)",
            stroke: "#1890ff",
            strokeWidth: 1,
            rx: 18,
            ry: 18,
            cursor: "pointer",
            pointerEvents: "visible",
          },
          label: {
            text: "→",
            fill: "#1890ff",
            fontSize: 18,
            fontWeight: "bold",
            textAnchor: "middle",
            verticalAnchor: "middle",
            cursor: "pointer",
            pointerEvents: "none",
          },
        },
        zIndex: 1000,
        data: { isButton: true, action: "next" },
        // 确保按钮可点击
        draggable: false,
      });

      console.log("Next button added:", nextBtn.id);
    }
  }, [currentRound, totalRounds, handlePrevRound, handleNextRound]);

  // --- 核心函数：渲染阶段二的内容 ---
  const renderStage2 = useCallback(() => {
    if (!graphRef.current) return;
    const graph = graphRef.current;

    console.log("Rendering stage 2 for round:", currentRound);

    // 清空所有轮次的阶段二数据
    Object.values(allRoundsStage2Data).forEach((data) => {
      const stage2NodeIds = data.nodes.map((n) => n.id);
      const stage2EdgeIds = data.edges.map(
        (e) => e.id || `${e.source}-${e.target}`,
      );
      graph.removeCells([...stage2NodeIds, ...stage2EdgeIds]);
    });

    // 渲染当前轮次的阶段二内容
    const data = allRoundsStage2Data[currentRound];
    graph.addNodes(data.nodes);
    graph.addEdges(data.edges);

    // 添加轮次切换按钮
    setTimeout(() => {
      addRoundSwitchButtons();
    }, 50);

    graph.zoomToFit({ padding: 40, maxScale: 1 });
  }, [currentRound, addRoundSwitchButtons]);

  // 保存原始尺寸
  useEffect(() => {
    if (containerRef.current && !originalWidth) {
      setOriginalWidth(containerRef.current.clientWidth);
    }
  }, [originalWidth]);

  // 计算画布所需高度
  const calculateCanvasHeight = useCallback(() => {
    if (!graphRef.current || !containerRef.current) return 800;

    const graph = graphRef.current;
    const nodes = graph.getNodes();
    if (nodes.length === 0) return 800;

    // 找到最低的节点位置
    let maxBottom = 0;
    nodes.forEach((node) => {
      // 使用更兼容的方法获取节点位置
      const bbox = node.getBBox();
      if (bbox) {
        const bottom = bbox.y + bbox.height;
        if (bottom > maxBottom) {
          maxBottom = bottom;
        }
      }
    });

    // 添加底部边距
    return Math.max(800, maxBottom + 100);
  }, []);

  // 全屏切换函数
  const toggleFullscreen = useCallback(() => {
    if (!isFullscreen) {
      // 进入全屏
      const docEl = document.documentElement;
      if (docEl.requestFullscreen) {
        docEl.requestFullscreen();
      } else if ((docEl as any).webkitRequestFullscreen) {
        (docEl as any).webkitRequestFullscreen();
      } else if ((docEl as any).msRequestFullscreen) {
        (docEl as any).msRequestFullscreen();
      }
      setIsExitingFullscreen(true);
    } else {
      // 退出全屏
      if (document.exitFullscreen) {
        document.exitFullscreen();
      } else if ((document as any).webkitExitFullscreen) {
        (document as any).webkitExitFullscreen();
      } else if ((document as any).msExitFullscreen) {
        (document as any).msExitFullscreen();
      }
      setIsExitingFullscreen(false);
    }
  }, [isFullscreen]);

  // 监听全屏状态变化
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).msFullscreenElement
      );

      setIsFullscreen(isCurrentlyFullscreen);
      setIsExitingFullscreen(false);

      // 更新body样式
      if (isCurrentlyFullscreen) {
        document.body.style.overflow = "hidden";
        document.documentElement.style.overflow = "hidden";
      } else {
        document.body.style.overflow = "";
        document.documentElement.style.overflow = "";
      }

      // 延迟调整画布
      setTimeout(() => {
        if (graphRef.current && containerRef.current) {
          const graph = graphRef.current;
          const container = containerRef.current;

          if (isCurrentlyFullscreen) {
            // 全屏模式
            const width = document.documentElement.clientWidth;
            const height = document.documentElement.clientHeight;
            graph.resize(width, height);
          } else {
            // 退出全屏模式
            const newHeight = calculateCanvasHeight();
            setContainerHeight(newHeight);
            const width = originalWidth || container.clientWidth;
            graph.resize(width, newHeight);
            setShowScrollbar(newHeight > 800);
          }

          // 重新适配画布
          graph.centerContent();
          graph.zoomToFit({
            padding: 40,
            maxScale: isCurrentlyFullscreen ? 1.2 : 1,
            minScale: 0.5,
          });
        }
      }, 150);
    };

    // 添加事件监听
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    document.addEventListener("msfullscreenchange", handleFullscreenChange);

    // 清理函数
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener(
        "webkitfullscreenchange",
        handleFullscreenChange,
      );
      document.removeEventListener(
        "msfullscreenchange",
        handleFullscreenChange,
      );
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    };
  }, [originalWidth, calculateCanvasHeight]);

  // 初始化画布
  useEffect(() => {
    if (!containerRef.current) return;

    // 初始化画布
    const graph = new Graph({
      container: containerRef.current,
      width: containerRef.current.clientWidth,
      height: containerHeight - 80, // 减去底部步骤条高度
      // grid: {
      //   size: 10,
      //   visible: true,
      //   type: "dot",
      //   args: { color: "#e0e0e0", thickness: 1 },
      // },
      panning: true, // 启用拖拽
      mousewheel: true, // 启用缩放
      // 简化交互配置
      interacting: (cellView) => {
        if (cellView) {
          // 如果是按钮节点，启用点击
          const cell = cellView.cell;
          const isButton = cell.getData?.()?.isButton;
          if (isButton) {
            return true; // 启用按钮的交互
          }
          // 否则禁用其他节点的移动
          return false;
        }
        // 启用空白区域的交互
        return true;
      },
    });
    graphRef.current = graph;

    const fixedNodesWithNoDrag = fixedNodes.map((node) => ({
      ...node,
      draggable: false,
    }));

    // 渲染固定部分
    graph.addNodes(fixedNodesWithNoDrag);
    graph.addEdges(fixedEdges);

    // 渲染初始轮次的阶段二
    renderStage2();

    // 初始化计算画布高度
    setTimeout(() => {
      try {
        const newHeight = calculateCanvasHeight();
        setContainerHeight(newHeight);
        graph.resize(containerRef.current!.clientWidth, newHeight - 80);
        setShowScrollbar(newHeight > 800);
        graph.zoomToFit({ padding: 40, maxScale: 1 });
      } catch (error) {
        console.error("调整画布大小失败:", error);
      }
    }, 100);

    // 清理函数
    return () => {
      if (graphRef.current) {
        graphRef.current.dispose();
        graphRef.current = null;
      }
    };
  }, [containerHeight, calculateCanvasHeight, renderStage2]);

  // 当轮次变化时重新渲染阶段二
  useEffect(() => {
    renderStage2();
  }, [currentRound, renderStage2]);

  return (
    <div
      className="flowchart-root"
      style={{
        position: "relative",
        width: "100%",
        height: "100vh", // 改为全屏高度
        overflow: "hidden", // 隐藏滚动条
      }}
    >
      {/* 全屏按钮 */}
      <button
        onClick={toggleFullscreen}
        style={{
          position: "absolute",
          top: "10px",
          right: isFullscreen ? "60px" : "10px",
          zIndex: 9999,
          padding: "8px 12px",
          // background: "#fff",
          // border: "1px solid #d9d9d9",
          borderRadius: "4px",
          cursor: "pointer",
          fontSize: "16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: "40px",
          height: "40px",
          boxShadow: isFullscreen
            ? "0 2px 8px rgba(24, 144, 255, 0.3)"
            : "0 2px 8px rgba(0,0,0,0.1)",
          transition: "all 0.3s ease",
        }}
        title={isFullscreen ? "退出全屏" : "进入全屏"}
      >
        {isFullscreen ? (
          <FullscreenExitOutlined
            style={{
              fontSize: "28px",
              color: "var(--v-work-header-card-progress-bg-color)",
            }}
          />
        ) : (
          <FullscreenOutlined
            style={{
              fontSize: "28px",
              color: "var(--v-work-header-card-progress-bg-color)",
            }}
          />
        )}
      </button>

      {/* 全屏退出按钮（全屏时显示） */}
      {isFullscreen && (
        <button
          onClick={toggleFullscreen}
          style={{
            position: "fixed",
            top: "30px",
            right: "30px",
            zIndex: 10000,
            padding: "10px 20px",
            background: "none",
            border: "none",
            borderRadius: "6px",
            cursor: "pointer",
            fontSize: "16px",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            color: "white",
            transition: "all 0.3s ease",
             boxShadow: isFullscreen
            ? "0 2px 8px rgba(24, 144, 255, 0.3)"
            : "0 2px 8px rgba(0,0,0,0.1)",
          }}
          title="退出全屏"
        >
          <FullscreenExitOutlined
            style={{
              color: "var(--v-work-header-card-progress-bg-color)",
              fontSize: "28px",
            }}
          />
        </button>
      )}

      {/* 主容器 */}
      <div
        className={`flowchart-container ${isFullscreen ? "fullscreen" : ""}`}
        style={{
          width: "100%",
          height: "calc(57vh - 80px)", // 减去底部步骤条高度
          border: isFullscreen
            ? "none"
            : "1px solid var(--v-work-demand-bg-color)",
          borderRadius: isFullscreen ? 0 : "8px",
          position: "relative",
          overflowY: "auto", // 改为隐藏滚动条
          overflowX: "hidden", // 改为隐藏滚动条
        }}
      >
        {/* 画布 */}
        <div
          ref={containerRef}
          style={{
            width: "100%",
            height: "100%", // 改为100%
            position: "relative",
            background: "var(--v-work-demand-bg-color)",
          }}
        />
        {isFullscreen && (
          <StepBar
            steps={steps}
            isFullscreen={isFullscreen}
            // currentStep={currentStep}
            currentStep={currentRound - 1} // 因为 currentRound 从1开始，步骤索引从0开始
            onStepClick={handleStepClick}
          />
        )}
      </div>

      {/* 底部步骤条 */}
      <StepBar
        steps={steps}
        // currentStep={currentStep}
        isFullscreen={false}
        currentStep={currentRound - 1} // 因为 currentRound 从1开始，步骤索引从0开始
        onStepClick={handleStepClick}
      />
      {/* 调试信息（开发环境） */}
      {process.env.NODE_ENV === "development" && (
        <div
          style={{
            position: "absolute",
            bottom: "10px",
            left: "10px",
            background: "rgba(0,0,0,0.7)",
            color: "white",
            padding: "5px 10px",
            borderRadius: "4px",
            fontSize: "12px",
            zIndex: 5,
          }}
        >
          当前轮次: {currentRound}/{totalRounds} | 画布高度: {containerHeight}
          px
          {isFullscreen ? " - 全屏模式" : ""}
        </div>
      )}
    </div>
  );
};

export default ProjectFlowChart;
