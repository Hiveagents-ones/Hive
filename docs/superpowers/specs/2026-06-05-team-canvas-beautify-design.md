# 团队画板美化 — 配色分层 + 可追溯

**日期**: 2026-06-05
**范围**: `src/pages/HomeV2/modules/tabs/tabs/TeamTab.tsx` + `TeamTab.module.css`
**方向**: A（配色分层 + 同色连线可追溯）｜**改造层级**: 样式 + 交互 + 布局算法
**不在范围**: 数据链路 / SSE / store / `visibleWhen`；右上角 "?" AA 精灵球（全局组件）；现有单测不改。

## 背景与现状

需求确认阶段多 tabs 卡片里的「团队」tab 渲染一张 react-flow 树（`您的需求` → 需求节点 → 角色节点），数据来自 `useChatStreamStore` 的 `teamEstimate.{isEstimating, roles, error}` 与 `requirements.items`（见 `TeamTab.tsx:57-66`）。每个 `role` 含 `{ name, brief, assignedRequirementIds }`，边由 `role.assignedRequirementIds` 指向需求节点（`TeamTab.tsx:116-126`）。

当前观感为 react-flow 默认风格，存在的问题：画布空旷（写死 500px + `fitView padding:0.2`）、角色用同一 👤 emoji 头像且无区分、连线为灰色细线无法追溯归属、需求/角色卡同为白底层级弱、角色无配色区分、暴露原始 `req-<id>`、字号层级平、零交互反馈、默认点阵背景。

## 设计目标

1. **配色分层**：root / 需求 / 角色三层视觉层级清晰；每个角色一个稳定主题色。
2. **可追溯**：`需求 → 角色` 的连线按目标角色颜色着色；hover 联动高亮，能一眼追出谁负责哪条需求。
3. **去除头像**：角色节点不放头像、不放图标圆圈，差异化完全由配色承载。
4. **自适应布局**：消除空旷/拥挤，连线短、交叉少。
5. 全程纯前端组件层改造，不触碰数据与可见性逻辑。

## 数据契约（不变）

沿用现有 store 形状，不新增字段：

- `teamEstimate.roles: { name: string; brief: string; assignedRequirementIds: string[] }[]`
- `requirements.items`（`TeamTab.tsx:63-66` 过滤 `!isImplicit` 得到 `explicitReqs`）
- 一条需求可被多个角色认领（多条边）；渲染前已有守卫 `if (ns.some(n => n.id === tgt))`（`TeamTab.tsx:118`）保留。

## 配色系统

复用 `src/index.css` 既有分类色板 `--color-chart-1 .. --color-chart-5`（oklch，已含 light/dark 双主题，`index.css:191-264`），无需新增 token。

- `roleColor(i) = var(--color-chart-{(i % 5) + 1})`，按角色数组 index 稳定取色。
- 品牌 teal `--color-brand-primary` 专留给 root 节点，与角色色拉开层级。
- 角色色在三处一致出现：角色节点（头条/描边/小圆点）、该角色的连线、需求节点底部「拥有者圆点」。三处同色 = 可追溯锚点。

## 节点设计

### root「您的需求」
- teal 渐变药丸（`--color-brand-primary` → 深一档），白字，立体阴影，略放大。
- 左侧一个小 lucide 装饰图标（`Network` 或 `Sparkles`）——装饰符号、非头像。

### 需求节点（`reqNode`）
- 干净白卡：圆角、`--color-border-default` 细描边 + 柔阴影。
- **移除 `req-<id>` 原始 ID**，改为小序号徽标「需求 1/2/3…」（按 `explicitReqs` 顺序）。
- 内容 2 行截断（保留现有 `-webkit-line-clamp:2`）。
- **底部一排小圆点** = 拥有该需求的角色色（多角色共享时显示多个点），呼应连线颜色。

### 角色节点（`roleNode`）— 去头像
- **彩色头条**：顶部一条角色色 header，内含角色名（白字或角色色），**不放头像、不放图标**。
- 头条左侧一个角色色小圆点/竖条作为唯一标记。
- 下方 `brief`（2 行截断）。
- 整卡角色色描边 + 柔阴影。

## 连线（可追溯核心）

- 每条 `需求 → 角色` 边取**目标角色颜色** `roleColor(roleIndex)`。
- 贝塞尔/smoothstep，约 1.5–2px，默认中等透明度（静态彩色）。
- hover 态见下。

## 交互

- **hover 角色节点**：该角色的边 + 它认领的需求节点高亮上色，其余节点/边 dim；边加粗并启用流动动画（react-flow `animated`/描边动画）。
- **hover 需求节点**：高亮它连到的所有角色节点与对应边。
- 离开 hover 平滑过渡回默认态（CSS transition）。
- 维持 `pan/zoom/drag` 关闭（嵌入卡片场景，沿用 `TeamTab.tsx:157-161`），仅加 hover 联动。
- 实现方式：节点用 `state` 记录 `hoveredId`，据此给 nodes/edges 计算 `className`/`style`（避免每次重建数组，用 `useMemo` 派生）。

## 布局算法

替换写死的 `LAYOUT.centerX=400` 与固定 spacing（`TeamTab.tsx:15-22`）：

- 用容器**实测宽度**（`ResizeObserver` 或 ref + `getBoundingClientRect`）作为布局宽度，自适应填充、消除空旷。
- 需求层在可用宽度内均匀分布。
- **角色节点对齐到「它所认领需求的水平质心」下方**（取该角色 `assignedRequirementIds` 对应需求节点 x 的均值），缩短连线、减少交叉；无认领需求的角色退化为均匀分布兜底。
- 画布高度由内容推算（层数 × 行高 + 间距）替代写死 500px；仍保留 `fitView` 但 padding 调小到内容贴合。
- 背景换更柔的点阵（调大 gap/降透明度）或淡渐变，弱化 react-flow 默认感。

## 空 / 加载 / 失败态

美化现有三态文字（`TeamTab.tsx:132-145`、`.empty/.error`）：

- **加载**「正在估算团队角色…」：加 lucide 旋转/脉冲指示。
- **空**「暂无团队估算结果」：加柔和 lucide 图标 + 文案。
- **失败**「团队估算失败」：加告警图标，保留「执行将使用通用工程师角色」副文案。

## 依赖

- `lucide-react@0.554`（已是依赖）—— root 装饰图标、三态图标。
- `--color-chart-1..5`（已存在）—— 角色色板。
- `@xyflow/react@12.10`（现用）。
- **无新增依赖**。

## 边界与验证

- 边界目测：≥5 角色（色板按 `%5` 循环）、单角色、长角色名（头条/卡片截断不溢出）、一条需求被多角色共享（底部多圆点 + 多条同源边）、需求/角色为空（走三态）。
- 复用 staging E2E（test-e2e，bittest）跑到需求确认阶段，截图做 before/after 对比。
- 不改 store/SSE/`visibleWhen`，现有 `manifest.test.ts` / `eventRouter.test.ts` 照常通过。
- `npm run lint` + `tsc --noEmit` 通过。

## 非目标（YAGNI）

- 不做角色拖拽编辑 / 增删角色。
- 不接入 dagre/elkjs 等布局库（三层树自写自适应即可）。
- 不动「确认开始」按钮、coupling、复杂度卡片等同屏其它模块。
- 不碰右上角 AA 精灵球。
