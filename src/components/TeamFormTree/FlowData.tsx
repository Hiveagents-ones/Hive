import { Button } from "antd";
import "./TeamFormTree.css";
// 初始化节点数据
export const initialNodesLeft = [
  // 顶部需求节点
  {
    id: "1",
    type: "text",
    position: { x: 119, y: -100 },
    data: { label: "团建策划需求展示" },
    level: 1,
  },
  {
    id: "2",
    type: "text",
    position: { x: -140, y: 10 },
    data: { label: "需要活动方案" },
    level: 2,
  },
  {
    id: "3",
    type: "text",
    position: { x: 140, y: 10 },
    data: { label: "预算与报价" },
    level: 2,
  },
  {
    id: "4",
    type: "text",
    position: { x: 410, y: 10 },
    data: { label: "餐饮与蛋糕" },
    level: 2,
  },
  {
    id: "5",
    type: "text",
    position: { x: -220, y: 100 },
    data: {
      label: (
        <div
          style={{
            height: "80px",
            width: "100px",
          }}
        >
          活动项目明细手法介绍
        </div>
      ),
    },
    level: 3,
  },
  {
    id: "6",
    type: "text",
    position: { x: -85, y: 100 },
    data: {
      label: (
        <div style={{ height: "80px", width: "100px" }}>
          年会仪式与领导发言节点安排
        </div>
      ),
    },
    level: 3,
  },
  {
    id: "7",
    type: "text",
    position: { x: 55, y: 100 },
    data: {
      label: (
        <div
          style={{
            height: "80px",
            width: "100px",
          }}
        >
          总预算需控制 在 1.5 万 – 2 万区间内
        </div>
      ),
    },
    level: 3,
  },
  {
    id: "8",
    type: "text",
    position: { x: 190, y: 100 },
    data: {
      label: (
        <div style={{ height: "80px", width: "100px" }}>
          报价需基于真 实市场区间， 不虚高、不编造
        </div>
      ),
    },
    level: 3,
  },

  {
    id: "9",
    type: "text",
    position: { x: 330, y: 100 },
    data: {
      label: (
        <div style={{ height: "80px", width: "100px" }}>
          BBQ 食材数量 充足，满足 50 人需求
        </div>
      ),
    },
    level: 3,
  },
  {
    id: "10",
    type: "text",
    position: { x: 465, y: 100 },
    data: {
      label: (
        <div
          style={{
            height: "80px",
            width: "100px",
          }}
        >
          蛋糕外观与公 司年会场景匹 配，具仪式感
        </div>
      ),
    },
    level: 3,
  },
];
// 初始化边数据
export const initialEdgesLeft = [
  // 主节点到子节点的连线
  { id: "e1-2", source: "1", type: "custom", target: "2" },
  { id: "e1-3", source: "1", type: "custom", target: "3" },
  { id: "e1-4", source: "1", type: "custom", target: "4" },
  { id: "e1-5", source: "2", type: "custom", target: "5" },
  { id: "e2-5", source: "2", type: "custom", target: "6" },
  { id: "e3-6", source: "3", type: "custom", target: "7" },
  { id: "e3-7", source: "3", type: "custom", target: "8" },
  { id: "e3-8", source: "4", type: "custom", target: "9" },
  { id: "e4-9", source: "4", type: "custom", target: "10" },
  { id: "e4-10", source: "4", type: "custom", target: "11" },
  { id: "e1-11", source: "1", type: "custom", target: "12" },
  { id: "e11-12", source: "11", type: "custom", target: "13" },
  { id: "e1-13", source: "1", type: "custom", target: "14" },
  { id: "e13-14", source: "13", type: "custom", target: "15" },
  // 总策划到智能体的连线
  { id: "e11-15", source: "11",type: "custom", target: "15" },
  { id: "e13-16", source: "13",type: "custom", target: "16" },
  // 智能体到底部卡片的连线
  { id: "e15-17", source: "15",type: "custom", target: "17" },
  { id: "e15-18", source: "15",type: "custom", target: "18" },
  { id: "e15-19", source: "15", type: "custom",target: "19" },
];
// 初始化节点数据
export const initialNodes = [
  // 顶部需求节点
  {
    id: "1",
    type: "text",
    position: { x: 450, y: -100 },
    data: {
      label: (
        <div style={{ width: "100px", height: "30px", textAlign: "center",fontSize:'20px' }}>
          A²
        </div>
      ),
    },
    level: 1,
  },
  // 总策划节点
  {
    id: "11",
    type: "text",
    position: { x: 260, y: 10 },
    data: { label: "项目总策划" },
    level: 2,
  },
  {
    id: "12",
    type: "text",
    position: { x: 222, y: 80 },
    data: {
      label: (
        <div className="container">
          <Button className="custom-btn">任务分配</Button>
          <Button className="custom-btn">协调调度</Button>
          <Button className="custom-btn">任务分配</Button>
          <Button className="custom-btn">协调调度</Button>
        </div>
      ),
    },
    level: 3,
  }, // 占位节点
  // 物料设计节点
  {
    id: "13",
    type: "text",
    position: { x: 700, y: 10 },
    data: { label: "物料设计" },
    level: 2,
  },
  {
    id: "14",
    type: "text",
    position: { x: 655, y: 80 },
    data: { label: (
        <div className="container">
          <Button className="custom-btn">任务分配</Button>
          <Button className="custom-btn">协调调度</Button>
          <Button className="custom-btn">任务分配</Button>
          <Button className="custom-btn">协调调度</Button>
        </div>
      ), },
    level: 3,
  }, // 占位节点
  // 智能体卡片节点
  {
    id: "15",
    type: "card",
    position: { x: 95, y: 220 },
    data: {
      avatar: "https://d26rgfbarpilag.cloudfront.net/avatars/Frame_1.png",
      title: "1号智能体",
      price: "¥35-45/分钟",
      buttonText: "了解更多",
    },
    level: 4,
  },
  {
    id: "16",
    type: "card",
    position: { x: 528, y: 220 },
    data: {
      avatar: "https://d26rgfbarpilag.cloudfront.net/avatars/Frame_1.png",
      title: "2号智能体",
      price: "¥35-45/分钟",
      buttonText: "了解更多",
    },
    level: 4,
  },
  // 底部智能体卡片
  {
    id: "17",
    type: "card",
    position: { x: -340, y: 500 },
    data: {
      avatar: "https://d26rgfbarpilag.cloudfront.net/avatars/Frame_1.png",
      title: "1号智能体",
      price: "¥35-45/分钟",
      content:<div>负责想主题、定风格、出创意方案。<br/>当你不知道活动该怎么设计时，它会先帮你把方向想清楚。</div>,
      buttonText: "了解更多",
    },
  },
  {
    id: "18",
    type: "card",
    position: { x: 96, y: 500 },
    data: {
      avatar: "https://d26rgfbarpilag.cloudfront.net/avatars/Frame_1.png",
      title: "1号智能体",
      price: "¥35-45/分钟",
      content:<div>负责想主题、定风格、出创意方案。<br/>当你不知道活动该怎么设计时，它会先帮你把方向想清楚。</div>,
      buttonText: "了解更多",
    },
  },
  {
    id: "19",
    type: "card",
    position: { x: 530, y: 500 },
    data: {
      avatar: "https://d26rgfbarpilag.cloudfront.net/avatars/Frame_1.png",
      title: "1号智能体",
      price: "¥35-45/分钟",
      content:<div>负责想主题、定风格、出创意方案。<br/>当你不知道活动该怎么设计时，它会先帮你把方向想清楚。</div>,
      buttonText: "了解更多",
    },
  },
];

// 初始化边数据
export const initialEdges = [
  // 主节点到子节点的连线
  { id: "e1-2", source: "1", type: "step", target: "2" },
  { id: "e1-11", source: "1", type: "step", target: "11" },
  { id: "e1-12", source: "11", type: "straight", target: "12" },
  { id: "e1-13", source: "1", type: "step", target: "13" },
  { id: "e13-14", source: "13", type: "straight", target: "14" },
  // 总策划到智能体的连线
  { id: "e11-15", source: "12", type: "straight", target: "15" },
  { id: "e13-16", source: "14", type: "straight", target: "16" },
  // 智能体到底部卡片的连线
  { id: "e15-17", source: "15", type: "step", target: "17" },
  { id: "e15-18", source: "15", type: "step", target: "18" },
  { id: "e15-19", source: "15", type: "step", target: "19" },
];
