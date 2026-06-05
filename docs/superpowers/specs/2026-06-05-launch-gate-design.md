# LaunchGate 状态化长条 — 设计文档

- 日期: 2026-06-05
- 范围: `frontend`(staging `beta`)
- 涉及模块: `src/pages/HomeV2/modules/coupling`

## 背景

需求确认页(HomeV2)底部的"预估交付质量"卡片(`CouplingModule.tsx`)有一个"确认开始"按钮,点击后经 `useLaunchSequence` 启动执行 round。

现状的可点门槛只有 `disabled={!conversationId}`(`CouplingModule.tsx:242`)一道,且按钮整体只在 `coupling.ready` 后才随卡片出现。用户在按钮亮起前,无法看到"还差哪些就绪信号"。

经核对(前端 `eventRouter` + 后端 `chat_tasks.py`),staging 跑 parallel_chat 模式,chat-stream 事件真实顺序为:

```
coupling_estimate → coupling_done → team_estimate_start → role_estimate… → team_estimate_end → done
```

即**耦合估算在团队估算之前**。因此卡片(及本组件)在 `coupling.ready` 一出现时,真实就绪态恰好是「需求 √、质量评级 √、团队 ×(团队估算尚未到达)」,随后团队估算到达再补齐。这为"渐进满足 → 收缩亮起"的交互提供了天然时序基础。

## 目标

把"确认开始"按钮升级为一个状态化长条 `LaunchGate`:

- 条件未满足时,渲染为横向满宽长条,内含就绪 checklist(每项 √ / 未满足),灰色不可点。
- 三项条件全满足后,内容渐隐、长条从两端向中心收缩到原按钮宽度、亮起可点。

## 非目标(YAGNI)

- 不改 `coupling` 模块的 `visibleWhen`(保持 `coupling.ready`)。
- 不改卡片上半部(标题、评级 tooltip 表、进度条)。
- 不改 `handleConfirm` 的业务逻辑(tier C 拦截、余额 `getQuota`、`launch.run`)。
- 余额**不进** checklist —— 维持现状:点击后由 `getQuota` 不足时弹 `PricingModal`。
- 不引入第三方动画库。
- serial 模式(无 `coupling_estimate`)下卡片本就不出现,本组件随之不渲染,无需额外处理。

## 组件设计

### 边界

- 新建 `src/pages/HomeV2/modules/coupling/LaunchGate.tsx` + `LaunchGate.module.css`。
- **替换** `CouplingModule.tsx:238-251` 的 `confirmButtonWrapper` 整块为 `<LaunchGate onConfirm={handleConfirm} />`。
- `CouplingModule` 其余部分(`tabFooter` / `tabFooterHead` / `progressBody` / tier C modal / `PricingModal`)保持不变。

### Props

```ts
interface LaunchGateProps {
  onConfirm: () => void; // 传入现有 handleConfirm
}
```

`LaunchGate` 内部通过 `useChatStreamStore` 自行读取三项就绪状态,不由父组件透传,保持自洽。

### 三项就绪判据

| 项 | 满足判据 | store 字段 |
|---|---|---|
| 需求 | `requirements.items.length > 0` | `requirements.items` |
| 质量评级 | `coupling.ready === true` | `coupling.ready` |
| 团队 | `teamEstimate.roles.length > 0 \|\| !!teamEstimate.error` | `teamEstimate.roles` / `teamEstimate.error` |

`allReady = reqReady && couplingReady && teamReady`。

团队项判据包含 `error`:团队估算**失败也放行**,因为后端 `confirmTeam`(`backend/api/views.py`)在 `team_plan` 为空时有"通用工程师"兜底,团队对启动并非硬必要。不放行会让按钮永久卡死。

### 两种视觉态

- **未满足态(长条)**:`tabFooter` 宽度内的横向满宽长条,灰底、`cursor: not-allowed`、不可点。内含三个 chip:
  - 满足项:`✓ 需求` / `✓ 质量评级`,绿色对勾。
  - 未满足项:`⟳ 团队组建中…`,灰色 + 旋转 spinner。
- **满足态(按钮)**:`allReady` 为 true 时呈现原"确认开始"按钮(`couplingBtnIcon` + 文案 "确认开始"),高亮可点,`onClick={onConfirm}`。

### 动画

- 由单一 `allReady` 布尔切换根元素 className 驱动。
- 纯 CSS `transition`:chip 文字 `opacity` 先渐隐(~150ms),长条 `width` 从满宽收缩到按钮宽度(~350ms `ease-in-out`),按钮 `opacity` 渐显。
- 收缩方向:**居中收缩**(两端向中心)。
- 边界:若组件挂载时三项已全 √(团队恰好先到),初始即 `allReady`,直接呈按钮态(无入场动画或一次性快速收缩,实现时取简单者)。

### 可点条件收口

- 移除现状 `disabled={!conversationId}` 这道冗余卡口 —— `coupling.ready` 为真时 `conversationId` 必已就绪。亮起改由 `allReady` 驱动。
- `handleConfirm` 内现有的 `!projectId || !conversationId` 检查**保留**,作为点击时的兜底 `message.error`。

## 数据流

```
chat-stream SSE
  → eventRouter (onCouplingEstimate / onTeamEstimate* / onRequirement*)
  → chatStreamStore (coupling.ready / teamEstimate.roles / requirements.items)
  → LaunchGate 订阅三项 → 计算 allReady
  → allReady=false: 长条 checklist 态
  → allReady=true : 收缩动画 → 按钮态 → onClick=onConfirm(=handleConfirm)
```

## 测试

`LaunchGate.test.tsx`:

1. 三项组合矩阵 → 断言渲染长条态 vs 按钮态。
2. 团队 `error` 非空且 `roles.length === 0` → 团队项判为满足(`teamReady === true`)。
3. `allReady === true` → 暴露可点按钮,点击触发 `onConfirm`。
4. 未满足态 → 按钮不可点 / `onConfirm` 不被调用。

## 风险

- 团队估算事件丢失(既非成功 `roles>0` 也非 `error`)→ 团队项永不满足、按钮卡死。`error` 判据覆盖后端显式失败,但不覆盖事件静默丢失(同类脆弱模式见 memory `chat_stream_silent_skip`)。本期不加超时兜底;若后续出现卡死投诉,再考虑给 `teamReady` 加超时降级。
