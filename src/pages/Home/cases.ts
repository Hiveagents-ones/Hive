/**
 * Static case-wall data for the new homepage (design screen 1, CaseWall section).
 * Screenshots reuse existing /examples/*.webp assets (see HomeV2 exampleProjects.ts)
 * where the asset semantically matches; otherwise omitted and the card falls back
 * to a solid background per spec.
 */

export interface HomeCase {
  id: string;
  group: "site" | "admin" | "data" | "report";
  title: string;
  quote: string;
  score: number;
  hours: number;
  reworks: number;
  roundtableRounds: number;
  screenshot?: string;
  liveUrl?: string;
  prefillText: string;
}

export const HOME_CASES: HomeCase[] = [
  {
    id: "coffee-shop",
    group: "site",
    title: "山屿咖啡·品牌官网",
    quote: "给我的咖啡店做个官网，展示菜单、门店位置和品牌故事",
    score: 96,
    hours: 2.1,
    reworks: 1,
    roundtableRounds: 3,
    screenshot: "/examples/coffee-shop.webp",
    prefillText:
      "做一个咖啡店官网，首页展示咖啡菜单（品类、价格、图片，支持分类筛选），支持在线预约座位和下单购物车，并配一个商户管理后台管理菜单和订单。",
  },
  {
    id: "store-admin",
    group: "admin",
    title: "青禾便利·门店管理后台",
    quote: "做一个门店管理后台，支持菜单、订单和预约管理",
    score: 92,
    hours: 3.4,
    reworks: 2,
    roundtableRounds: 5,
    screenshot: "/examples/store-admin.webp",
    prefillText:
      "做一个门店管理后台，支持商品菜单的增删改查（图片、价格、分类），查看和处理顾客预约记录与订单列表，并提供简单的经营统计页面。",
  },
  {
    id: "market-analysis",
    group: "report",
    title: "行研视点·金融分析报告站",
    quote: "做一个美元降息影响分析的专题网站，分章节阐述行业影响",
    score: 94,
    hours: 2.8,
    reworks: 0,
    roundtableRounds: 4,
    screenshot: "/examples/market-analysis.webp",
    prefillText:
      "做一个美元降息影响分析的专题网站，响应式布局、专业配色，分章节阐述对 A 股港股、人民币汇率、国债与房地产的影响，并附参考文献列表。",
  },
];
