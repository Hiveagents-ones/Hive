# 主页模块化重构 — 设计文档

**日期**: 2026-05-07
**作者**: brainstorming session
**状态**: 待实现

## 目标

把当前 `HomePage.tsx` 的"单文件聚合所有 state + RequirementsLayout 接 15+ props"形态，重构为**插件化展示框架**：

1. **可扩展**：未来加 team / 其他模块只需新增一个文件 + manifest 数组加一行，HomeV2 完全不动
2. **可替换**：每个展示模块（对话 / 需求 / 预览 / 团队 / 文件 / 复杂度）可独立换新 UI 设计，互不影响
3. **可测试 + 解耦**（顺带）：HomePage 状态拆到 Zustand store，每个模块通过 selector 读自己关心的字段

## 范围

**本期做**（基础设施）：
- store + eventRouter + useChatStream
- ModuleDescriptor 接口 + manifest（4 个外层模块 + tabs 内嵌 manifest）
- DashboardGrid + Column + ModuleCard + 拖拽 + 动画
- 4 个模块的 placeholder 占位组件（仅渲染 store slice 数据）
- tabs 内嵌至少 1 个 placeholder tab（preview）

**本期不做**：
- 任意模块的真实 UI（对话气泡 / 需求卡 / 预览图 / 复杂度可视化）
- TeamModule（后端尚未发事件）
- 响应式 / 窄屏适配
- 完整 a11y、键盘交互优化
- layout 服务器同步、撤销/重做
- 多会话并存

## 架构

### 双轨形态

新代码独立到 `src/pages/HomeV2/`，旧 `src/pages/HomePage/` 完全不动。dev 期路由 `/v2` 暴露新页面，所有模块迁完后再原子切换路由 + 删除旧目录。

不做 feature flag、不做 parity / 双轨执行 / 灰度 — 这是"两个独立路径，最后整体替换"，不是流量层面的灰度。

### 三层结构

```
路由层
  /    → HomePage (旧, 不动)
  /v2  → HomeV2 (新, 本期开发)

视图层 (HomeV2.tsx)
  └── DashboardGrid (永远渲染，无 Welcome/Dashboard 切换分支)

数据层 (Zustand)
  chatStreamStore = { conversation, dialog, requirements,
                      blueprint, coupling, design, completeness }

事件层 (useChatStream + eventRouter)
  conversationApi.chatStream(...) → buildEventRouter() → store actions
```

### 数据流（一次 send）

```
用户在 dialog 模块输入框点 Send
  ↓
useChatStream.send(content)
  ↓
store.startSend → status='sending', conversation.id 创建
  ↓
visibleWhen 重新评估，DashboardGrid 重算拓扑
  ↓
conversationApi.chatStream(convId, content, files, buildEventRouter())
  ↓
SSE 回调依次到达，eventRouter 1:1 路由到 store action
  ↓
store 通知所有订阅，相关模块通过 selector 重渲染
```

## 关键约束

1. **HomeV2.tsx 不允许有业务 state** — 只能放 layout 容器；所有数据走 store
2. **每个模块只通过 store hook 读数据 + 调用 action**，不接收业务 props（仅 ModuleDescriptor 描述符）
3. **eventRouter 是 SSE → state 的唯一桥梁** — 加新事件只改这一处 + store schema
4. **manifest 是模块清单的唯一来源** — 加新模块 = 数组 push 一行 + 新建一个文件夹
5. **dialog 模块永远可见** — 主页初始态 = dialog 模块的空状态，不存在"Welcome 视图"

## 文件结构

