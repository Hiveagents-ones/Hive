# LaunchGate 状态化长条 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 HomeV2「预估交付质量」卡片的「确认开始」按钮升级为状态化长条:三项就绪条件(需求/质量评级/团队)未满足时渲染横向 checklist 长条且不可点,全满足后收缩成按钮并亮起可点。

**Architecture:** 新建自洽组件 `LaunchGate`(自行订阅 `chatStreamStore` 三项状态),替换 `CouplingModule` 中的按钮区(`confirmButtonWrapper`)。两态(长条 / 按钮)常驻 DOM,靠单一 `allReady` 布尔切 className,用纯 CSS `transition`(width + opacity)做居中收缩与渐隐。`handleConfirm` 业务逻辑不变,作为 `onConfirm` 透传。

**Tech Stack:** React + TypeScript + Vite,Zustand(`useChatStreamStore`),CSS Modules,vitest + @testing-library/react(jsdom + jest-dom 全局 setup 见 `src/test/setup.ts`)。

设计依据:`docs/superpowers/specs/2026-06-05-launch-gate-design.md`。

---

## File Structure

- **Create** `src/pages/HomeV2/modules/coupling/LaunchGate.tsx` — 状态化长条组件,读三项 store 状态,渲染长条/按钮态。
- **Create** `src/pages/HomeV2/modules/coupling/LaunchGate.module.css` — 长条与按钮态样式 + 收缩动画。
- **Create** `src/pages/HomeV2/modules/coupling/LaunchGate.test.tsx` — 组件单测。
- **Modify** `src/pages/HomeV2/modules/coupling/CouplingModule.tsx` — 用 `<LaunchGate>` 替换 `confirmButtonWrapper`(238-251),调整 import。

就绪判据(组件内,来源 `chatStreamStore.types.ts`):

| 项 | 判据 |
|---|---|
| 需求 | `requirements.items.length > 0` |
| 质量评级 | `coupling.ready` |
| 团队 | `teamEstimate.roles.length > 0 \|\| !!teamEstimate.error` |

`allReady = 三项 &&`。团队 `error` 也算满足(后端 `confirmTeam` 有"通用工程师"兜底,不放行会卡死)。

---

### Task 1: LaunchGate 组件(TDD)

**Files:**
- Test: `src/pages/HomeV2/modules/coupling/LaunchGate.test.tsx`
- Create: `src/pages/HomeV2/modules/coupling/LaunchGate.tsx`
- Create: `src/pages/HomeV2/modules/coupling/LaunchGate.module.css`

- [ ] **Step 1: Write the failing test**

写 `src/pages/HomeV2/modules/coupling/LaunchGate.test.tsx`:

```tsx
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import LaunchGate from "./LaunchGate";
import { useChatStreamStore } from "../../store/chatStreamStore";
import { INITIAL_STATE } from "../../store/chatStreamStore.types";

vi.mock("@/assets/coupling_btn_icon.png", () => ({ default: "icon.png" }));

const aRequirement = {
  id: "1",
  content: "r",
  type: "requirement",
  isImplicit: false,
  deliveryStandards: [] as string[],
};

describe("LaunchGate", () => {
  beforeEach(() => {
    useChatStreamStore.setState({ ...INITIAL_STATE }, true);
  });

  const setReqAndCoupling = () =>
    useChatStreamStore.setState({
      requirements: { ...INITIAL_STATE.requirements, items: [aRequirement] },
      coupling: { ...INITIAL_STATE.coupling, ready: true },
    });

  it("disables confirm when team is still pending", () => {
    setReqAndCoupling(); // team roles empty, no error → pending
    render(<LaunchGate onConfirm={vi.fn()} />);
    expect(screen.getByTestId("launch-confirm")).toBeDisabled();
  });

  it("enables confirm when all three are ready", () => {
    setReqAndCoupling();
    useChatStreamStore.setState({
      teamEstimate: { isEstimating: false, roles: [{ name: "Eng", brief: "", assignedRequirementIds: [] }], error: "" },
    });
    render(<LaunchGate onConfirm={vi.fn()} />);
    expect(screen.getByTestId("launch-confirm")).toBeEnabled();
  });

  it("treats team estimate error as satisfied", () => {
    setReqAndCoupling();
    useChatStreamStore.setState({
      teamEstimate: { isEstimating: false, roles: [], error: "estimate failed" },
    });
    render(<LaunchGate onConfirm={vi.fn()} />);
    expect(screen.getByTestId("launch-confirm")).toBeEnabled();
  });

  it("calls onConfirm when the enabled button is clicked", () => {
    const onConfirm = vi.fn();
    setReqAndCoupling();
    useChatStreamStore.setState({
      teamEstimate: { isEstimating: false, roles: [{ name: "Eng", brief: "", assignedRequirementIds: [] }], error: "" },
    });
    render(<LaunchGate onConfirm={onConfirm} />);
    fireEvent.click(screen.getByTestId("launch-confirm"));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("does not call onConfirm when the disabled button is clicked", () => {
    const onConfirm = vi.fn();
    setReqAndCoupling(); // team pending → disabled
    render(<LaunchGate onConfirm={onConfirm} />);
    fireEvent.click(screen.getByTestId("launch-confirm"));
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd /Users/prayer/yiju/yisui-staging/frontend && npx vitest run src/pages/HomeV2/modules/coupling/LaunchGate.test.tsx`
Expected: FAIL —— `Failed to resolve import "./LaunchGate"`(组件还不存在)。

