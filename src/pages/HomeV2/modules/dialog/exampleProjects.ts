/**
 * Static example-project cards shown under the homepage input box.
 * Clicking a card prefills `prefillText` into the chat input.
 * `screenshot` is optional; when absent the card renders `fallbackGradient`.
 */

export interface ExampleProject {
  id: string;
  emoji: string;
  title: string;
  category: string;
  features: string;
  estLabel: string;
  prefillText: string;
  screenshot?: string;
  fallbackGradient: string;
}

export const EXAMPLE_PROJECTS: ExampleProject[] = [
  {
    id: "coffee-shop",
    emoji: "☕",
    title: "咖啡店官网",
    category: "网站",
    features: "菜单 · 预约 · 门店地图",
    estLabel: "~2h",
    prefillText:
      "做一个咖啡店官网，包含首页品牌介绍、菜单展示（分咖啡和甜点两类，含图片和价格）、在线预约座位表单、门店地址和营业时间。风格温暖简洁，适配手机端。",
    fallbackGradient: "linear-gradient(135deg,#7c5c3e,#d4a373)",
  },
  {
    id: "inventory-system",
    emoji: "📦",
    title: "库存管理系统",
    category: "管理系统",
    features: "入库出库 · 库存预警",
    estLabel: "~3h",
    prefillText:
      "做一个小型库存管理系统，支持商品入库、出库登记，库存列表带搜索和分类筛选，库存低于阈值时在首页醒目提示，并提供出入库记录查询。",
    fallbackGradient: "linear-gradient(135deg,#1e293b,#14c9c9)",
  },
  {
    id: "sales-dashboard",
    emoji: "📊",
    title: "销售数据看板",
    category: "数据看板",
    features: "图表 · 筛选 · 导出",
    estLabel: "~3h",
    prefillText:
      "做一个销售数据看板，支持上传 CSV 销售数据，展示销售额趋势折线图、品类占比饼图、月度对比柱状图，可按时间范围筛选，并支持导出汇总报表。",
    fallbackGradient: "linear-gradient(135deg,#0c4a6e,#22d3ee)",
  },
  {
    id: "quote-calculator",
    emoji: "🛠",
    title: "报价计算器",
    category: "小工具",
    features: "参数输入 · 实时报价",
    estLabel: "~1.5h",
    prefillText:
      "做一个产品报价计算器网页，用户选择产品类型、数量、加工工艺等参数后实时计算报价，展示明细分项，支持一键复制报价单文本。",
    fallbackGradient: "linear-gradient(135deg,#7f1d1d,#f59e0b)",
  },
];