```
src/pages/HomeV2/
├── HomeV2.tsx                        # 永远渲染 <DashboardGrid />
├── DashboardGrid.tsx                 # 拓扑分发 + DndContext + AnimatePresence
├── Column.tsx                        # 列容器（vertical PanelGroup + SortableContext）
├── ModuleCard.tsx                    # 卡片外壳（header + body + 6 点手柄）+ motion.div
├── SortableModuleCard.tsx            # useSortable 包装
├── DragHandle.tsx                    # 6 点 SVG
├── ModuleErrorBoundary.tsx           # 单卡崩溃隔离
├── modules/
│   ├── manifest.ts                   # 4 个外层模块描述符
│   ├── types.ts                      # ModuleDescriptor 接口
│   ├── dialog/
│   │   ├── index.tsx                 # dialogDescriptor + DialogModule
│   │   ├── DialogEmptyState.tsx      # 空状态（居中输入框 + 引导）
│   │   ├── DialogActiveState.tsx     # 活跃状态（消息列表 + 底部输入框）
│   │   └── InputBox.tsx              # 共用输入框
│   ├── requirements/index.tsx
│   ├── coupling/index.tsx
│   └── tabs/
│       ├── index.tsx                 # tabsDescriptor + TabsModule
│       ├── manifest.ts               # 内嵌 tab 列表
│       ├── types.ts                  # TabDescriptor 接口
│       └── tabs/
│           ├── preview.tsx
│           ├── team.tsx
│           └── files.tsx
├── store/
│   ├── chatStreamStore.ts            # Zustand store
│   ├── eventRouter.ts                # chatStream 回调 → store actions
│   └── layoutStore.ts                # 列宽 / 列内顺序 / 高度（持久化 localStorage）
└── hooks/
    ├── useChatStream.ts              # send + 启动 SSE 订阅
    └── useDeferredVisibility.ts      # 维护"渲染中模块集合"，配合 exit 动画
```

## Store Schema

```ts
// chatStreamStore.ts
interface ChatStreamState {
  conversation: {
    id: string | null;
    status: 'idle' | 'sending' | 'streaming' | 'done' | 'error';
    error: string | null;
  };

  dialog: {
    messages: Message[];
    streamingMessageId: string | null;
    streamingContent: string;
    inputValue: string;                // 放 store：Welcome → Dashboard 切换不丢
    fileList: File[];
    selectedElements: SelectedElement[];
  };

  requirements: {
    items: Requirement[];
    streamingId: string | null;
    decisions: FeatureDecisions | null;
  };

  blueprint: {
    project_name: string | null;
    artifact_type: string | null;
    deployment_topology: string | null;
    deliverables: Deliverable[];
    ready: boolean;
  };

  coupling: {
    tier: 'S' | 'A' | 'B' | 'C' | null;
    archetype: string | null;
    expected_convergence: string | null;
    true_conflict_centrals: string[];
    reasoning: string | null;
    split_recommendations: SplitRecommendation[];
    ready: boolean;
  };

  design: {
    sessionId: string | null;
    phase: 'idle' | 'preparing' | 'streaming' | 'done' | 'error';
    error: string | null;
  };

  completeness: {
    score: number | null;
    suggestions: string[];
  };
}

interface ChatStreamActions {
  startSend(content: string, files?: File[]): void;
  markDone(payload: DonePayload): void;
  markError(err: string): void;
  reset(): void;

  appendToken(token: string): void;
  setInputValue(v: string): void;
  setFileList(files: File[]): void;
  setSelectedElements(els: SelectedElement[]): void;

  startRequirement(id: string): void;
  appendRequirementToken(id: string, token: string): void;
  endRequirement(id: string, finalContent: Requirement): void;
  setDecisions(d: FeatureDecisions): void;

  setBlueprint(b: BlueprintPayload): void;
  markBlueprintDone(): void;

  setCouplingEstimate(c: CouplingEstimate): void;

  setDesignSession(id: string): void;
  setDesignPhase(phase: DesignPhase, error?: string): void;

  setCompleteness(score: number, suggestions: string[]): void;
}
```

设计决策：
- **核心数据进 store，UI 派生 state（折叠 / tab 选中）留模块**
- 每个切片有 `ready` 标记，模块 visibleWhen 用它判断显隐
- `dialog.inputValue` 放 store（Welcome → Dashboard 切换瞬间不丢）
- store 不持久化（刷新即重新加载会话）；layout 单独持久化