- [ ] **Step 3: Write the component**

写 `src/pages/HomeV2/modules/coupling/LaunchGate.tsx`:

```tsx
import { useChatStreamStore } from "../../store/chatStreamStore";
import couplingBtnIcon from "@/assets/coupling_btn_icon.png";
import styles from "./LaunchGate.module.css";

interface LaunchGateProps {
  onConfirm: () => void;
}

interface ChecklistItem {
  key: string;
  label: string;
  ready: boolean;
}

/**
 * LaunchGate - readiness gate for the "确认开始" action.
 *
 * Renders a full-width checklist bar while any of the three readiness
 * signals (requirements / quality tier / team) is unmet, then collapses
 * to the original confirm button once all are satisfied.
 *
 * Mounted only inside CouplingModule, which itself appears after
 * ``coupling.ready`` — so the quality item is satisfied on first paint and
 * the team item is the one that typically transitions pending → ready.
 */
export default function LaunchGate({ onConfirm }: LaunchGateProps) {
  const reqReady = useChatStreamStore((s) => s.requirements.items.length > 0);
  const couplingReady = useChatStreamStore((s) => s.coupling.ready);
  // Team estimate error also counts as satisfied: backend confirmTeam falls
  // back to a single "通用工程师" when team_plan is empty, so a failed
  // estimate must not permanently block launch.
  const teamReady = useChatStreamStore(
    (s) => s.teamEstimate.roles.length > 0 || !!s.teamEstimate.error,
  );

  const items: ChecklistItem[] = [
    { key: "req", label: "需求", ready: reqReady },
    { key: "coupling", label: "质量评级", ready: couplingReady },
    { key: "team", label: "团队", ready: teamReady },
  ];
  const allReady = reqReady && couplingReady && teamReady;

  return (
    <div className={styles.launchGate}>
      <div className={`${styles.bar} ${allReady ? styles.barReady : ""}`}>
        <div className={styles.checklist} aria-hidden={allReady}>
          {items.map((it) => (
            <span
              key={it.key}
              className={`${styles.chip} ${it.ready ? styles.chipReady : styles.chipPending}`}
            >
              {it.ready ? (
                <span className={styles.chipCheck}>✓</span>
              ) : (
                <span className={styles.spinner} />
              )}
              {it.ready ? it.label : `${it.label}组建中…`}
            </span>
          ))}
        </div>
        <button
          type="button"
          className={styles.confirmButton}
          onClick={onConfirm}
          disabled={!allReady}
          aria-hidden={!allReady}
          data-testid="launch-confirm"
        >
          <img src={couplingBtnIcon} alt="" className={styles.confirmButtonIcon} />
          确认开始
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Write the styles**

写 `src/pages/HomeV2/modules/coupling/LaunchGate.module.css`:

```css
.launchGate {
  display: flex;
  align-items: center;
  justify-content: center; /* 居中收缩:bar 缩窄时停在中央 */
  margin-top: 32px;
}

