# HomeV2 首屏空状态改造 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在 HomeV2 空状态的欢迎语与输入框之间加入五步流程条（含预计时间），输入框下方加入四张带截图占位的跨品类示例卡片，点击预填输入框。

**Architecture:** 全部改动收敛在 `src/pages/HomeV2/modules/dialog/` 内：两个新展示组件（`ProcessSteps`、`ExampleCards`）+ 两个静态数据模块（`processTimings.ts`、`exampleProjects.ts`），由 `DialogEmptyState.tsx` 组装。输入状态仍走既有 `onInputChange` prop（背后是 zustand store 的 `setInputValue`，`modules/dialog/index.tsx:21`），不动 store、不动 `DashboardGrid`、不动有会话后的 `Dialog.tsx`。

**Tech Stack:** React 19 + TypeScript、Tailwind CSS v4（`dark:` 变体经 `.dark` 类生效，`src/index.css:5`）、lucide-react ^0.554、vitest 2 + @testing-library/react（jsdom，配置见 `vitest.config.ts`）。

**Spec:** `docs/superpowers/specs/2026-07-08-homepage-empty-state-design.md`

## Global Constraints

- 仓库：`/Users/prayer/yiju/frontend`（独立 git 仓库，分支 aliyun）。每个 Bash 命令显式 `cd /Users/prayer/yiju/frontend`。
- 文案逐字使用（不得改写）：副标题「说出你的需求，AI 团队从需求到交付帮你做完」；输入框占位「描述你想做的项目，越具体越好…」；总耗时徽章「一般项目从说出需求到上线，约 2~4 小时」；引导小字「— 试试这些，点击即可开始 —」。
- 颜色一律用品牌 CSS 变量（`src/styles/variables.css`）：`--color-brand-primary`（#14c9c9 青色）家族与 `--color-brand-secondary-light`。**禁止引入 indigo/紫色**（视觉稿中的 indigo 是占位，正式实现随品牌色）。
- 不新增任何 npm 依赖。
- Commit 遵循 Conventional Commits；**禁止任何 AI 署名或 Co-authored-by 尾注**（用户全局规则）。
- 时间数字为占位值，集中在 `processTimings.ts`，文件头必须带校准 TODO 注释。
- 每个新文件顶部组件/接口需英文 docstring 风格注释（项目 Code Standards）。

---

### Task 1: 静态数据模块（processTimings + exampleProjects）

**Files:**
- Create: `src/pages/HomeV2/modules/dialog/processTimings.ts`
- Create: `src/pages/HomeV2/modules/dialog/exampleProjects.ts`
- Test: `src/pages/HomeV2/modules/dialog/exampleData.test.ts`

**Interfaces:**
- Consumes: 无（纯静态数据）。
- Produces: `PROCESS_STEPS: ProcessStepInfo[]`（5 项，字段 `title/note/time` 均 string）、`TOTAL_TIME_LABEL: string`、`EXAMPLE_PROJECTS: ExampleProject[]`（4 项）、`interface ExampleProject { id: string; emoji: string; title: string; category: string; features: string; estLabel: string; prefillText: string; screenshot?: string; fallbackGradient: string }`。Task 2/3 依赖这些确切名称。

- [ ] **Step 1: 写失败测试**