## ModuleDescriptor 接口

```ts
// modules/types.ts
export interface ModuleDescriptor {
  id: 'dialog' | 'requirements' | 'tabs' | 'coupling';
  title: string;
  Component: React.ComponentType;
  visibleWhen: (state: ChatStreamState) => boolean;
  defaultColumn: 'left' | 'right';
  defaultOrder: number;
  defaultHeightWeight: number;         // 同列各模块加起来 = 100
}
```

### 4 个模块描述符（默认布局）

| id | title | visibleWhen | defaultColumn | defaultOrder | defaultHeightWeight |
|---|---|---|---|---|---|
| `dialog` | 对话 | `() => true` | left | 1 | 60 |
| `requirements` | 需求 | `s => s.requirements.items.length > 0` | left | 2 | 40 |
| `tabs` | 预览 / 团队 / 文件 | `s => TABS.some(t => t.visibleWhen(s))` | right | 1 | 70 |
| `coupling` | 复杂度 | `s => s.coupling.ready` | right | 2 | 30 |

### 默认布局视觉

```
┌──────────────┬──────────────┐
│  dialog      │  tabs        │
│              │              │
├──────────────┼──────────────┤
│  requirements│  coupling    │
└──────────────┴──────────────┘
```

### TabDescriptor（tabs 模块的内嵌 manifest）

```ts
// modules/tabs/types.ts
export interface TabDescriptor {
  id: string;
  title: string;
  Component: React.ComponentType;
  visibleWhen: (state: ChatStreamState) => boolean;
  order: number;
}
```

本期 3 个 placeholder tab：

| id | title | visibleWhen |
|---|---|---|
| `preview` | 预览 | `s => !!s.design.sessionId` |
| `team` | 团队 | `() => false`（本期始终隐藏，后端未发事件）|
| `files` | 文件 | `s => s.blueprint.ready && s.blueprint.deliverables.length > 0` |

加新 tab 流程：写 `modules/tabs/tabs/<id>.tsx` + 在 `modules/tabs/manifest.ts` 数组 push 一行。零 TabsModule 改动。

## 库选型

| 能力 | 库 |
|---|---|
| 列宽连续可拖（macOS 风格分界手柄）| `react-resizable-panels` 外层 PanelGroup horizontal |
| 卡片高度连续可拖 | 列内 PanelGroup vertical |
| 6 点手柄拖换位（同列 / 跨列）| `@dnd-kit/core` + `@dnd-kit/sortable` |
| 卡片 enter / exit + 拓扑切换动画 | `framer-motion`（layout + layoutId + AnimatePresence）|
| store | `zustand` |

新增依赖（`package.json`）：
```json
"react-resizable-panels": "^2.x",
"@dnd-kit/core": "^6.x",
"@dnd-kit/sortable": "^8.x",
"framer-motion": "^11.x",
"zustand": "^4.x"
```

### 不选 react-grid-layout 的理由

cols=12 允许 7+5 等不对称组合，破坏"上限 2 列"语义；cols=2 + minW=1 严格 50/50 不连续；中间档（cols=24, minW=8）允许 3 卡同行。所有平衡都需要自定义 onLayoutChange 校验逻辑。换 react-resizable-panels 后"上限 2 列"由 `<PanelGroup>` 直接子节点数量自然约束。

## 拓扑自适应

DashboardGrid 根据可见模块的列分布动态选择渲染层级：

```
拓扑 A: total === 1
  渲染 <ModuleCard chromeMode="minimal" />，无 header / 6 点手柄
  用途：dialog 单模块（主页初始态）

拓扑 B: 仅一列有可见模块
  渲染单个 <Column />，跳过外层 horizontal PanelGroup（不出现列宽手柄）

拓扑 C: 两列都有可见模块
  渲染 horizontal PanelGroup + 两个 Column + 中间 PanelResizeHandle

Column 内部：
  modules.length === 1: 跳过 vertical PanelGroup
  modules.length >= 2:  vertical PanelGroup + 卡间 PanelResizeHandle
```