.bar {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 40px;
  border-radius: 10px;
  background-color: var(--color-fill-secondary, #f0f1f3);
  cursor: not-allowed;
  overflow: hidden;
  transition: width 350ms ease-in-out, background-color 350ms ease-in-out;
}

.barReady {
  width: 140px; /* 与原 confirmButton 宽度一致 */
  background-color: var(--color-brand-primary);
  cursor: default;
}

.checklist {
  display: flex;
  align-items: center;
  gap: 16px;
  opacity: 1;
  transition: opacity 150ms ease;
}

.barReady .checklist {
  opacity: 0;
  pointer-events: none;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  white-space: nowrap;
}

.chipReady {
  color: var(--color-success, #3cbc80);
}

.chipPending {
  color: var(--color-text-tertiary, #99a1b0);
}

.chipCheck {
  font-weight: 700;
}

.spinner {
  width: 12px;
  height: 12px;
  border: 2px solid currentColor;
  border-top-color: transparent;
  border-radius: 50%;
  animation: launchGateSpin 0.8s linear infinite;
}

@keyframes launchGateSpin {
  to {
    transform: rotate(360deg);
  }
}

.confirmButton {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 140px;
  height: 40px;
  border-radius: 10px;
  background-color: var(--color-brand-primary);
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  border: none;
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transition: opacity 200ms ease 150ms; /* 渐显晚于收缩起步 */
}

.barReady .confirmButton {
  opacity: 1;
  pointer-events: auto;
}

.confirmButton:disabled {
  cursor: not-allowed;
}

.confirmButtonIcon {
  width: 14px;
  height: 14px;
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `cd /Users/prayer/yiju/yisui-staging/frontend && npx vitest run src/pages/HomeV2/modules/coupling/LaunchGate.test.tsx`
Expected: PASS(5 个用例全绿)。

- [ ] **Step 6: Commit**

```bash
cd /Users/prayer/yiju/yisui-staging/frontend
git add src/pages/HomeV2/modules/coupling/LaunchGate.tsx src/pages/HomeV2/modules/coupling/LaunchGate.module.css src/pages/HomeV2/modules/coupling/LaunchGate.test.tsx
git commit -m "feat(coupling): add LaunchGate readiness-bar component"
```

---

### Task 2: 接入 CouplingModule

**Files:**
- Modify: `src/pages/HomeV2/modules/coupling/CouplingModule.tsx`

- [ ] **Step 1: 调整 import**

在 `CouplingModule.tsx` 顶部:

把
```tsx
import { Button, message } from "antd";
```
改为
```tsx
import { message } from "antd";
```

删除这一行(图标移交 LaunchGate 使用):
```tsx
import couplingBtnIcon from "@/assets/coupling_btn_icon.png";
```

在 `import styles from "./CouplingModule.module.css";` 之后新增:
```tsx
import LaunchGate from "./LaunchGate";
```

注意:`couplingModalIcon` 的 import 保留(tier C modal 仍用);`message`、`tier`、`projectId`、`conversationId`、`storeMessages` 等保留(`handleConfirm` 内仍用)。

- [ ] **Step 2: 替换按钮区**

把 `CouplingModule.tsx` 现有的 `confirmButtonWrapper` 整块(原 238-251 行):

```tsx
      <div className={styles.confirmButtonWrapper}>
        <Button
          className={styles.confirmButton}
          onClick={handleConfirm}
          disabled={!conversationId}
        >
          <img
            src={couplingBtnIcon}
            alt="icon"
            className={styles.confirmButtonIcon}
          />
          确认开始
        </Button>
      </div>
```

替换为:

```tsx
      <LaunchGate onConfirm={handleConfirm} />
```

`handleConfirm` 函数体保持不变(其内 `!projectId || !conversationId` 检查作为点击兜底保留)。

- [ ] **Step 3: 类型检查**

Run: `cd /Users/prayer/yiju/yisui-staging/frontend && npx tsc --noEmit 2>&1 | head -20`
Expected: 无新增报错(尤其无 `Button` / `couplingBtnIcon` unused 或 missing 报错)。

- [ ] **Step 4: Lint**

Run: `cd /Users/prayer/yiju/yisui-staging/frontend && npm run lint 2>&1 | head -20`
Expected: 无新增 error(`Button`、`couplingBtnIcon` 已不再 import,不应出现 unused 报错)。

- [ ] **Step 5: 跑相关测试**

Run: `cd /Users/prayer/yiju/yisui-staging/frontend && npx vitest run src/pages/HomeV2/modules/coupling/`
Expected: PASS。

- [ ] **Step 6: Commit**

```bash
cd /Users/prayer/yiju/yisui-staging/frontend
git add src/pages/HomeV2/modules/coupling/CouplingModule.tsx
git commit -m "feat(coupling): wire LaunchGate into CouplingModule footer"
```

---

## 验证(可选,人工)

```bash
cd /Users/prayer/yiju/yisui-staging/frontend && npm run dev
```

在需求确认页发出一轮需求,观察:`coupling_estimate` 到达后底部出现长条,显示「✓需求 ✓质量评级 ⟳团队组建中…」;`role_estimate` 到达后收缩成「确认开始」按钮并亮起可点。