```ts
// src/pages/HomeV2/modules/dialog/exampleData.test.ts
import { describe, it, expect } from "vitest";
import { PROCESS_STEPS, TOTAL_TIME_LABEL } from "./processTimings";
import { EXAMPLE_PROJECTS } from "./exampleProjects";

describe("processTimings", () => {
  it("has exactly 5 steps with non-empty fields", () => {
    expect(PROCESS_STEPS).toHaveLength(5);
    for (const s of PROCESS_STEPS) {
      expect(s.title).toBeTruthy();
      expect(s.note).toBeTruthy();
      expect(s.time).toBeTruthy();
    }
  });

  it("total label matches approved copy", () => {
    expect(TOTAL_TIME_LABEL).toBe("一般项目从说出需求到上线，约 2~4 小时");
  });
});

describe("exampleProjects", () => {
  it("has 4 projects with unique ids", () => {
    expect(EXAMPLE_PROJECTS).toHaveLength(4);
    const ids = EXAMPLE_PROJECTS.map((p) => p.id);
    expect(new Set(ids).size).toBe(4);
  });

  it("prefill texts are sendable-quality (40-100 chars) and gradients valid", () => {
    for (const p of EXAMPLE_PROJECTS) {
      expect(p.prefillText.length).toBeGreaterThanOrEqual(40);
      expect(p.prefillText.length).toBeLessThanOrEqual(100);
      expect(p.fallbackGradient).toMatch(/linear-gradient/);
    }
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `cd /Users/prayer/yiju/frontend && npx vitest run src/pages/HomeV2/modules/dialog/exampleData.test.ts`
Expected: FAIL — Cannot find module './processTimings'

- [ ] **Step 3: 实现两个数据模块**

```ts
// src/pages/HomeV2/modules/dialog/processTimings.ts
/**
 * Static copy for the homepage process steps and time estimates.
 *
 * TODO(校准): 上线前用真实 round 数据的 P80 分位替换以下占位时间。
 * 口径保守：宁可报长做短，不可报短做长。
 */

export interface ProcessStepInfo {
  /** Step name shown under the icon. */
  title: string;
  /** One-line annotation under the title. */
  note: string;
  /** Estimated duration pill text. */
  time: string;
}

export const TOTAL_TIME_LABEL = "一般项目从说出需求到上线，约 2~4 小时";

export const PROCESS_STEPS: ProcessStepInfo[] = [
  { title: "说出需求", note: "一句话描述", time: "1 分钟" },
  { title: "明确需求", note: "AI 帮你补全细节", time: "5-10 分钟" },
  { title: "团队工作", note: "多智能体协作", time: "1~3 小时" },
  { title: "自动验收", note: "不达标自动返工", time: "含在工作中" },
  { title: "交付上线", note: "可直接访问", time: "即时" },
];
```

```ts
// src/pages/HomeV2/modules/dialog/exampleProjects.ts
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
```

- [ ] **Step 4: 跑测试确认通过**

Run: `cd /Users/prayer/yiju/frontend && npx vitest run src/pages/HomeV2/modules/dialog/exampleData.test.ts`
Expected: PASS（4 tests）

- [ ] **Step 5: Commit**

```bash
cd /Users/prayer/yiju/frontend && git add src/pages/HomeV2/modules/dialog/processTimings.ts src/pages/HomeV2/modules/dialog/exampleProjects.ts src/pages/HomeV2/modules/dialog/exampleData.test.ts && git commit -m "feat(home): add process timing and example project data modules"
```

---

### Task 2: ProcessSteps 组件

**Files:**
- Create: `src/pages/HomeV2/modules/dialog/ProcessSteps.tsx`
- Test: `src/pages/HomeV2/modules/dialog/ProcessSteps.test.tsx`

**Interfaces:**
- Consumes: `PROCESS_STEPS`、`TOTAL_TIME_LABEL`（Task 1，来源 `./processTimings`）。
- Produces: `export function ProcessSteps(): JSX.Element` — 无 props。Task 4 以 `<ProcessSteps />` 使用。

- [ ] **Step 1: 写失败测试**

```tsx
// src/pages/HomeV2/modules/dialog/ProcessSteps.test.tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ProcessSteps } from "./ProcessSteps";