## ModuleCard chromeMode

- `chromeMode="full"`（默认）：卡片头（6 点手柄 + 标题）+ 卡片体
- `chromeMode="minimal"`（拓扑 A 时）：仅卡片体，无装饰

dialog 模块在拓扑 A 时（即主页刚加载、无任何后端数据时）以 minimal 形式渲染，让"空状态体验"由 dialog 模块自己负责（DialogEmptyState：居中输入框 + 引导文案），不需要 HomeV2 维护 Welcome 视图。

## 事件路由

```ts
// store/eventRouter.ts
export function buildEventRouter(): ChatStreamCallbacks {
  const s = useChatStreamStore.getState;
  return {
    onToken:               (t)         => s().appendToken(t),
    onStatus:              (p)         => s().setStatus(p),
    onRequirementStart:    (id)        => s().startRequirement(id),
    onRequirementToken:    (id, t)     => s().appendRequirementToken(id, t),
    onRequirementEnd:      (id, c)     => s().endRequirement(id, c),
    onFeatureDecisions:    (d)         => s().setDecisions(d),
    onBlueprintDone:       (p)         => s().setBlueprint(p),
    onCouplingEstimate:    (p)         => s().setCouplingEstimate(p),
    onDesignSessionReady:  (sid)       => s().setDesignSession(sid),
    onDesignStart:         ()          => s().setDesignPhase('streaming'),
    onDesignDone:          ()          => s().setDesignPhase('done'),
    onDesignError:         (err)       => s().setDesignPhase('error', err),
    onDone:                (p)         => s().markDone(p),
    onError:               (err)       => s().markError(err),
  };
}
```

⚠️ `onCouplingEstimate` / `onBlueprintDone` 在现有 `api/conversation.ts:_dispatchChatCentrifugoMessage` 里**还没暴露**，需要在那里加两行 case 把 `coupling_estimate` / `blueprint_done` 路由到回调上。本期顺手补。

## Layout Store

```ts
// store/layoutStore.ts
interface LayoutState {
  columnSizes: { left: number; right: number };       // 百分比，加起来 = 100
  columns: { left: ModuleId[]; right: ModuleId[] };   // 每列内的模块 id 顺序
  heights: Record<ModuleId, number>;                  // 同列内 height 占比

  setColumnSizes(left: number, right: number): void;
  setColumnOrder(col: 'left' | 'right', order: ModuleId[]): void;
  moveBetweenColumns(moduleId: ModuleId, toCol: 'left' | 'right', toIndex: number): void;
  setHeight(moduleId: ModuleId, weight: number): void;
  reset(): void;
}

// zustand persist middleware → localStorage key 'homev2:layout:v1'
// 加载时 zod 校验，schema 不匹配回退 default
//
// 默认值（首次加载或 reset 后）：
//   columnSizes = { left: 50, right: 50 }
//   columns     = { left: ['dialog', 'requirements'], right: ['tabs', 'coupling'] }
//   heights     = { dialog: 60, requirements: 40, tabs: 70, coupling: 30 }
```

## 拖拽机制

- **列宽**：`react-resizable-panels` 的 `<PanelResizeHandle>`，hover 高亮，连续像素拖动
- **卡片高度**：每列内 vertical `<PanelResizeHandle>`，同上
- **6 点手柄拖换位**：dnd-kit `useSortable` 的 `setActivatorNodeRef` 绑到 6 点手柄按钮，其他卡片区域不响应拖拽
- **跨列拖动**：`<DndContext>` 包裹整个 DashboardGrid，`onDragEnd` 检测 from/to 列：
  - 同列：`arrayMove(layout.columns[col], oldIndex, newIndex)`
  - 跨列：`layoutStore.moveBetweenColumns(activeId, toCol, indexOf(overId, toCol))`
