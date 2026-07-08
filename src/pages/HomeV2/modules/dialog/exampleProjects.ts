/**
 * Static example-project cards shown under the homepage input box.
 * Clicking a card prefills `prefillText` into the chat input.
 * `screenshot` is optional; when absent the card renders `fallbackGradient`.
 *
 * All four examples are real delivered projects (May 2026: coffee shop /
 * store admin = project 729, weather app = project 680, market analysis =
 * project 744). Screenshots come from those rounds' acceptance-phase UX
 * validation artifacts (OSS); prefill texts are user-voice rewrites of the
 * original requirement_text, so clicking an example resubmits a proven
 * requirement shape.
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
    features: "菜单 · 预约 · 在线点单",
    estLabel: "~2h",
    prefillText:
      "做一个咖啡店官网，首页展示咖啡菜单（品类、价格、图片，支持分类筛选），支持在线预约座位和下单购物车，并配一个商户管理后台管理菜单和订单。",
    screenshot: "/examples/coffee-shop.webp",
    fallbackGradient: "linear-gradient(135deg,#7c5c3e,#d4a373)",
  },
  {
    id: "store-admin",
    emoji: "📦",
    title: "门店管理后台",
    category: "管理系统",
    features: "菜单管理 · 订单 · 预约",
    estLabel: "~3h",
    prefillText:
      "做一个门店管理后台，支持商品菜单的增删改查（图片、价格、分类），查看和处理顾客预约记录与订单列表，并提供简单的经营统计页面。",
    screenshot: "/examples/store-admin.webp",
    fallbackGradient: "linear-gradient(135deg,#1e293b,#14c9c9)",
  },
  {
    id: "weather-app",
    emoji: "🌤",
    title: "天气查询应用",
    category: "小工具",
    features: "三日天气 · 城市搜索",
    estLabel: "~3h",
    prefillText:
      "做一个天气查询网页，首页展示今明后三天的天气卡片（温度、天气图标、日期），点击进入详情页查看温度曲线、湿度、风速，支持搜索切换城市。",
    screenshot: "/examples/weather-app.webp",
    fallbackGradient: "linear-gradient(135deg,#4c50c5,#8b5cf6)",
  },
  {
    id: "market-analysis",
    emoji: "📊",
    title: "金融分析报告站",
    category: "分析报告",
    features: "专题分析 · 章节导航 · 文献",
    estLabel: "~3h",
    prefillText:
      "做一个美元降息影响分析的专题网站，响应式布局、专业配色，分章节阐述对 A 股港股、人民币汇率、国债与房地产的影响，并附参考文献列表。",
    screenshot: "/examples/market-analysis.webp",
    fallbackGradient: "linear-gradient(135deg,#0c4a6e,#22d3ee)",
  },
];