describe("ProcessSteps", () => {
  it("renders all 5 step titles", () => {
    render(<ProcessSteps />);
    for (const title of ["说出需求", "明确需求", "团队工作", "自动验收", "交付上线"]) {
      expect(screen.getByText(title)).toBeInTheDocument();
    }
  });

  it("renders the total time badge", () => {
    render(<ProcessSteps />);
    expect(
      screen.getByText("一般项目从说出需求到上线，约 2~4 小时"),
    ).toBeInTheDocument();
  });

  it("renders per-step notes and times", () => {
    render(<ProcessSteps />);
    expect(screen.getByText("不达标自动返工")).toBeInTheDocument();
    expect(screen.getByText("1~3 小时")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `cd /Users/prayer/yiju/frontend && npx vitest run src/pages/HomeV2/modules/dialog/ProcessSteps.test.tsx`
Expected: FAIL — Cannot find module './ProcessSteps'

- [ ] **Step 3: 实现组件**

```tsx
// src/pages/HomeV2/modules/dialog/ProcessSteps.tsx
import { Fragment } from "react";
import {
  MessageCircle,
  Target,
  Bot,
  CheckCircle2,
  Rocket,
  ArrowRight,
  Clock,
  type LucideIcon,
} from "lucide-react";
import { PROCESS_STEPS, TOTAL_TIME_LABEL } from "./processTimings";

/** Icons matched by index to PROCESS_STEPS entries. */
const STEP_ICONS: LucideIcon[] = [MessageCircle, Target, Bot, CheckCircle2, Rocket];

/**
 * Horizontal five-step process strip with a total-time badge.
 * Pure presentational; copy and timings come from processTimings.ts.
 */
export function ProcessSteps() {
  return (
    <div className="mb-8 flex w-full flex-col items-center gap-5" data-testid="process-steps">
      <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-brand-primary-lighter)] bg-[var(--color-brand-primary-lightest)] px-4 py-1.5 text-[13px] font-medium text-[var(--color-brand-primary-active)] dark:bg-transparent dark:text-[var(--color-brand-primary-light)]">
        <Clock size={14} />
        {TOTAL_TIME_LABEL}
      </div>
      <div className="flex max-w-full items-start justify-start gap-2 overflow-x-auto px-2 [scrollbar-width:none] md:justify-center">
        {PROCESS_STEPS.map((step, i) => {
          const Icon = STEP_ICONS[i];
          return (
            <Fragment key={step.title}>
              {i > 0 && (
                <ArrowRight
                  size={18}
                  className="mt-4 shrink-0 text-[var(--color-brand-primary-lighter)]"
                  aria-hidden
                />
              )}
              <div className="flex w-24 shrink-0 flex-col items-center text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--color-brand-primary-lighter)] bg-[var(--color-brand-primary-lightest)] shadow-sm dark:bg-transparent">
                  <Icon size={26} className="text-[var(--color-brand-primary)]" />
                </div>
                <div className="mt-2 text-[13px] font-medium">{step.title}</div>
                <div className="mt-0.5 text-[11px] text-[var(--color-brand-secondary-light)]">
                  {step.note}
                </div>
                <div className="mt-1 rounded-full bg-[var(--color-brand-primary-lightest)] px-2 text-[11px] text-[var(--color-brand-primary-active)] dark:bg-transparent dark:text-[var(--color-brand-primary-light)]">
                  {step.time}
                </div>
              </div>
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `cd /Users/prayer/yiju/frontend && npx vitest run src/pages/HomeV2/modules/dialog/ProcessSteps.test.tsx`
Expected: PASS（3 tests）

- [ ] **Step 5: Commit**

```bash
cd /Users/prayer/yiju/frontend && git add src/pages/HomeV2/modules/dialog/ProcessSteps.tsx src/pages/HomeV2/modules/dialog/ProcessSteps.test.tsx && git commit -m "feat(home): add ProcessSteps strip with time estimates"
```

---

### Task 3: ExampleCards 组件

**Files:**
- Create: `src/pages/HomeV2/modules/dialog/ExampleCards.tsx`
- Test: `src/pages/HomeV2/modules/dialog/ExampleCards.test.tsx`

**Interfaces:**
- Consumes: `EXAMPLE_PROJECTS`（Task 1，来源 `./exampleProjects`）。
- Produces: `export function ExampleCards(props: { onSelect: (prefillText: string) => void }): JSX.Element`。每张卡 `data-testid` 为 `example-card-<id>`。Task 4 以 `<ExampleCards onSelect={...} />` 使用。

- [ ] **Step 1: 写失败测试**

```tsx
// src/pages/HomeV2/modules/dialog/ExampleCards.test.tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ExampleCards } from "./ExampleCards";

describe("ExampleCards", () => {
  it("renders 4 example cards with hint label", () => {
    render(<ExampleCards onSelect={() => {}} />);
    expect(screen.getAllByRole("button")).toHaveLength(4);
    expect(screen.getByText("— 试试这些，点击即可开始 —")).toBeInTheDocument();
    expect(screen.getByText(/咖啡店官网/)).toBeInTheDocument();
  });

  it("click passes full prefill text to onSelect", () => {
    const onSelect = vi.fn();
    render(<ExampleCards onSelect={onSelect} />);
    fireEvent.click(screen.getByTestId("example-card-coffee-shop"));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(expect.stringContaining("咖啡店官网"));
  });

  it("renders gradient fallback when screenshot is absent", () => {
    render(<ExampleCards onSelect={() => {}} />);
    const card = screen.getByTestId("example-card-coffee-shop");
    const shot = card.querySelector("div");
    expect(shot?.getAttribute("style")).toContain("linear-gradient");
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `cd /Users/prayer/yiju/frontend && npx vitest run src/pages/HomeV2/modules/dialog/ExampleCards.test.tsx`
Expected: FAIL — Cannot find module './ExampleCards'

- [ ] **Step 3: 实现组件**

```tsx
// src/pages/HomeV2/modules/dialog/ExampleCards.tsx
import { EXAMPLE_PROJECTS } from "./exampleProjects";

interface ExampleCardsProps {
  /** Called with the example's full prefill text when a card is clicked. */
  onSelect: (prefillText: string) => void;
}

/**
 * Four cross-category example project cards under the homepage input.
 * Clicking a card prefills the chat input (no auto-send, no network call).
 */
export function ExampleCards({ onSelect }: ExampleCardsProps) {
  return (
    <div className="mt-6 flex flex-col items-center gap-3">
      <div className="text-xs tracking-wider text-[var(--color-brand-secondary-light)]">
        — 试试这些，点击即可开始 —
      </div>
      <div className="grid grid-cols-2 gap-3.5 md:flex md:flex-wrap md:justify-center">
        {EXAMPLE_PROJECTS.map((p) => (
          <button
            key={p.id}
            type="button"
            data-testid={`example-card-${p.id}`}
            onClick={() => onSelect(p.prefillText)}
            className="w-[150px] overflow-hidden rounded-xl border border-[#e5e5ee] bg-white text-left transition-all hover:-translate-y-0.5 hover:shadow-lg dark:border-[#32374f] dark:bg-transparent"
          >
            <div
              className="relative h-[92px]"
              style={p.screenshot ? undefined : { background: p.fallbackGradient }}
            >
              {p.screenshot && (
                <img
                  src={p.screenshot}
                  alt={p.title}
                  className="h-full w-full object-cover"
                />
              )}
              <span className="absolute bottom-1.5 left-2 rounded-full bg-black/45 px-2 py-0.5 text-[10px] text-white">
                {p.category}
              </span>
              <span className="absolute bottom-1.5 right-2 rounded-full bg-black/45 px-2 py-0.5 text-[10px] text-white">
                ⏱ {p.estLabel}
              </span>
            </div>
            <div className="px-2.5 pb-2.5 pt-2">
              <div className="text-[13px] font-semibold">
                {p.emoji} {p.title}
              </div>
              <div className="text-[11px] text-[var(--color-brand-secondary-light)]">
                {p.features}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `cd /Users/prayer/yiju/frontend && npx vitest run src/pages/HomeV2/modules/dialog/ExampleCards.test.tsx`
Expected: PASS（3 tests）

- [ ] **Step 5: Commit**

```bash
cd /Users/prayer/yiju/frontend && git add src/pages/HomeV2/modules/dialog/ExampleCards.tsx src/pages/HomeV2/modules/dialog/ExampleCards.test.tsx && git commit -m "feat(home): add ExampleCards with prefill-on-click"
```

---

### Task 4: DialogEmptyState 集成与文案升级

**Files:**
- Modify: `src/pages/HomeV2/modules/dialog/DialogEmptyState.tsx`（现文件 156 行）
- Test: `src/pages/HomeV2/modules/dialog/DialogEmptyState.test.tsx`

**Interfaces:**
- Consumes: `<ProcessSteps />`（Task 2）、`<ExampleCards onSelect={(text: string) => void} />`（Task 3）；既有 props `inputValue?: string`、`onInputChange?: (value: string) => void`（`DialogEmptyState.tsx:9-10`，不改签名）。
- Produces: 无新导出；`DialogEmptyState` 对外签名不变，`modules/dialog/index.tsx:80-89` 的调用无需改动。

- [ ] **Step 1: 写失败测试**

```tsx
// src/pages/HomeV2/modules/dialog/DialogEmptyState.test.tsx
import { describe, it, expect, vi } from "vitest";
import { useState } from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { DialogEmptyState } from "./DialogEmptyState";

vi.mock("@/hooks/useUserProfile", () => ({
  useUserProfile: () => null,
}));
vi.mock("@/components", () => ({
  MagicCard: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  RainbowButton: ({
    children,
    ...rest
  }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button {...rest}>{children}</button>
  ),
}));
vi.mock("@/components/FileUpload/FileUpload", () => ({
  default: () => null,
}));

function Harness() {
  const [value, setValue] = useState("");
  return <DialogEmptyState inputValue={value} onInputChange={setValue} />;
}

describe("DialogEmptyState", () => {
  it("renders value proposition, steps and example cards", () => {
    render(<Harness />);
    expect(
      screen.getByText("说出你的需求，AI 团队从需求到交付帮你做完"),
    ).toBeInTheDocument();
    expect(screen.getByTestId("process-steps")).toBeInTheDocument();
    expect(screen.getByTestId("example-card-coffee-shop")).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText("描述你想做的项目，越具体越好…"),
    ).toBeInTheDocument();
  });

  it("clicking an example card prefills and focuses the textarea", async () => {
    render(<Harness />);
    fireEvent.click(screen.getByTestId("example-card-coffee-shop"));
    const textarea = screen.getByPlaceholderText(
      "描述你想做的项目，越具体越好…",
    ) as HTMLTextAreaElement;
    await waitFor(() => expect(textarea.value).toContain("咖啡店官网"));
    await waitFor(() => expect(document.activeElement).toBe(textarea));
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `cd /Users/prayer/yiju/frontend && npx vitest run src/pages/HomeV2/modules/dialog/DialogEmptyState.test.tsx`
Expected: FAIL — 找不到文案「说出你的需求…」（现文案是「今天需要我帮你做点什么吗？」，`DialogEmptyState.tsx:64`）

- [ ] **Step 3: 修改 DialogEmptyState**

对 `DialogEmptyState.tsx` 做四处修改（其余不动）：

3a. 顶部新增 import（在第 6 行 `useUserProfile` import 之后）：

```tsx
import { ProcessSteps } from "./ProcessSteps";
import { ExampleCards } from "./ExampleCards";
```

3b. 组件内新增预填处理（放在 `handleKeyDown` 定义之后、`hasFiles` 之前）：

```tsx
  const handleSelectExample = (text: string) => {
    onInputChange?.(text);
    // Focus after the controlled value re-renders; cursor to end.
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  };
```

3c. 副标题替换（第 64 行）：

```tsx
        <p className="welcome-message__subtitle">
          说出你的需求，AI 团队从需求到交付帮你做完
        </p>
```

并在 `welcome-message` div 的闭合标签之后、`input-container` div 之前插入：

```tsx
      <ProcessSteps />
```

3d. textarea 占位符替换（第 109 行）：

```tsx
                placeholder="描述你想做的项目，越具体越好…"
```

并在 `input-container` div 的闭合标签之后、`{showFileUpload && ...}` 之前插入：

```tsx
      <ExampleCards onSelect={handleSelectExample} />
```

3e. 外层容器（第 48-56 行的根 div）的 `paddingTop: "15vh"` 改为 `paddingTop: "8vh"`，并追加 `overflowY: "auto"`、`paddingBottom: "24px"`——新增内容后 15vh 顶距在笔记本高度会溢出。

- [ ] **Step 4: 跑测试确认通过**

Run: `cd /Users/prayer/yiju/frontend && npx vitest run src/pages/HomeV2/modules/dialog/DialogEmptyState.test.tsx`
Expected: PASS（2 tests）

- [ ] **Step 5: 全量 dialog 模块测试防回归**

Run: `cd /Users/prayer/yiju/frontend && npx vitest run src/pages/HomeV2/`
Expected: 全部 PASS（含既有 ModuleErrorBoundary、useDeferredVisibility 等）

- [ ] **Step 6: Commit**

```bash
cd /Users/prayer/yiju/frontend && git add src/pages/HomeV2/modules/dialog/DialogEmptyState.tsx src/pages/HomeV2/modules/dialog/DialogEmptyState.test.tsx && git commit -m "feat(home): integrate process steps and example cards into empty state"
```

---

### Task 5: 全量验证与真机检查

**Files:**
- 无新文件；只运行验证。

**Interfaces:**
- Consumes: Task 1-4 全部产物。
- Produces: 可部署的通过态。

- [ ] **Step 1: 全量测试**

Run: `cd /Users/prayer/yiju/frontend && npm test`
Expected: 全部 PASS，无新增失败

- [ ] **Step 2: 类型检查**

Run: `cd /Users/prayer/yiju/frontend && npx tsc --noEmit 2>&1 | head -20`
Expected: 无输出（0 错误）

- [ ] **Step 3: Lint**

Run: `cd /Users/prayer/yiju/frontend && npm run lint`
Expected: 0 errors（既有 warning 不算回归）

- [ ] **Step 4: 生产构建**

Run: `cd /Users/prayer/yiju/frontend && npm run build`
Expected: build 成功，无类型错误

- [ ] **Step 5: 真机目检（dev server）**

Run: `cd /Users/prayer/yiju/frontend && npm run dev`
检查项：① 首屏出现五步条 + 总耗时徽章 + 四卡；② 点击「咖啡店官网」卡，输入框被预填且获得焦点、光标在末尾；③ 手动编辑后点另一张卡，内容被覆盖（预期行为）；④ 发送按钮在预填后变为可用（`disabled` 依赖 `inputValue?.trim()`，`DialogEmptyState.tsx:135`）；⑤ 切暗色模式无白底穿帮；⑥ 窗口缩窄到 <768px：步骤条横向可滚动、卡片 2×2。
Expected: 全部符合

- [ ] **Step 6: 汇报**

向用户汇报验证结果。**部署（OSS sync + bit/ones 双 CDN 刷新）需用户明确同意后才执行**，不在本计划内自动进行；部署后用 test-e2e skill 对生产首页回归（spec §8：登录前可见性 + 点卡预填 + 发送链路）。

---

## 计划外事项（与本计划并行/后续）

1. **截图资产**：自产 4 个示例项目成品并截图为 `public/examples/{coffee-shop,inventory-system,sales-dashboard,quote-calculator}.webp`，然后给 `EXAMPLE_PROJECTS` 各项补 `screenshot: "/examples/<id>.webp"`。未就绪不阻塞上线（渐变占位兜底）。
2. **时间校准**：上线前拉真实 round 数据 P80 更新 `processTimings.ts`（spec §4 上线闸门）。
3. 后续项见 spec §10（阶段点亮、Coupling Estimator、GuidanceModal 持久化等）。