- **DragOverlay**：拖拽时显示克隆卡片跟随鼠标，避免原 DOM 跳动

## 动画

| 场景 | 实现 |
|---|---|
| 卡片首次出现 | framer-motion `initial={{opacity:0, scale:0.95}}` `animate={{opacity:1, scale:1}}`，220ms |
| 卡片消失 | `<AnimatePresence>` + `exit` + `useDeferredVisibility` 延迟卸载 |
| dialog 满屏 → 列内（A→B/C）| `layout` + `layoutId="module-dialog"` 共享，跨 DOM 结构自动过渡 |
| 列内卡片增减导致兄弟位移 | `<AnimatePresence mode="popLayout">` |
| 列宽 / 高度拖动 | react-resizable-panels 实时跟随（无动画，用户控制）|
| 6 点手柄拖换位 | dnd-kit transform 跟随 |

### useDeferredVisibility hook

维护"渲染中模块集合"。模块 visibleWhen 从 true 变 false 时不立即移除，标记为 leaving；exit 动画 onAnimationComplete 后才从渲染集真正移除。这是为了让 AnimatePresence 有机会播完 exit 动画。

## 错误处理

| 层级 | 错误类型 | 处理 |
|---|---|---|
| 网络层 | chatStream 整体失败 | `store.markError` → 顶部全局 toast |
| 会话层 | SSE `onError` | 同上，`conversation.status='error'` |
| 模块层 | design `onDesignError` | 写到 `design.error` slice，模块自己渲染错误态 |
| 运行时异常 | 模块 render 抛异常 | `<ModuleErrorBoundary>` 包每个 ModuleCard，单卡崩溃不影响其他模块 |
| 持久化损坏 | localStorage layout JSON 损坏 | zod 校验失败 → 回退 default + 清掉 localStorage key |
| visibleWhen 高频抖动 | 不该发生但兜底 | useDeferredVisibility 用 ref 节流，最低 100ms 一次拓扑重算 |

## 测试策略

| 类型 | 范围 | 工具 |
|---|---|---|
| store unit | 每个 action 进 → state 出 | Vitest |
| eventRouter 集成 | mock 各 SSE 回调 → 调 router → 断言 store | Vitest |
| 模块独立渲染 | 不同 store state 下渲染快照 | Vitest + @testing-library/react |
| layout 持久化 | 损坏 / schema 不匹配 / 增删模块迁移 | Vitest |
| 拓扑切换 | visibleWhen 变化时拓扑 A→B→C 切换正确 | Vitest |
| 拖拽行为 | 列宽 / 高度 / 6 点手柄 | 手动验证（不写自动化）|
| E2E | dev 起服务跑 send 流程 | Playwright（一个 happy path）|

不做：Storybook、framer-motion 动画快照测试。

## 切换流程

```
阶段 1（本期 PR）：搭框架
  - 新增 src/pages/HomeV2/
  - App.tsx 加 /v2 路由
  - 旧 HomePage / RequirementsLayout / DesignStreamViewer 完全不动
  - dev/staging/prod 都能访问 /v2 验证

阶段 2（后续 N 个独立 PR）：模块 UI 真正实现
  - 每个 PR 实现一个模块的真实 UI（替换 placeholder）
  - 每个 PR 只动 modules/<id>/ 子目录
  - / 仍走旧 HomePage，/v2 渐进完整

阶段 3（切换日 PR）：原子切换
  - App.tsx：路由 / 改指向 HomeV2，/v2 路由删除
  - git rm 旧 HomePage / RequirementsLayout / DesignStreamViewer
  - grep 确认无残留引用
  - 不做 feature flag / parity / 灰度
  - 回滚方式：git revert
```

## 旧代码删除清单（阶段 3 用）

```
git rm src/pages/HomePage/HomePage.tsx
git rm src/pages/HomePage/HomePage.css
git rm -r src/components/RequirementsLayout/
git rm -r src/components/DesignStreamViewer/    # 确认无外部引用
# App.tsx 路由调整：
#   <Route path="/v2" element={<HomeV2 />} />     ← 删
#   <Route path="/"   element={<HomePage />} />   ← 改
#  →  <Route path="/" element={<HomeV2 />} />
```

