export interface WizardType {
  key: string;
  label: string;
  hint: string;
  hasRefs: boolean;
}

export const WIZARD_TYPES: WizardType[] = [
  { key: "site", label: "官网 / 展示站", hint: "品牌官网、活动页、作品集", hasRefs: true },
  { key: "admin", label: "管理后台", hint: "库存、订单、员工、审批", hasRefs: true },
  { key: "data", label: "数据应用", hint: "查询工具、看板、小应用", hasRefs: true },
  { key: "report", label: "报告 / 调研", hint: "行业报告站、市场调研", hasRefs: true },
  { key: "supply", label: "供应链 / 采购", hint: "供应商调研、比价方案", hasRefs: false },
  { key: "other", label: "其他领域", hint: "描述你的领域，团队来学", hasRefs: false },
];

export interface WizardRef {
  id: string;
  title: string;
  meta: string;
}

export const WIZARD_REFS: Record<string, WizardRef[]> = {
  site: [
    { id: "site-1", title: "山屿咖啡·官网", meta: "验收 96 分 · 2.1h" },
    { id: "site-2", title: "拾光民宿·预订官网", meta: "验收 93 分 · 2.6h" },
    { id: "site-3", title: "叙白摄影·作品集", meta: "验收 95 分 · 1.8h" },
  ],
  admin: [
    { id: "admin-1", title: "轻仓·库存管理后台", meta: "验收 94 分 · 3.2h" },
    { id: "admin-2", title: "问巷·员工审批系统", meta: "验收 92 分 · 2.9h" },
    { id: "admin-3", title: "拾贰·订单调度后台", meta: "验收 95 分 · 3.5h" },
  ],
  data: [
    { id: "data-1", title: "潮汐·数据看板", meta: "验收 93 分 · 2.4h" },
    { id: "data-2", title: "行迹·查询小工具", meta: "验收 91 分 · 1.9h" },
    { id: "data-3", title: "格物·分析应用", meta: "验收 94 分 · 2.7h" },
  ],
  report: [
    { id: "report-1", title: "新茶饮行业调研报告", meta: "验收 95 分 · 2.2h" },
    { id: "report-2", title: "华东预制菜市场报告", meta: "验收 92 分 · 2.5h" },
    { id: "report-3", title: "宠物经济趋势报告", meta: "验收 94 分 · 2.0h" },
  ],
};