阶段 3 提交前手动确认：
- `grep -r "HomePage\|RequirementsLayout\|DesignStreamViewer" src/` 仅命中要删的文件
- `npm run build` 通过
- `npm run lint` 通过

## Definition of Done（本期）

- [ ] dev 启动后访问 `/v2` 显示 dialog 模块空状态（居中输入框 + 引导）
- [ ] 输入并发送后，dialog 切到 active 状态，messages 流式更新
- [ ] 后端 coupling_estimate / blueprint_done / requirement_* 到达后对应卡片自动出现
- [ ] 4 个外层模块的 placeholder 都能从 store 读到自己 slice 数据
- [ ] tabs 内置至少 1 个 placeholder tab（preview）能根据 visibleWhen 显示
- [ ] 列宽手柄连续可拖（macOS 风格分界线，hover 高亮）
- [ ] 卡片高度手柄连续可拖
- [ ] 6 点手柄可拖换位（同列）+ 跨列移动
- [ ] 卡片 enter / exit 有 fade + scale 动画
- [ ] 拓扑 A↔B↔C 切换时 dialog 卡有 layout 过渡（如冲突则降级，写到 PR 描述）
- [ ] layout 持久化到 localStorage，刷新后保留
- [ ] localStorage 损坏时回退 default，不崩溃
- [ ] 旧 `/` 主页所有功能完全不变（手动 smoke）
- [ ] 单元测试：store actions 全覆盖、eventRouter 全覆盖
- [ ] `npm run build` / `npm run lint` 通过

## 风险与降级

| 风险 | 降级方案 |
|---|---|
| framer-motion `layout` prop 与 react-resizable-panels Panel 内部 ResizeObserver 测量冲突，拖手柄时动画抽搐 | 去掉 `layout` + `layoutId`，保留 enter/exit 动画，拓扑切换瞬时 |
| @dnd-kit 跨 PanelGroup 拖动 collision 检测失灵 | 跨列拖动只允许从 6 点手柄拖到目标列空白处 |
| layoutStore 增删模块时旧 localStorage 无新模块字段 | persist middleware 的 `migrate` 函数 fill 缺失项 |
| 后端 coupling_estimate / blueprint_done 事件结构变 | eventRouter 加 zod schema 校验，schema 不匹配丢弃 + warn，不写脏数据进 store |

## 不在本期做（明确排除）

- 任意模块的真实 UI（dialog 气泡、需求卡渲染、PreviewTab 真实图、复杂度可视化、TeamModule）
- 登录态 / 全局错误弹窗 UI 改造（沿用旧 AppContext）
- 响应式 / 窄屏适配（桌面优先，窄屏仅保证不崩）
- 完整 a11y / 键盘交互（仅基础 focus / aria-label）
- layout 服务器同步（仅 localStorage）
- 撤销 / 重做（拖错位置后 ctrl-z）
- 多会话并存的拓扑

## 加新模块的扩展演示（未来 team 模块）

```ts
// 1. 新建 modules/team/index.tsx
export const teamDescriptor: ModuleDescriptor = {
  id: 'team',
  title: '团队',
  Component: TeamModule,
  visibleWhen: (s) => s.team.ready,
  defaultColumn: 'right',
  defaultOrder: 3,
  defaultHeightWeight: 25,
};

// 2. modules/manifest.ts 加一行
export const MODULES = [
  dialogDescriptor,
  requirementsDescriptor,
  tabsDescriptor,
  couplingDescriptor,
  teamDescriptor,                       // ← 仅这一行变化
];

// 3. store/chatStreamStore.ts 加 team slice + actions
// 4. store/eventRouter.ts 加 onTeamReady → setTeam
```

零 HomeV2 / DashboardGrid / 其他模块改动。
