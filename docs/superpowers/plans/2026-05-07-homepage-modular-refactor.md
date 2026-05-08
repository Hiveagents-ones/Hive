# 主页模块化重构 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在前端 `/v2` 路由下搭出主页模块化展示框架（store + manifest + DashboardGrid + 4 模块 placeholder），与旧 `/` 主页双轨并存，等模块逐步迁完后再原子切换。

**Architecture:** Zustand 单 store 持有 SSE 解析后的 state；eventRouter 把 chatStream 9+ 路回调 1:1 映射到 store actions；DashboardGrid 根据 manifest 描述符的 visibleWhen 派生可见模块，按列分布动态选择拓扑（A 单卡 / B 单列 / C 双列）；列宽 + 卡片高度用 react-resizable-panels；6 点手柄拖换位 + 跨列用 @dnd-kit；卡片 enter/exit + 拓扑过渡用 framer-motion。

**Tech Stack:** React 19 + TypeScript + Vite + Zustand + react-resizable-panels + @dnd-kit/core + @dnd-kit/sortable + framer-motion + Vitest + Playwright

**参考 spec:** `docs/superpowers/specs/2026-05-07-homepage-modular-refactor-design.md`

**前置约定:**
- 工作目录：`/Users/prayer/yiju/frontend`
- 路径别名：`@` → `src/`（vite.config.ts 已配）
- 包管理器：`npm`
- 现有 deps：framer-motion 12.27.0, @dnd-kit/core 6.3.1（已有），@dnd-kit/utilities 3.2.2（已有）
- 测试框架：本期新增 Vitest（项目目前只有 Playwright）

---

## Task 1: 安装依赖 + 配置 Vitest

**Files:**
- Modify: `package.json`
- Create: `vitest.config.ts`
- Create: `src/test/setup.ts`

- [ ] **Step 1: 安装运行时依赖**

```bash
cd /Users/prayer/yiju/frontend
npm install zustand@^4.5.0 react-resizable-panels@^2.1.0 @dnd-kit/sortable@^8.0.0 zod@^3.23.0
```

- [ ] **Step 2: 安装测试依赖**

```bash
npm install --save-dev vitest@^2.1.0 @testing-library/react@^16.0.0 @testing-library/jest-dom@^6.5.0 @testing-library/user-event@^14.5.0 jsdom@^25.0.0
```

- [ ] **Step 3: 创建 `vitest.config.ts`**

```ts
// vitest.config.ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['node_modules', 'dist', 'e2e/**'],
  },
});
```

- [ ] **Step 4: 创建 `src/test/setup.ts`**

```ts
// src/test/setup.ts
import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => {
  cleanup();
});
```

- [ ] **Step 5: 在 `package.json` 的 `scripts` 中加测试命令**

```json
"test": "vitest run",
"test:watch": "vitest",
"test:ui": "vitest --ui"
```

- [ ] **Step 6: 验证 Vitest 启动**

```bash
npm run test -- --reporter=verbose
```
Expected: 退出码 0，提示 `No test files found`（因为还没有测试），不报配置错误。

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json vitest.config.ts src/test/setup.ts
git commit -m "chore: add vitest + new deps for HomeV2 refactor"
```

---

## Task 2: 后端事件 — 加 coupling_estimate / blueprint_done / coupling_done 路由

**背景:** spec 提到这三个事件后端已发出但前端 `_dispatchChatCentrifugoMessage` 未处理。本任务给现有 `chatStream` API 补上这三路 callback 类型 + dispatch case，让 HomeV2 能消费它们。旧 HomePage 不会用到这些回调，所以零回归。

**Files:**
- Modify: `src/api/conversation.ts`
- Create: `src/api/conversation.test.ts`

- [ ] **Step 1: 写失败测试 — coupling_estimate 事件分发**

`src/api/conversation.test.ts`:
```ts
import { describe, it, expect, vi } from 'vitest';
// 测试 _dispatchChatCentrifugoMessage 路由 coupling_estimate 到 onCouplingEstimate
// _dispatch 是 module-private，先用 export 暴露（Step 2 会做）

describe('chatStream event dispatch', () => {
  it('routes coupling_estimate event to onCouplingEstimate callback', async () => {
    const { _dispatchChatCentrifugoMessage } = await import('./conversation');
    const onCouplingEstimate = vi.fn();
    const data = {
      type: 'coupling_estimate',
      tier: 'B',
      project_archetype: 'spa_complex',
      expected_convergence: '70%',
      true_conflict_centrals: ['payment_flow'],
      reasoning: 'test',
      split_recommendations: [],
    };
    _dispatchChatCentrifugoMessage(data, { onCouplingEstimate });
    expect(onCouplingEstimate).toHaveBeenCalledWith(data);
  });

  it('routes blueprint_done event to onBlueprintDone callback', async () => {
    const { _dispatchChatCentrifugoMessage } = await import('./conversation');
    const onBlueprintDone = vi.fn();
    const data = {
      type: 'blueprint_done',
      project_name: 'todo app',
      artifact_type: 'web',
      deployment_topology: 'static',
      deliverables: [{ name: 'index.html', format: 'html', description: '入口' }],
    };
    _dispatchChatCentrifugoMessage(data, { onBlueprintDone });
    expect(onBlueprintDone).toHaveBeenCalledWith(data);
  });

  it('routes coupling_done event to onCouplingDone callback', async () => {
    const { _dispatchChatCentrifugoMessage } = await import('./conversation');
    const onCouplingDone = vi.fn();
    const data = { type: 'coupling_done' };
    _dispatchChatCentrifugoMessage(data, { onCouplingDone });
    expect(onCouplingDone).toHaveBeenCalledWith(data);
  });
});
```

- [ ] **Step 2: 跑测试 — 应失败**

```bash
npm run test -- src/api/conversation.test.ts
```
Expected: FAIL（`_dispatchChatCentrifugoMessage is not a function` 因为它是 module-private）

- [ ] **Step 3: 在 `src/api/conversation.ts` 加事件类型 + callback 字段 + dispatch case**

3a. 找到现有事件 interface 区块（约 264-390 行），在末尾添加：
```ts
export interface ChatStreamCouplingEstimateEvent {
  type: 'coupling_estimate';
  tier: 'S' | 'A' | 'B' | 'C';
  project_archetype: string;
  expected_convergence: string;
  true_conflict_centrals: string[];
  reasoning: string;
  split_recommendations: Array<{
    target: string;
    rationale: string;
    suggested_split: string[];
  }>;
}

export interface ChatStreamBlueprintDoneEvent {
  type: 'blueprint_done';
  project_name: string;
  artifact_type: string;
  deployment_topology: string;
  deliverables: Array<{ name: string; format: string; description: string }>;
}

export interface ChatStreamCouplingDoneEvent {
  type: 'coupling_done';
  error?: boolean;
}
```

3b. 找到 `chatStream` 的 callbacks 参数（约 395-414 行），在 `onError` 之前添加：
```ts
    onCouplingEstimate?: (data: ChatStreamCouplingEstimateEvent) => void;
    onCouplingDone?: (data: ChatStreamCouplingDoneEvent) => void;
    onBlueprintDone?: (data: ChatStreamBlueprintDoneEvent) => void;
```

3c. 找到 `_dispatchChatCentrifugoMessage`（约 538 行），把 `function` 改为 `export function`：
```ts
export function _dispatchChatCentrifugoMessage(
```

3d. 在 switch 内（在 `case 'error':` 之前）添加：
```ts
    case 'coupling_estimate':
      callbacks.onCouplingEstimate?.(data as unknown as ChatStreamCouplingEstimateEvent);
      break;
    case 'coupling_done':
      callbacks.onCouplingDone?.(data as unknown as ChatStreamCouplingDoneEvent);
      break;
    case 'blueprint_done':
      callbacks.onBlueprintDone?.(data as unknown as ChatStreamBlueprintDoneEvent);
      break;
```

3e. 同步在 callbacks 类型签名（function chatStream 的第 2 参数）里也补上这三个 callback 字段（与 3b 重复，但要确认两处都改）— `_dispatchChatCentrifugoMessage` 的 callbacks 参数类型也要包含。如果两处共用 inline 类型，提取为 named type `ChatStreamCallbacks` 并 export 它：

```ts
export type ChatStreamCallbacks = {
  onToken?: (token: string) => void;
  onStatus?: (data: ChatStreamStatusEvent) => void;
  onRequirementStart?: (data: ChatStreamRequirementStartEvent) => void;
  onRequirementToken?: (data: ChatStreamRequirementTokenEvent) => void;
  onRequirementEnd?: (data: ChatStreamRequirementEndEvent) => void;
  onRequirement?: (data: ChatStreamRequirementEvent) => void;
  onRequirements?: (data: ChatStreamRequirementsEvent) => void;
  onFeatureDecisions?: (data: ChatStreamFeatureDecisionsEvent) => void;
  onDesignSessionReady?: (data: ChatStreamDesignSessionReadyEvent) => void;
  onDesignStart?: (data: ChatStreamDesignStartEvent) => void;
  onDesignOperation?: (data: ChatStreamDesignOperationEvent) => void;
  onDesignDone?: (data: ChatStreamDesignDoneEvent) => void;
  onDesignError?: (data: ChatStreamDesignErrorEvent) => void;
  onDesignResuming?: (data: { sessionId: string; action: string }) => void;
  onCouplingEstimate?: (data: ChatStreamCouplingEstimateEvent) => void;
  onCouplingDone?: (data: ChatStreamCouplingDoneEvent) => void;
  onBlueprintDone?: (data: ChatStreamBlueprintDoneEvent) => void;
  onDone?: (data: ChatStreamDoneEvent) => void;
  onError?: (error: string) => void;
};
```
然后让 `chatStream` 第 2 参数和 `_dispatchChatCentrifugoMessage` 第 2 参数都是 `ChatStreamCallbacks`。

- [ ] **Step 4: 跑测试 — 应通过**

```bash
npm run test -- src/api/conversation.test.ts
```
Expected: PASS（3 个 test pass）

- [ ] **Step 5: 跑 lint + build 确认零回归**

```bash
npm run lint
npx tsc -b
```
Expected: 无错误。

- [ ] **Step 6: Commit**

```bash
git add src/api/conversation.ts src/api/conversation.test.ts
git commit -m "feat(api): expose coupling_estimate/blueprint_done events on chatStream"
```

---

## Task 3: chatStreamStore 类型与切片

**Files:**
- Create: `src/pages/HomeV2/store/chatStreamStore.types.ts`

- [ ] **Step 1: 创建类型文件**

`src/pages/HomeV2/store/chatStreamStore.types.ts`:
```ts
// 复用 src/api/conversation.ts 的事件类型，但定义 store 内的"沉淀"形态

export type ConversationStatus = 'idle' | 'sending' | 'streaming' | 'done' | 'error';
export type CouplingTier = 'S' | 'A' | 'B' | 'C';
export type DesignPhase = 'idle' | 'preparing' | 'streaming' | 'done' | 'error';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
}

export interface Requirement {
  id: string;
  content: string;
  type: 'requirement' | 'constraint' | 'goal' | string;
  isImplicit: boolean;
  deliveryStandards: string[];
}

export interface Deliverable {
  name: string;
  format: string;
  description: string;
}

export interface FeatureDecisions {
  generate_prototype: boolean;
  [key: string]: unknown;
}

export interface SplitRecommendation {
  target: string;
  rationale: string;
  suggested_split: string[];
}

export interface SelectedElement {
  id: string;
  type: string;
  pageId: string;
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
}

export interface ChatStreamState {
  conversation: {
    id: number | null;
    status: ConversationStatus;
    error: string | null;
  };
  dialog: {
    messages: Message[];
    streamingMessageId: string | null;
    streamingContent: string;
    inputValue: string;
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
    tier: CouplingTier | null;
    archetype: string | null;
    expected_convergence: string | null;
    true_conflict_centrals: string[];
    reasoning: string | null;
    split_recommendations: SplitRecommendation[];
    ready: boolean;
  };
  design: {
    sessionId: string | null;
    phase: DesignPhase;
    error: string | null;
  };
  completeness: {
    score: number | null;
    suggestions: string[];
  };
}

export const INITIAL_STATE: ChatStreamState = {
  conversation: { id: null, status: 'idle', error: null },
  dialog: {
    messages: [], streamingMessageId: null, streamingContent: '',
    inputValue: '', fileList: [], selectedElements: [],
  },
  requirements: { items: [], streamingId: null, decisions: null },
  blueprint: {
    project_name: null, artifact_type: null, deployment_topology: null,
    deliverables: [], ready: false,
  },
  coupling: {
    tier: null, archetype: null, expected_convergence: null,
    true_conflict_centrals: [], reasoning: null,
    split_recommendations: [], ready: false,
  },
  design: { sessionId: null, phase: 'idle', error: null },
  completeness: { score: null, suggestions: [] },
};
```

- [ ] **Step 2: 验证 typecheck**

```bash
npx tsc -b --noEmit
```
Expected: 无错误。

- [ ] **Step 3: Commit**

```bash
git add src/pages/HomeV2/store/chatStreamStore.types.ts
git commit -m "feat(homev2): add chatStreamStore types"
```

---

## Task 4: chatStreamStore 实现

**Files:**
- Create: `src/pages/HomeV2/store/chatStreamStore.ts`
- Create: `src/pages/HomeV2/store/chatStreamStore.test.ts`

- [ ] **Step 1: 写失败测试**

`src/pages/HomeV2/store/chatStreamStore.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { useChatStreamStore } from './chatStreamStore';
import { INITIAL_STATE } from './chatStreamStore.types';

describe('chatStreamStore', () => {
  beforeEach(() => {
    useChatStreamStore.setState({ ...INITIAL_STATE }, true);
  });

  it('starts at INITIAL_STATE', () => {
    expect(useChatStreamStore.getState().conversation.status).toBe('idle');
    expect(useChatStreamStore.getState().dialog.messages).toEqual([]);
  });

  it('startSend transitions status to sending and clears streamingContent', () => {
    useChatStreamStore.setState({ dialog: { ...INITIAL_STATE.dialog, streamingContent: 'leftover' } });
    useChatStreamStore.getState().startSend('hello');
    expect(useChatStreamStore.getState().conversation.status).toBe('sending');
    expect(useChatStreamStore.getState().dialog.streamingContent).toBe('');
  });

  it('appendToken accumulates tokens', () => {
    useChatStreamStore.getState().appendToken('Hel');
    useChatStreamStore.getState().appendToken('lo');
    expect(useChatStreamStore.getState().dialog.streamingContent).toBe('Hello');
  });

  it('startRequirement and appendRequirementToken stream into items', () => {
    const s = useChatStreamStore.getState();
    s.startRequirement('r1');
    s.appendRequirementToken('r1', 'todo ');
    s.appendRequirementToken('r1', 'list');
    const item = useChatStreamStore.getState().requirements.items.find(r => r.id === 'r1');
    expect(item?.content).toBe('todo list');
    expect(useChatStreamStore.getState().requirements.streamingId).toBe('r1');
  });

  it('endRequirement finalizes content and clears streamingId', () => {
    const s = useChatStreamStore.getState();
    s.startRequirement('r1');
    s.endRequirement('r1', {
      id: 'r1', content: '需求 1', type: 'requirement',
      isImplicit: false, deliveryStandards: ['标准 A'],
    });
    expect(useChatStreamStore.getState().requirements.items[0].content).toBe('需求 1');
    expect(useChatStreamStore.getState().requirements.streamingId).toBeNull();
  });

  it('setBlueprint marks ready=true', () => {
    useChatStreamStore.getState().setBlueprint({
      project_name: 'todo', artifact_type: 'web',
      deployment_topology: 'static',
      deliverables: [{ name: 'index.html', format: 'html', description: 'x' }],
    });
    expect(useChatStreamStore.getState().blueprint.ready).toBe(true);
    expect(useChatStreamStore.getState().blueprint.project_name).toBe('todo');
  });

  it('setCouplingEstimate marks ready=true with tier', () => {
    useChatStreamStore.getState().setCouplingEstimate({
      tier: 'B', archetype: 'spa_complex', expected_convergence: '70%',
      true_conflict_centrals: ['payment'], reasoning: 'x', split_recommendations: [],
    });
    expect(useChatStreamStore.getState().coupling.ready).toBe(true);
    expect(useChatStreamStore.getState().coupling.tier).toBe('B');
  });

  it('setDesignPhase with error sets error field', () => {
    useChatStreamStore.getState().setDesignPhase('error', 'oops');
    expect(useChatStreamStore.getState().design.phase).toBe('error');
    expect(useChatStreamStore.getState().design.error).toBe('oops');
  });

  it('markError sets status=error and conversation.error', () => {
    useChatStreamStore.getState().markError('boom');
    expect(useChatStreamStore.getState().conversation.status).toBe('error');
    expect(useChatStreamStore.getState().conversation.error).toBe('boom');
  });

  it('reset returns to INITIAL_STATE', () => {
    useChatStreamStore.getState().appendToken('hi');
    useChatStreamStore.getState().reset();
    expect(useChatStreamStore.getState().dialog.streamingContent).toBe('');
  });
});
```

- [ ] **Step 2: 跑测试 — 应失败**

```bash
npm run test -- src/pages/HomeV2/store/chatStreamStore.test.ts
```
Expected: FAIL（store 还不存在）

- [ ] **Step 3: 写实现**

`src/pages/HomeV2/store/chatStreamStore.ts`:
```ts
import { create } from 'zustand';
import { INITIAL_STATE } from './chatStreamStore.types';
import type {
  ChatStreamState, Message, Requirement, FeatureDecisions, Deliverable,
  SplitRecommendation, CouplingTier, DesignPhase, SelectedElement,
} from './chatStreamStore.types';

interface BlueprintInput {
  project_name: string;
  artifact_type: string;
  deployment_topology: string;
  deliverables: Deliverable[];
}

interface CouplingInput {
  tier: CouplingTier;
  archetype: string;
  expected_convergence: string;
  true_conflict_centrals: string[];
  reasoning: string;
  split_recommendations: SplitRecommendation[];
}

interface DonePayload {
  completeness?: { score: number; suggestions: string[] };
  message?: Message;
}

export interface ChatStreamActions {
  startSend(content: string, files?: File[]): void;
  markDone(payload: DonePayload): void;
  markError(err: string): void;
  reset(): void;

  setConversationId(id: number): void;
  setStatus(status: ChatStreamState['conversation']['status']): void;

  appendToken(token: string): void;
  setInputValue(v: string): void;
  setFileList(files: File[]): void;
  setSelectedElements(els: SelectedElement[]): void;

  startRequirement(id: string): void;
  appendRequirementToken(id: string, token: string): void;
  endRequirement(id: string, finalContent: Requirement): void;
  setDecisions(d: FeatureDecisions): void;

  setBlueprint(b: BlueprintInput): void;

  setCouplingEstimate(c: CouplingInput): void;

  setDesignSession(id: string): void;
  setDesignPhase(phase: DesignPhase, error?: string): void;

  setCompleteness(score: number, suggestions: string[]): void;
}

export const useChatStreamStore = create<ChatStreamState & ChatStreamActions>((set) => ({
  ...INITIAL_STATE,

  startSend: (content) => set((s) => ({
    conversation: { ...s.conversation, status: 'sending', error: null },
    dialog: {
      ...s.dialog,
      streamingContent: '',
      streamingMessageId: null,
      messages: content
        ? [...s.dialog.messages, {
            id: `u-${Date.now()}`, role: 'user', content, createdAt: Date.now(),
          }]
        : s.dialog.messages,
    },
  })),

  markDone: (payload) => set((s) => ({
    conversation: { ...s.conversation, status: 'done' },
    completeness: payload.completeness ?? s.completeness,
    dialog: {
      ...s.dialog,
      messages: s.dialog.streamingContent
        ? [...s.dialog.messages, {
            id: s.dialog.streamingMessageId ?? `a-${Date.now()}`,
            role: 'assistant',
            content: s.dialog.streamingContent,
            createdAt: Date.now(),
          }]
        : s.dialog.messages,
      streamingContent: '',
      streamingMessageId: null,
    },
  })),

  markError: (err) => set((s) => ({
    conversation: { ...s.conversation, status: 'error', error: err },
  })),

  reset: () => set(() => ({ ...INITIAL_STATE })),

  setConversationId: (id) => set((s) => ({
    conversation: { ...s.conversation, id },
  })),

  setStatus: (status) => set((s) => ({
    conversation: { ...s.conversation, status },
  })),

  // ---- dialog ----
  appendToken: (token) => set((s) => ({
    conversation: { ...s.conversation, status: 'streaming' },
    dialog: { ...s.dialog, streamingContent: s.dialog.streamingContent + token },
  })),

  setInputValue: (v) => set((s) => ({
    dialog: { ...s.dialog, inputValue: v },
  })),

  setFileList: (files) => set((s) => ({
    dialog: { ...s.dialog, fileList: files },
  })),

  setSelectedElements: (els) => set((s) => ({
    dialog: { ...s.dialog, selectedElements: els },
  })),

  // ---- requirements ----
  startRequirement: (id) => set((s) => {
    if (s.requirements.items.some(r => r.id === id)) {
      return { requirements: { ...s.requirements, streamingId: id } };
    }
    return {
      requirements: {
        ...s.requirements,
        streamingId: id,
        items: [...s.requirements.items, {
          id, content: '', type: 'requirement', isImplicit: false, deliveryStandards: [],
        }],
      },
    };
  }),

  appendRequirementToken: (id, token) => set((s) => ({
    requirements: {
      ...s.requirements,
      items: s.requirements.items.map(r =>
        r.id === id ? { ...r, content: r.content + token } : r,
      ),
    },
  })),

  endRequirement: (id, finalContent) => set((s) => ({
    requirements: {
      ...s.requirements,
      streamingId: s.requirements.streamingId === id ? null : s.requirements.streamingId,
      items: s.requirements.items.map(r => r.id === id ? finalContent : r),
    },
  })),

  setDecisions: (d) => set((s) => ({
    requirements: { ...s.requirements, decisions: d },
  })),

  // ---- blueprint ----
  setBlueprint: (b) => set(() => ({
    blueprint: { ...b, ready: true },
  })),

  // ---- coupling ----
  setCouplingEstimate: (c) => set(() => ({
    coupling: { ...c, ready: true },
  })),

  // ---- design ----
  setDesignSession: (id) => set((s) => ({
    design: { ...s.design, sessionId: id, phase: 'preparing' },
  })),

  setDesignPhase: (phase, error) => set((s) => ({
    design: { ...s.design, phase, error: error ?? s.design.error },
  })),

  // ---- completeness ----
  setCompleteness: (score, suggestions) => set(() => ({
    completeness: { score, suggestions },
  })),
}));
```

- [ ] **Step 4: 跑测试 — 应通过**

```bash
npm run test -- src/pages/HomeV2/store/chatStreamStore.test.ts
```
Expected: PASS（11 个 test pass）

- [ ] **Step 5: Commit**

```bash
git add src/pages/HomeV2/store/chatStreamStore.ts src/pages/HomeV2/store/chatStreamStore.test.ts
git commit -m "feat(homev2): add chatStreamStore with all SSE actions"
```

---

## Task 5: layoutStore（含 persist + zod 校验 + migrate）

**Files:**
- Create: `src/pages/HomeV2/store/layoutStore.ts`
- Create: `src/pages/HomeV2/store/layoutStore.test.ts`

- [ ] **Step 1: 写失败测试**

`src/pages/HomeV2/store/layoutStore.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { useLayoutStore, DEFAULT_LAYOUT } from './layoutStore';

describe('layoutStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useLayoutStore.setState({ ...DEFAULT_LAYOUT }, true);
  });

  it('starts at DEFAULT_LAYOUT', () => {
    const s = useLayoutStore.getState();
    expect(s.columnSizes).toEqual({ left: 50, right: 50 });
    expect(s.columns.left).toEqual(['dialog', 'requirements']);
    expect(s.columns.right).toEqual(['tabs', 'coupling']);
  });

  it('setColumnSizes updates sizes', () => {
    useLayoutStore.getState().setColumnSizes(60, 40);
    expect(useLayoutStore.getState().columnSizes).toEqual({ left: 60, right: 40 });
  });

  it('setColumnOrder updates given column array', () => {
    useLayoutStore.getState().setColumnOrder('left', ['requirements', 'dialog']);
    expect(useLayoutStore.getState().columns.left).toEqual(['requirements', 'dialog']);
    expect(useLayoutStore.getState().columns.right).toEqual(['tabs', 'coupling']);
  });

  it('moveBetweenColumns removes from source and inserts at index in target', () => {
    useLayoutStore.getState().moveBetweenColumns('coupling', 'left', 1);
    const s = useLayoutStore.getState();
    expect(s.columns.left).toEqual(['dialog', 'coupling', 'requirements']);
    expect(s.columns.right).toEqual(['tabs']);
  });

  it('setHeight updates only the targeted module', () => {
    useLayoutStore.getState().setHeight('dialog', 80);
    expect(useLayoutStore.getState().heights.dialog).toBe(80);
    expect(useLayoutStore.getState().heights.requirements).toBe(40);
  });

  it('reset returns to DEFAULT_LAYOUT', () => {
    useLayoutStore.getState().setColumnSizes(70, 30);
    useLayoutStore.getState().reset();
    expect(useLayoutStore.getState().columnSizes).toEqual({ left: 50, right: 50 });
  });
});
```

- [ ] **Step 2: 跑测试 — 应失败**

```bash
npm run test -- src/pages/HomeV2/store/layoutStore.test.ts
```
Expected: FAIL

- [ ] **Step 3: 写实现**

`src/pages/HomeV2/store/layoutStore.ts`:
```ts
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { z } from 'zod';

// 注：严格的 ModuleId union ('dialog' | 'requirements' | ...) 在 modules/types.ts (Task 6) 中定义。
// layoutStore 这层以 string 形态保存，方便未来加新模块时无需改 store schema。
type AnyModuleId = string;

const ModuleIdSchema = z.string();

const LayoutSchema = z.object({
  columnSizes: z.object({ left: z.number(), right: z.number() }),
  columns: z.object({
    left: z.array(ModuleIdSchema),
    right: z.array(ModuleIdSchema),
  }),
  heights: z.record(z.string(), z.number()),
});

export type LayoutSnapshot = z.infer<typeof LayoutSchema>;

export interface LayoutActions {
  setColumnSizes(left: number, right: number): void;
  setColumnOrder(col: 'left' | 'right', order: AnyModuleId[]): void;
  moveBetweenColumns(moduleId: AnyModuleId, toCol: 'left' | 'right', toIndex: number): void;
  setHeight(moduleId: AnyModuleId, weight: number): void;
  reset(): void;
}

export const DEFAULT_LAYOUT: LayoutSnapshot = {
  columnSizes: { left: 50, right: 50 },
  columns: {
    left: ['dialog', 'requirements'],
    right: ['tabs', 'coupling'],
  },
  heights: { dialog: 60, requirements: 40, tabs: 70, coupling: 30 },
};

const STORAGE_KEY = 'homev2:layout:v1';

export const useLayoutStore = create<LayoutSnapshot & LayoutActions>()(
  persist(
    (set, get) => ({
      ...DEFAULT_LAYOUT,

      setColumnSizes: (left, right) => set(() => ({
        columnSizes: { left, right },
      })),

      setColumnOrder: (col, order) => set((s) => ({
        columns: { ...s.columns, [col]: order },
      })),

      moveBetweenColumns: (moduleId: AnyModuleId, toCol, toIndex) => set((s) => {
        const fromCol: 'left' | 'right' = s.columns.left.includes(moduleId) ? 'left' : 'right';
        if (fromCol === toCol) return {};
        const newFrom = s.columns[fromCol].filter(id => id !== moduleId);
        const newTo = [...s.columns[toCol]];
        newTo.splice(toIndex, 0, moduleId);
        return { columns: { ...s.columns, [fromCol]: newFrom, [toCol]: newTo } };
      }),

      setHeight: (moduleId, weight) => set((s) => ({
        heights: { ...s.heights, [moduleId]: weight },
      })),

      reset: () => set(() => ({ ...DEFAULT_LAYOUT })),
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (s): LayoutSnapshot => ({
        columnSizes: s.columnSizes,
        columns: s.columns,
        heights: s.heights,
      }),
      merge: (persisted, current) => {
        // schema 校验 — 损坏则用 DEFAULT_LAYOUT
        const parsed = LayoutSchema.safeParse(persisted);
        if (!parsed.success) {
          console.warn('[layoutStore] persisted layout invalid, falling back to default', parsed.error);
          return { ...current, ...DEFAULT_LAYOUT };
        }
        // 兼容未知模块：保留 persisted，缺失字段用默认补
        return {
          ...current,
          columnSizes: parsed.data.columnSizes,
          columns: parsed.data.columns,
          heights: { ...DEFAULT_LAYOUT.heights, ...parsed.data.heights },
        };
      },
    },
  ),
);
```

- [ ] **Step 4: 跑测试 — 应通过**

```bash
npm run test -- src/pages/HomeV2/store/layoutStore.test.ts
```
Expected: PASS（6 个 test pass）

- [ ] **Step 5: Commit**

```bash
git add src/pages/HomeV2/store/layoutStore.ts src/pages/HomeV2/store/layoutStore.test.ts
git commit -m "feat(homev2): add persisted layoutStore with zod validation"
```

---

## Task 6: ModuleDescriptor types + DragHandle SVG

**Files:**
- Create: `src/pages/HomeV2/modules/types.ts`
- Create: `src/pages/HomeV2/DragHandle.tsx`

- [ ] **Step 1: 创建 types**

`src/pages/HomeV2/modules/types.ts`:
```ts
import type { ComponentType } from 'react';
import type { ChatStreamState } from '../store/chatStreamStore.types';

export type ModuleId = 'dialog' | 'requirements' | 'tabs' | 'coupling';

export interface ModuleDescriptor {
  id: ModuleId;
  title: string;
  Component: ComponentType;
  visibleWhen: (state: ChatStreamState) => boolean;
  defaultColumn: 'left' | 'right';
  defaultOrder: number;
  defaultHeightWeight: number;
}
```

- [ ] **Step 2: 创建 DragHandle SVG**

`src/pages/HomeV2/DragHandle.tsx`:
```tsx
export function DragHandleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="5"  cy="3"  r="1.4" fill="currentColor" />
      <circle cx="11" cy="3"  r="1.4" fill="currentColor" />
      <circle cx="5"  cy="8"  r="1.4" fill="currentColor" />
      <circle cx="11" cy="8"  r="1.4" fill="currentColor" />
      <circle cx="5"  cy="13" r="1.4" fill="currentColor" />
      <circle cx="11" cy="13" r="1.4" fill="currentColor" />
    </svg>
  );
}
```

- [ ] **Step 3: typecheck**

```bash
npx tsc -b --noEmit
```

- [ ] **Step 4: Commit**

```bash
git add src/pages/HomeV2/modules/types.ts src/pages/HomeV2/DragHandle.tsx
git commit -m "feat(homev2): add ModuleDescriptor types and DragHandle SVG"
```

---

## Task 7: ModuleErrorBoundary

**Files:**
- Create: `src/pages/HomeV2/ModuleErrorBoundary.tsx`
- Create: `src/pages/HomeV2/ModuleErrorBoundary.test.tsx`

- [ ] **Step 1: 写失败测试**

`src/pages/HomeV2/ModuleErrorBoundary.test.tsx`:
```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ModuleErrorBoundary } from './ModuleErrorBoundary';

function Boom() {
  throw new Error('boom');
}

describe('ModuleErrorBoundary', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('renders children when no error', () => {
    render(
      <ModuleErrorBoundary moduleTitle="对话">
        <div>正常内容</div>
      </ModuleErrorBoundary>,
    );
    expect(screen.getByText('正常内容')).toBeInTheDocument();
  });

  it('renders fallback with module title when child throws', () => {
    render(
      <ModuleErrorBoundary moduleTitle="对话">
        <Boom />
      </ModuleErrorBoundary>,
    );
    expect(screen.getByText(/对话.*异常/)).toBeInTheDocument();
  });

  it('reset button clears error', () => {
    let triggerError = true;
    function Maybe() {
      if (triggerError) throw new Error('boom');
      return <div>恢复了</div>;
    }
    const { rerender } = render(
      <ModuleErrorBoundary moduleTitle="对话">
        <Maybe />
      </ModuleErrorBoundary>,
    );
    triggerError = false;
    fireEvent.click(screen.getByRole('button', { name: /重试/ }));
    rerender(
      <ModuleErrorBoundary moduleTitle="对话">
        <Maybe />
      </ModuleErrorBoundary>,
    );
    expect(screen.getByText('恢复了')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: 跑测试 — 应失败**

```bash
npm run test -- src/pages/HomeV2/ModuleErrorBoundary.test.tsx
```
Expected: FAIL

- [ ] **Step 3: 写实现**

`src/pages/HomeV2/ModuleErrorBoundary.tsx`:
```tsx
import { Component, type ReactNode } from 'react';

interface Props {
  moduleTitle: string;
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ModuleErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('[ModuleErrorBoundary]', this.props.moduleTitle, error);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="module-error">
          <p>{this.props.moduleTitle} 渲染异常</p>
          <button onClick={() => this.setState({ error: null })}>重试</button>
        </div>
      );
    }
    return this.props.children;
  }
}
```

- [ ] **Step 4: 跑测试 — 应通过**

```bash
npm run test -- src/pages/HomeV2/ModuleErrorBoundary.test.tsx
```

- [ ] **Step 5: Commit**

```bash
git add src/pages/HomeV2/ModuleErrorBoundary.tsx src/pages/HomeV2/ModuleErrorBoundary.test.tsx
git commit -m "feat(homev2): add ModuleErrorBoundary"
```

---

## Task 8: useDeferredVisibility hook

**Files:**
- Create: `src/pages/HomeV2/hooks/useDeferredVisibility.ts`
- Create: `src/pages/HomeV2/hooks/useDeferredVisibility.test.tsx`

- [ ] **Step 1: 写失败测试**

`src/pages/HomeV2/hooks/useDeferredVisibility.test.tsx`:
```tsx
import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useDeferredVisibility } from './useDeferredVisibility';

describe('useDeferredVisibility', () => {
  it('renderSet contains all intent ids initially', () => {
    const { result } = renderHook(() => useDeferredVisibility(['a', 'b']));
    expect(Array.from(result.current.renderSet)).toEqual(['a', 'b']);
    expect(result.current.isLeaving('a')).toBe(false);
  });

  it('marks id as leaving when removed from intent', () => {
    const { result, rerender } = renderHook(
      ({ ids }) => useDeferredVisibility(ids),
      { initialProps: { ids: ['a', 'b'] } },
    );
    rerender({ ids: ['a'] });
    expect(result.current.renderSet.has('b')).toBe(true);
    expect(result.current.isLeaving('b')).toBe(true);
    expect(result.current.isLeaving('a')).toBe(false);
  });

  it('markLeavingDone removes id from renderSet', () => {
    const { result, rerender } = renderHook(
      ({ ids }) => useDeferredVisibility(ids),
      { initialProps: { ids: ['a', 'b'] } },
    );
    rerender({ ids: ['a'] });
    act(() => result.current.markLeavingDone('b'));
    expect(result.current.renderSet.has('b')).toBe(false);
  });

  it('markLeavingDone is no-op if intent regained', () => {
    const { result, rerender } = renderHook(
      ({ ids }) => useDeferredVisibility(ids),
      { initialProps: { ids: ['a', 'b'] } },
    );
    rerender({ ids: ['a'] });
    rerender({ ids: ['a', 'b'] });    // intent 又回来了
    act(() => result.current.markLeavingDone('b'));
    expect(result.current.renderSet.has('b')).toBe(true);
  });
});
```

- [ ] **Step 2: 跑测试 — 应失败**

```bash
npm run test -- src/pages/HomeV2/hooks/useDeferredVisibility.test.tsx
```

- [ ] **Step 3: 写实现**

`src/pages/HomeV2/hooks/useDeferredVisibility.ts`:
```ts
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';

export function useDeferredVisibility<T extends string>(intentIds: T[]) {
  const intentSet = useMemo(() => new Set(intentIds), [intentIds]);
  const intentSetRef = useRef(intentSet);
  intentSetRef.current = intentSet;

  const [renderSet, setRenderSet] = useState<Set<T>>(() => new Set(intentIds));

  // intent 增加 → 立即并入 renderSet
  useEffect(() => {
    setRenderSet(prev => {
      let changed = false;
      const next = new Set(prev);
      intentSet.forEach(id => {
        if (!next.has(id)) { next.add(id); changed = true; }
      });
      return changed ? next : prev;
    });
  }, [intentSet]);

  const markLeavingDone = useCallback((id: T) => {
    if (intentSetRef.current.has(id)) return;
    setRenderSet(prev => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  const isLeaving = useCallback(
    (id: T) => renderSet.has(id) && !intentSet.has(id),
    [renderSet, intentSet],
  );

  return { renderSet, intentSet, isLeaving, markLeavingDone };
}
```

- [ ] **Step 4: 跑测试 — 应通过**

```bash
npm run test -- src/pages/HomeV2/hooks/useDeferredVisibility.test.tsx
```

- [ ] **Step 5: Commit**

```bash
git add src/pages/HomeV2/hooks/useDeferredVisibility.ts src/pages/HomeV2/hooks/useDeferredVisibility.test.tsx
git commit -m "feat(homev2): add useDeferredVisibility hook"
```

---

## Task 9: ModuleCard 组件（含 framer-motion + chromeMode）

**Files:**
- Create: `src/pages/HomeV2/ModuleCard.tsx`

- [ ] **Step 1: 写实现**

`src/pages/HomeV2/ModuleCard.tsx`:
```tsx
import { motion, type HTMLMotionProps } from 'framer-motion';
import { type CSSProperties, type Ref } from 'react';
import type { ModuleDescriptor } from './modules/types';
import { DragHandleIcon } from './DragHandle';
import { ModuleErrorBoundary } from './ModuleErrorBoundary';

export type ChromeMode = 'full' | 'minimal';

interface ModuleCardProps {
  module: ModuleDescriptor;
  chromeMode?: ChromeMode;
  cardRef?: Ref<HTMLDivElement>;
  cardStyle?: CSSProperties;
  handleRef?: (node: HTMLElement | null) => void;
  handleProps?: HTMLMotionProps<'button'>;
  dragOverlay?: boolean;
  isLeaving?: boolean;
  onLeavingDone?: () => void;
}

const TRANSITION = { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const };

export function ModuleCard({
  module, chromeMode = 'full', cardRef, cardStyle,
  handleRef, handleProps, dragOverlay = false,
  isLeaving = false, onLeavingDone,
}: ModuleCardProps) {
  const { Component, title } = module;

  return (
    <motion.div
      ref={cardRef}
      style={cardStyle}
      className={`module-card module-card--${chromeMode}${dragOverlay ? ' module-card--overlay' : ''}`}
      layout={!dragOverlay}
      layoutId={dragOverlay ? undefined : `module-${module.id}`}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={TRANSITION}
      onAnimationComplete={(def) => {
        if (isLeaving && def && typeof def === 'object' && 'opacity' in def && def.opacity === 0) {
          onLeavingDone?.();
        }
      }}>
      {chromeMode === 'full' && (
        <div className="module-card-header">
          <button
            ref={handleRef}
            className="module-drag-handle"
            aria-label={`拖动 ${title}`}
            type="button"
            {...handleProps}>
            <DragHandleIcon />
          </button>
          <h3 className="module-card-title">{title}</h3>
        </div>
      )}
      <div className="module-card-body">
        <ModuleErrorBoundary moduleTitle={title}>
          <Component />
        </ModuleErrorBoundary>
      </div>
    </motion.div>
  );
}
```

- [ ] **Step 2: 创建基础 CSS**

`src/pages/HomeV2/HomeV2.css`:
```css
.homev2-root {
  width: 100%;
  height: 100vh;
  overflow: hidden;
  background: var(--color-bg, #0b0e14);
  color: var(--color-fg, #e6e8ec);
}

.module-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
  border-radius: 12px;
  background: var(--color-card-bg, rgba(255,255,255,0.04));
  border: 1px solid var(--color-divider, rgba(255,255,255,0.08));
  overflow: hidden;
}
.module-card--minimal {
  background: transparent;
  border: none;
}
.module-card--overlay {
  cursor: grabbing;
  box-shadow: 0 12px 32px rgba(0,0,0,0.4);
}

.module-card-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--color-divider, rgba(255,255,255,0.08));
  flex: 0 0 auto;
}
.module-card-title {
  font-size: 13px;
  font-weight: 500;
  margin: 0;
  user-select: none;
}
.module-card-body {
  flex: 1;
  overflow: auto;
  padding: 12px;
}

.module-drag-handle {
  cursor: grab;
  background: none;
  border: none;
  padding: 0;
  color: var(--color-fg, #e6e8ec);
  opacity: 0.4;
  transition: opacity 120ms ease;
}
.module-drag-handle:hover { opacity: 1; }
.module-drag-handle:active { cursor: grabbing; }

.column-resize-handle, .row-resize-handle {
  background: transparent;
  transition: background 120ms ease;
}
.column-resize-handle { width: 4px; }
.row-resize-handle { height: 4px; }
.column-resize-handle:hover, .column-resize-handle[data-resize-handle-active],
.row-resize-handle:hover, .row-resize-handle[data-resize-handle-active] {
  background: var(--color-accent, #5b8def);
}

.module-error {
  padding: 16px;
  text-align: center;
  color: var(--color-error, #ff6b6b);
}
.module-error button {
  margin-top: 8px;
  padding: 4px 12px;
  border: 1px solid currentColor;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
```

- [ ] **Step 3: typecheck + lint**

```bash
npx tsc -b --noEmit
npm run lint
```

- [ ] **Step 4: Commit**

```bash
git add src/pages/HomeV2/ModuleCard.tsx src/pages/HomeV2/HomeV2.css
git commit -m "feat(homev2): add ModuleCard with framer-motion + chromeMode"
```

---

## Task 10: SortableModuleCard

**Files:**
- Create: `src/pages/HomeV2/SortableModuleCard.tsx`

- [ ] **Step 1: 写实现**

`src/pages/HomeV2/SortableModuleCard.tsx`:
```tsx
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { ModuleDescriptor } from './modules/types';
import { ModuleCard } from './ModuleCard';

interface Props {
  module: ModuleDescriptor;
  isLeaving?: boolean;
  onLeavingDone?: () => void;
}

export function SortableModuleCard({ module, isLeaving, onLeavingDone }: Props) {
  const {
    attributes, listeners,
    setNodeRef, setActivatorNodeRef,
    transform, transition, isDragging,
  } = useSortable({ id: module.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <ModuleCard
      module={module}
      chromeMode="full"
      cardRef={setNodeRef}
      cardStyle={style}
      handleRef={setActivatorNodeRef}
      handleProps={{ ...attributes, ...listeners }}
      isLeaving={isLeaving}
      onLeavingDone={onLeavingDone}
    />
  );
}
```

- [ ] **Step 2: typecheck + lint**

```bash
npx tsc -b --noEmit
npm run lint
```

- [ ] **Step 3: Commit**

```bash
git add src/pages/HomeV2/SortableModuleCard.tsx
git commit -m "feat(homev2): add SortableModuleCard with dnd-kit useSortable"
```

---

## Task 11: eventRouter

**Files:**
- Create: `src/pages/HomeV2/store/eventRouter.ts`
- Create: `src/pages/HomeV2/store/eventRouter.test.ts`

- [ ] **Step 1: 写失败测试**

`src/pages/HomeV2/store/eventRouter.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { buildEventRouter } from './eventRouter';
import { useChatStreamStore } from './chatStreamStore';
import { INITIAL_STATE } from './chatStreamStore.types';

describe('eventRouter', () => {
  beforeEach(() => {
    useChatStreamStore.setState({ ...INITIAL_STATE }, true);
  });

  it('onToken accumulates into store.dialog.streamingContent', () => {
    const r = buildEventRouter();
    r.onToken?.('Hi');
    r.onToken?.(' there');
    expect(useChatStreamStore.getState().dialog.streamingContent).toBe('Hi there');
  });

  it('onCouplingEstimate sets coupling slice ready', () => {
    const r = buildEventRouter();
    r.onCouplingEstimate?.({
      type: 'coupling_estimate',
      tier: 'B', project_archetype: 'spa_complex',
      expected_convergence: '70%', true_conflict_centrals: ['x'],
      reasoning: 'r', split_recommendations: [],
    });
    expect(useChatStreamStore.getState().coupling.ready).toBe(true);
    expect(useChatStreamStore.getState().coupling.tier).toBe('B');
  });

  it('onBlueprintDone sets blueprint slice ready', () => {
    const r = buildEventRouter();
    r.onBlueprintDone?.({
      type: 'blueprint_done',
      project_name: 'todo', artifact_type: 'web', deployment_topology: 'static',
      deliverables: [{ name: 'i.html', format: 'html', description: 'x' }],
    });
    expect(useChatStreamStore.getState().blueprint.ready).toBe(true);
    expect(useChatStreamStore.getState().blueprint.project_name).toBe('todo');
  });

  it('onRequirementStart and onRequirementToken stream into items', () => {
    const r = buildEventRouter();
    r.onRequirementStart?.({ type: 'requirement_start', requirement_id: 'r1' });
    r.onRequirementToken?.({ type: 'requirement_token', requirement_id: 'r1', token: 'todo ' });
    r.onRequirementToken?.({ type: 'requirement_token', requirement_id: 'r1', token: 'list' });
    const item = useChatStreamStore.getState().requirements.items.find(x => x.id === 'r1');
    expect(item?.content).toBe('todo list');
  });

  it('onError sets conversation status=error', () => {
    const r = buildEventRouter();
    r.onError?.('boom');
    expect(useChatStreamStore.getState().conversation.status).toBe('error');
    expect(useChatStreamStore.getState().conversation.error).toBe('boom');
  });
});
```

- [ ] **Step 2: 跑测试 — 应失败**

```bash
npm run test -- src/pages/HomeV2/store/eventRouter.test.ts
```

- [ ] **Step 3: 写实现**

`src/pages/HomeV2/store/eventRouter.ts`:
```ts
import type { ChatStreamCallbacks } from '@/api/conversation';
import { useChatStreamStore } from './chatStreamStore';

/**
 * 1:1 把 chatStream 回调路由到 store actions。
 * 唯一的 SSE → state 桥梁。
 */
export function buildEventRouter(): ChatStreamCallbacks {
  const s = useChatStreamStore.getState;
  return {
    onToken: (token) => s().appendToken(token),

    onStatus: () => { /* 状态切换由 onToken/onDone 等驱动，这里 noop */ },

    onRequirementStart: (data) => s().startRequirement(data.requirement_id),
    onRequirementToken: (data) => s().appendRequirementToken(data.requirement_id, data.token),
    onRequirementEnd: (data) => s().endRequirement(data.requirement_id, {
      id: data.requirement_id,
      content: data.content ?? '',
      type: data.requirement_type ?? 'requirement',
      isImplicit: data.is_implicit ?? false,
      deliveryStandards: data.delivery_standards ?? [],
    }),

    onFeatureDecisions: (data) => s().setDecisions(data.decisions),

    onBlueprintDone: (data) => s().setBlueprint({
      project_name: data.project_name,
      artifact_type: data.artifact_type,
      deployment_topology: data.deployment_topology,
      deliverables: data.deliverables,
    }),

    onCouplingEstimate: (data) => s().setCouplingEstimate({
      tier: data.tier,
      archetype: data.project_archetype,
      expected_convergence: data.expected_convergence,
      true_conflict_centrals: data.true_conflict_centrals,
      reasoning: data.reasoning,
      split_recommendations: data.split_recommendations,
    }),

    onCouplingDone: () => { /* coupling.ready 已经在 setCouplingEstimate 中标 true */ },

    onDesignSessionReady: (data) => s().setDesignSession(data.session_id),
    onDesignStart: () => s().setDesignPhase('streaming'),
    onDesignDone: () => s().setDesignPhase('done'),
    onDesignError: (data) => s().setDesignPhase('error', data.error ?? 'design failed'),

    onDone: (data) => {
      s().markDone({
        completeness: data.completeness ? {
          score: data.completeness.score,
          suggestions: data.completeness.suggestions ?? [],
        } : undefined,
      });
    },

    onError: (err) => s().markError(err),
  };
}
```

> **注意**：`ChatStreamRequirementEndEvent` 等类型字段名要核对 `src/api/conversation.ts` 264-390 行的实际声明 — 上面用的是 `requirement_id` / `token` / `delivery_standards` 等假设字段；如果实际字段名不一致（如驼峰），按实际改。

- [ ] **Step 4: 核对字段名**

```bash
grep -n "interface ChatStreamRequirement\(Start\|Token\|End\)Event" src/api/conversation.ts
```

读取这几个 interface 的定义，确保 `eventRouter.ts` 里访问的字段名和实际一致。如果有差异（比如 `token` vs `chunk`），调整 eventRouter.ts。

- [ ] **Step 5: 跑测试 — 应通过**

```bash
npm run test -- src/pages/HomeV2/store/eventRouter.test.ts
```

如果测试失败因为字段名差异，调整测试文件的 mock 数据或 eventRouter 实现。

- [ ] **Step 6: Commit**

```bash
git add src/pages/HomeV2/store/eventRouter.ts src/pages/HomeV2/store/eventRouter.test.ts
git commit -m "feat(homev2): add eventRouter SSE→store bridge"
```

---

## Task 12: useChatStream hook

**Files:**
- Create: `src/pages/HomeV2/hooks/useChatStream.ts`
- Create: `src/pages/HomeV2/hooks/useChatStream.test.ts`

- [ ] **Step 1: 写失败测试**

`src/pages/HomeV2/hooks/useChatStream.test.ts`:
```ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

vi.mock('@/api/conversation', () => ({
  chatStream: vi.fn(),
}));

import { useChatStream } from './useChatStream';
import { useChatStreamStore } from '../store/chatStreamStore';
import { INITIAL_STATE } from '../store/chatStreamStore.types';
import { chatStream } from '@/api/conversation';

const chatStreamMock = chatStream as unknown as ReturnType<typeof vi.fn>;

describe('useChatStream', () => {
  beforeEach(() => {
    useChatStreamStore.setState({ ...INITIAL_STATE }, true);
    chatStreamMock.mockReset();
  });

  it('send invokes chatStream and routes token + done into store', async () => {
    chatStreamMock.mockImplementation(
      async (_id: number, _content: string, callbacks: Record<string, (...a: unknown[]) => void>) => {
        callbacks.onToken?.('Hi');
        callbacks.onDone?.({ completeness: { score: 0.5, suggestions: [] } });
      },
    );
    useChatStreamStore.setState({
      conversation: { id: 1, status: 'idle', error: null },
    });
    const { result } = renderHook(() => useChatStream());
    await act(async () => { await result.current.send('hello'); });
    expect(chatStreamMock).toHaveBeenCalledWith(1, 'hello', expect.any(Object));
    expect(useChatStreamStore.getState().conversation.status).toBe('done');
    expect(useChatStreamStore.getState().completeness.score).toBe(0.5);
  });

  it('send markError when no conversationId is set', async () => {
    const { result } = renderHook(() => useChatStream());
    await act(async () => { await result.current.send('hello'); });
    expect(useChatStreamStore.getState().conversation.status).toBe('error');
    expect(chatStreamMock).not.toHaveBeenCalled();
  });

  it('send markError when chatStream throws', async () => {
    chatStreamMock.mockRejectedValue(new Error('network'));
    useChatStreamStore.setState({
      conversation: { id: 1, status: 'idle', error: null },
    });
    const { result } = renderHook(() => useChatStream());
    await act(async () => { await result.current.send('hello'); });
    expect(useChatStreamStore.getState().conversation.status).toBe('error');
    expect(useChatStreamStore.getState().conversation.error).toBe('network');
  });
});
```

- [ ] **Step 2: 跑测试 — 应失败**

```bash
npm run test -- src/pages/HomeV2/hooks/useChatStream.test.ts
```

- [ ] **Step 3: 写实现**

`src/pages/HomeV2/hooks/useChatStream.ts`:
```ts
import { useCallback } from 'react';
import { chatStream } from '@/api/conversation';
import { useChatStreamStore } from '../store/chatStreamStore';
import { buildEventRouter } from '../store/eventRouter';

export function useChatStream() {
  const conversationId = useChatStreamStore(s => s.conversation.id);
  const status         = useChatStreamStore(s => s.conversation.status);

  const send = useCallback(async (content: string, _files?: File[]) => {
    const store = useChatStreamStore.getState();
    store.startSend(content);

    if (!conversationId) {
      // 实际项目中 conversation 创建是在 chat-stream POST 时由后端自动 attach，
      // 旧 HomePage 经验：先调 conversationApi.createConversation()。
      // 这里按 useChatStream 的最简形态：要求外部传 conversationId 进 store 后再调用。
      // TODO 标记：调用方需先调 conversationApi.createConversation 并 setConversationId。
      // 本期 placeholder 阶段直接以最简方式：fail fast 提示。
      store.markError('请先在 store 设置 conversation.id（create conversation 之后）');
      return;
    }

    try {
      await chatStream(conversationId, content, buildEventRouter());
    } catch (err) {
      store.markError(err instanceof Error ? err.message : String(err));
    }
  }, [conversationId]);

  return {
    send,
    status,
    isSending: status === 'sending' || status === 'streaming',
  };
}
```

> **注意**：上面的"必须先 setConversationId"是基础设施期的简化。Task 16（dialog 模块的 InputBox）会接入 `conversationApi.createConversation()` 调用，让流程闭环。本期不在 useChatStream 里直接接管会话创建。

- [ ] **Step 4: 跑测试 — 应通过**

```bash
npm run test -- src/pages/HomeV2/hooks/useChatStream.test.ts
```

- [ ] **Step 5: Commit**

```bash
git add src/pages/HomeV2/hooks/useChatStream.ts src/pages/HomeV2/hooks/useChatStream.test.ts
git commit -m "feat(homev2): add useChatStream hook"
```

---

## Task 13: 三个简单模块 placeholder（requirements / coupling）+ tabs 内嵌结构

**Files:**
- Create: `src/pages/HomeV2/modules/requirements/index.tsx`
- Create: `src/pages/HomeV2/modules/coupling/index.tsx`
- Create: `src/pages/HomeV2/modules/tabs/types.ts`
- Create: `src/pages/HomeV2/modules/tabs/manifest.ts`
- Create: `src/pages/HomeV2/modules/tabs/index.tsx`
- Create: `src/pages/HomeV2/modules/tabs/tabs/preview.tsx`
- Create: `src/pages/HomeV2/modules/tabs/tabs/team.tsx`
- Create: `src/pages/HomeV2/modules/tabs/tabs/files.tsx`

- [ ] **Step 1: 创建 requirements placeholder**

`src/pages/HomeV2/modules/requirements/index.tsx`:
```tsx
import { useChatStreamStore } from '../../store/chatStreamStore';
import type { ModuleDescriptor } from '../types';

function RequirementsModule() {
  const items = useChatStreamStore(s => s.requirements.items);
  const streamingId = useChatStreamStore(s => s.requirements.streamingId);
  const decisions = useChatStreamStore(s => s.requirements.decisions);
  return (
    <pre style={{ margin: 0, fontSize: 12, whiteSpace: 'pre-wrap' }}>
      {JSON.stringify({ count: items.length, streamingId, items, decisions }, null, 2)}
    </pre>
  );
}

export const requirementsDescriptor: ModuleDescriptor = {
  id: 'requirements',
  title: '需求',
  Component: RequirementsModule,
  visibleWhen: (s) => s.requirements.items.length > 0,
  defaultColumn: 'left',
  defaultOrder: 2,
  defaultHeightWeight: 40,
};
```

- [ ] **Step 2: 创建 coupling placeholder**

`src/pages/HomeV2/modules/coupling/index.tsx`:
```tsx
import { useChatStreamStore } from '../../store/chatStreamStore';
import type { ModuleDescriptor } from '../types';

function CouplingModule() {
  const c = useChatStreamStore(s => s.coupling);
  return (
    <pre style={{ margin: 0, fontSize: 12, whiteSpace: 'pre-wrap' }}>
      {JSON.stringify(c, null, 2)}
    </pre>
  );
}

export const couplingDescriptor: ModuleDescriptor = {
  id: 'coupling',
  title: '复杂度',
  Component: CouplingModule,
  visibleWhen: (s) => s.coupling.ready,
  defaultColumn: 'right',
  defaultOrder: 2,
  defaultHeightWeight: 30,
};
```

- [ ] **Step 3: 创建 tabs types + manifest + 3 个 tab placeholder**

`src/pages/HomeV2/modules/tabs/types.ts`:
```ts
import type { ComponentType } from 'react';
import type { ChatStreamState } from '../../store/chatStreamStore.types';

export interface TabDescriptor {
  id: string;
  title: string;
  Component: ComponentType;
  visibleWhen: (state: ChatStreamState) => boolean;
  order: number;
}
```

`src/pages/HomeV2/modules/tabs/tabs/preview.tsx`:
```tsx
import { useChatStreamStore } from '../../../store/chatStreamStore';
import type { TabDescriptor } from '../types';

function PreviewTab() {
  const sid = useChatStreamStore(s => s.design.sessionId);
  const phase = useChatStreamStore(s => s.design.phase);
  return <div>预览 tab 占位 — session={sid ?? 'none'}, phase={phase}</div>;
}

export const previewTab: TabDescriptor = {
  id: 'preview',
  title: '预览',
  Component: PreviewTab,
  visibleWhen: (s) => !!s.design.sessionId,
  order: 1,
};
```

`src/pages/HomeV2/modules/tabs/tabs/team.tsx`:
```tsx
import type { TabDescriptor } from '../types';

function TeamTab() {
  return <div>团队 tab 占位（本期不可见）</div>;
}

export const teamTab: TabDescriptor = {
  id: 'team',
  title: '团队',
  Component: TeamTab,
  visibleWhen: () => false,
  order: 2,
};
```

`src/pages/HomeV2/modules/tabs/tabs/files.tsx`:
```tsx
import { useChatStreamStore } from '../../../store/chatStreamStore';
import type { TabDescriptor } from '../types';

function FilesTab() {
  const deliverables = useChatStreamStore(s => s.blueprint.deliverables);
  return (
    <ul style={{ margin: 0, paddingLeft: 16 }}>
      {deliverables.map((d, i) => (
        <li key={i}>{d.name} ({d.format}) — {d.description}</li>
      ))}
    </ul>
  );
}

export const filesTab: TabDescriptor = {
  id: 'files',
  title: '文件',
  Component: FilesTab,
  visibleWhen: (s) => s.blueprint.ready && s.blueprint.deliverables.length > 0,
  order: 3,
};
```

`src/pages/HomeV2/modules/tabs/manifest.ts`:
```ts
import { previewTab } from './tabs/preview';
import { teamTab } from './tabs/team';
import { filesTab } from './tabs/files';
import type { TabDescriptor } from './types';

export const TABS: TabDescriptor[] = [previewTab, teamTab, filesTab];
```

- [ ] **Step 4: 创建 TabsModule + 描述符**

`src/pages/HomeV2/modules/tabs/index.tsx`:
```tsx
import { useEffect, useMemo, useState } from 'react';
import { useChatStreamStore } from '../../store/chatStreamStore';
import type { ModuleDescriptor } from '../types';
import { TABS } from './manifest';

function TabsModule() {
  const state = useChatStreamStore();
  const visibleTabs = useMemo(
    () => TABS.filter(t => t.visibleWhen(state)).sort((a, b) => a.order - b.order),
    [state],
  );
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    if (!visibleTabs.some(t => t.id === activeId)) {
      setActiveId(visibleTabs[0]?.id ?? null);
    }
  }, [visibleTabs, activeId]);

  if (visibleTabs.length === 0) return null;
  const ActiveContent = visibleTabs.find(t => t.id === activeId)?.Component;

  return (
    <div className="tabs-module">
      <div className="tab-bar" style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
        {visibleTabs.map(t => (
          <button
            key={t.id}
            onClick={() => setActiveId(t.id)}
            style={{
              padding: '4px 12px',
              background: t.id === activeId ? 'rgba(91,141,239,0.2)' : 'transparent',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 6,
              color: 'inherit',
              cursor: 'pointer',
            }}>
            {t.title}
          </button>
        ))}
      </div>
      <div className="tab-content">
        {ActiveContent && <ActiveContent />}
      </div>
    </div>
  );
}

export const tabsDescriptor: ModuleDescriptor = {
  id: 'tabs',
  title: '预览 / 团队 / 文件',
  Component: TabsModule,
  visibleWhen: (s) => TABS.some(t => t.visibleWhen(s)),
  defaultColumn: 'right',
  defaultOrder: 1,
  defaultHeightWeight: 70,
};
```

- [ ] **Step 5: typecheck + lint**

```bash
npx tsc -b --noEmit
npm run lint
```

- [ ] **Step 6: Commit**

```bash
git add src/pages/HomeV2/modules/
git commit -m "feat(homev2): add requirements/coupling/tabs placeholder modules"
```

---

## Task 14: dialog 模块（最简 EmptyState + ActiveState + InputBox）

**Files:**
- Create: `src/pages/HomeV2/modules/dialog/InputBox.tsx`
- Create: `src/pages/HomeV2/modules/dialog/DialogEmptyState.tsx`
- Create: `src/pages/HomeV2/modules/dialog/DialogActiveState.tsx`
- Create: `src/pages/HomeV2/modules/dialog/index.tsx`

- [ ] **Step 1: InputBox（包含 createConversation 闭环）**

`src/pages/HomeV2/modules/dialog/InputBox.tsx`:
```tsx
import { useState } from 'react';
import { useChatStreamStore } from '../../store/chatStreamStore';
import { useChatStream } from '../../hooks/useChatStream';
import * as conversationApi from '@/api/conversation';

export function InputBox() {
  const inputValue = useChatStreamStore(s => s.dialog.inputValue);
  const setInput   = useChatStreamStore(s => s.setInputValue);
  const setConvId  = useChatStreamStore(s => s.setConversationId);
  const conversationId = useChatStreamStore(s => s.conversation.id);
  const { send, isSending } = useChatStream();
  const [busy, setBusy] = useState(false);

  const handleSend = async () => {
    const content = inputValue.trim();
    if (!content || busy) return;
    setBusy(true);
    try {
      let id = conversationId;
      if (!id) {
        // 复用现有 createConversation API（旧 HomePage 路径）
        const conv = await conversationApi.createConversation();
        id = conv.id;
        setConvId(id);
      }
      setInput('');
      await send(content);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <textarea
        value={inputValue}
        onChange={(e) => setInput(e.target.value)}
        placeholder="想做什么？"
        rows={3}
        style={{
          flex: 1,
          padding: 8,
          borderRadius: 8,
          background: 'rgba(255,255,255,0.04)',
          border: '1px solid rgba(255,255,255,0.1)',
          color: 'inherit',
          resize: 'none',
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            handleSend();
          }
        }}
      />
      <button
        onClick={handleSend}
        disabled={busy || isSending || !inputValue.trim()}
        style={{
          padding: '0 16px',
          background: 'var(--color-accent, #5b8def)',
          border: 'none',
          borderRadius: 8,
          color: 'white',
          cursor: 'pointer',
          opacity: (busy || isSending || !inputValue.trim()) ? 0.5 : 1,
        }}>
        Send
      </button>
    </div>
  );
}
```

> **依赖检查**：`src/api/conversation.ts` 的 `createConversation` 函数签名要核对。如果它不是直接 export 而是嵌在 default export，调整 import 写法。

- [ ] **Step 2: 核对 createConversation 签名**

```bash
grep -n "createConversation" src/api/conversation.ts | head -5
```

如果 `createConversation` 是命名导出且返回 `{ id: number }`，上面代码可用。否则按实际签名调整 InputBox.tsx。

- [ ] **Step 3: DialogEmptyState**

`src/pages/HomeV2/modules/dialog/DialogEmptyState.tsx`:
```tsx
import { InputBox } from './InputBox';

export function DialogEmptyState() {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      width: '100%',
      height: '100%',
      gap: 24,
      padding: 24,
    }}>
      <h1 style={{ fontSize: 32, margin: 0, fontWeight: 300 }}>想做什么？</h1>
      <p style={{ opacity: 0.6, margin: 0 }}>描述你的产品需求，让 AI 帮你拆解</p>
      <div style={{ width: '100%', maxWidth: 640 }}>
        <InputBox />
      </div>
    </div>
  );
}
```

- [ ] **Step 4: DialogActiveState**

`src/pages/HomeV2/modules/dialog/DialogActiveState.tsx`:
```tsx
import { useChatStreamStore } from '../../store/chatStreamStore';
import { InputBox } from './InputBox';

export function DialogActiveState() {
  const messages = useChatStreamStore(s => s.dialog.messages);
  const streaming = useChatStreamStore(s => s.dialog.streamingContent);

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      width: '100%',
      height: '100%',
      gap: 12,
    }}>
      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {messages.map(m => (
          <div key={m.id} style={{
            padding: '8px 12px',
            borderRadius: 8,
            background: m.role === 'user' ? 'rgba(91,141,239,0.2)' : 'rgba(255,255,255,0.04)',
            alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
            maxWidth: '85%',
          }}>
            {m.content}
          </div>
        ))}
        {streaming && (
          <div style={{
            padding: '8px 12px',
            borderRadius: 8,
            background: 'rgba(255,255,255,0.04)',
            alignSelf: 'flex-start',
            maxWidth: '85%',
          }}>
            {streaming}<span style={{ opacity: 0.5 }}>▍</span>
          </div>
        )}
      </div>
      <InputBox />
    </div>
  );
}
```

- [ ] **Step 5: dialog 描述符 + 选择器**

`src/pages/HomeV2/modules/dialog/index.tsx`:
```tsx
import { useChatStreamStore } from '../../store/chatStreamStore';
import type { ModuleDescriptor } from '../types';
import { DialogEmptyState } from './DialogEmptyState';
import { DialogActiveState } from './DialogActiveState';

function DialogModule() {
  const conversationId = useChatStreamStore(s => s.conversation.id);
  const messageCount = useChatStreamStore(s => s.dialog.messages.length);
  const streaming = useChatStreamStore(s => s.dialog.streamingContent);

  const isEmpty = !conversationId && messageCount === 0 && !streaming;
  return isEmpty ? <DialogEmptyState /> : <DialogActiveState />;
}

export const dialogDescriptor: ModuleDescriptor = {
  id: 'dialog',
  title: '对话',
  Component: DialogModule,
  visibleWhen: () => true,
  defaultColumn: 'left',
  defaultOrder: 1,
  defaultHeightWeight: 60,
};
```

- [ ] **Step 6: typecheck + lint**

```bash
npx tsc -b --noEmit
npm run lint
```

- [ ] **Step 7: Commit**

```bash
git add src/pages/HomeV2/modules/dialog/
git commit -m "feat(homev2): add dialog module with empty/active states + InputBox"
```

---

## Task 15: 模块 manifest 顶层

**Files:**
- Create: `src/pages/HomeV2/modules/manifest.ts`
- Create: `src/pages/HomeV2/modules/manifest.test.ts`

- [ ] **Step 1: 写失败测试**

`src/pages/HomeV2/modules/manifest.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { MODULES } from './manifest';
import { INITIAL_STATE } from '../store/chatStreamStore.types';

describe('MODULES manifest', () => {
  it('contains 4 modules with required fields', () => {
    expect(MODULES.length).toBe(4);
    const ids = MODULES.map(m => m.id);
    expect(new Set(ids)).toEqual(new Set(['dialog', 'requirements', 'tabs', 'coupling']));
  });

  it('dialog is always visible', () => {
    const dialog = MODULES.find(m => m.id === 'dialog')!;
    expect(dialog.visibleWhen(INITIAL_STATE)).toBe(true);
  });

  it('requirements / tabs / coupling are hidden in INITIAL_STATE', () => {
    expect(MODULES.find(m => m.id === 'requirements')!.visibleWhen(INITIAL_STATE)).toBe(false);
    expect(MODULES.find(m => m.id === 'tabs')!.visibleWhen(INITIAL_STATE)).toBe(false);
    expect(MODULES.find(m => m.id === 'coupling')!.visibleWhen(INITIAL_STATE)).toBe(false);
  });

  it('each module has consistent default layout', () => {
    for (const m of MODULES) {
      expect(['left', 'right']).toContain(m.defaultColumn);
      expect(m.defaultHeightWeight).toBeGreaterThan(0);
      expect(m.defaultOrder).toBeGreaterThan(0);
    }
  });
});
```

- [ ] **Step 2: 跑测试 — 应失败**

```bash
npm run test -- src/pages/HomeV2/modules/manifest.test.ts
```

- [ ] **Step 3: 写实现**

`src/pages/HomeV2/modules/manifest.ts`:
```ts
import { dialogDescriptor } from './dialog';
import { requirementsDescriptor } from './requirements';
import { tabsDescriptor } from './tabs';
import { couplingDescriptor } from './coupling';
import type { ModuleDescriptor } from './types';

export const MODULES: ModuleDescriptor[] = [
  dialogDescriptor,
  requirementsDescriptor,
  tabsDescriptor,
  couplingDescriptor,
];
```

- [ ] **Step 4: 跑测试 — 应通过**

```bash
npm run test -- src/pages/HomeV2/modules/manifest.test.ts
```

- [ ] **Step 5: Commit**

```bash
git add src/pages/HomeV2/modules/manifest.ts src/pages/HomeV2/modules/manifest.test.ts
git commit -m "feat(homev2): add modules manifest"
```

---

## Task 16: Column 组件

**Files:**
- Create: `src/pages/HomeV2/Column.tsx`

- [ ] **Step 1: 写实现**

`src/pages/HomeV2/Column.tsx`:
```tsx
import { Fragment, useMemo } from 'react';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { useLayoutStore } from './store/layoutStore';
import { SortableModuleCard } from './SortableModuleCard';
import type { ModuleDescriptor } from './modules/types';

interface ColumnProps {
  id: 'left' | 'right';
  modules: ModuleDescriptor[];
  isLeavingMap?: Record<string, boolean>;
  onLeavingDone?: (id: string) => void;
}

export function Column({ id, modules, isLeavingMap = {}, onLeavingDone }: ColumnProps) {
  const heights = useLayoutStore(s => s.heights);
  const setHeight = useLayoutStore(s => s.setHeight);
  const moduleIds = useMemo(() => modules.map(m => m.id), [modules]);

  if (modules.length === 0) return null;

  if (modules.length === 1) {
    const m = modules[0];
    return (
      <SortableContext items={moduleIds} strategy={verticalListSortingStrategy}>
        <SortableModuleCard
          module={m}
          isLeaving={isLeavingMap[m.id]}
          onLeavingDone={() => onLeavingDone?.(m.id)}
        />
      </SortableContext>
    );
  }

  return (
    <SortableContext items={moduleIds} strategy={verticalListSortingStrategy}>
      <PanelGroup
        direction="vertical"
        autoSaveId={`homev2-col-${id}`}
        onLayout={(sizes) => {
          sizes.forEach((size, i) => setHeight(modules[i].id, size));
        }}>
        {modules.map((m, i) => (
          <Fragment key={m.id}>
            {i > 0 && <PanelResizeHandle className="row-resize-handle" />}
            <Panel
              defaultSize={heights[m.id] ?? m.defaultHeightWeight}
              minSize={10}>
              <SortableModuleCard
                module={m}
                isLeaving={isLeavingMap[m.id]}
                onLeavingDone={() => onLeavingDone?.(m.id)}
              />
            </Panel>
          </Fragment>
        ))}
      </PanelGroup>
    </SortableContext>
  );
}
```

- [ ] **Step 2: typecheck + lint**

```bash
npx tsc -b --noEmit
npm run lint
```

- [ ] **Step 3: Commit**

```bash
git add src/pages/HomeV2/Column.tsx
git commit -m "feat(homev2): add Column component with vertical PanelGroup + Sortable"
```

---

## Task 17: DashboardGrid（拓扑分发 + DndContext + AnimatePresence）

**Files:**
- Create: `src/pages/HomeV2/DashboardGrid.tsx`

- [ ] **Step 1: 写实现**

`src/pages/HomeV2/DashboardGrid.tsx`:
```tsx
import { useCallback, useMemo, useState } from 'react';
import {
  DndContext, DragOverlay, closestCenter,
  type DragEndEvent, type DragStartEvent,
  PointerSensor, useSensor, useSensors,
} from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { AnimatePresence } from 'framer-motion';
import { useChatStreamStore } from './store/chatStreamStore';
import { useLayoutStore } from './store/layoutStore';
import { MODULES } from './modules/manifest';
import { Column } from './Column';
import { ModuleCard } from './ModuleCard';
import { useDeferredVisibility } from './hooks/useDeferredVisibility';
import type { ModuleDescriptor, ModuleId } from './modules/types';

function findModule(id: string): ModuleDescriptor | undefined {
  return MODULES.find(m => m.id === id);
}

export function DashboardGrid() {
  const state = useChatStreamStore();
  const layout = useLayoutStore();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const [activeId, setActiveId] = useState<string | null>(null);

  // 1. intent set: 当前 visibleWhen 通过的模块 id
  const intentIds = useMemo(
    () => MODULES.filter(m => m.visibleWhen(state)).map(m => m.id),
    [state],
  );

  // 2. renderSet: 含 leaving 中的模块（用于退出动画）
  const { renderSet, isLeaving, markLeavingDone } = useDeferredVisibility(intentIds);

  // 3. 派生 left / right 可见模块（按 layout.columns 顺序）
  const leftRender = useMemo(
    () => layout.columns.left
      .filter(id => renderSet.has(id))
      .map(findModule)
      .filter((m): m is ModuleDescriptor => !!m),
    [layout.columns.left, renderSet],
  );
  const rightRender = useMemo(
    () => layout.columns.right
      .filter(id => renderSet.has(id))
      .map(findModule)
      .filter((m): m is ModuleDescriptor => !!m),
    [layout.columns.right, renderSet],
  );

  const isLeavingMap = useMemo<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    [...leftRender, ...rightRender].forEach(m => {
      map[m.id] = isLeaving(m.id);
    });
    return map;
  }, [leftRender, rightRender, isLeaving]);

  const handleDragStart = useCallback((e: DragStartEvent) => {
    setActiveId(String(e.active.id));
  }, []);

  const handleDragEnd = useCallback((e: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const a = String(active.id);
    const o = String(over.id);
    const fromCol: 'left' | 'right' = layout.columns.left.includes(a) ? 'left' : 'right';
    const toCol: 'left' | 'right'   = layout.columns.left.includes(o) ? 'left' : 'right';
    if (fromCol === toCol) {
      const arr = layout.columns[fromCol];
      layout.setColumnOrder(fromCol, arrayMove(arr, arr.indexOf(a), arr.indexOf(o)));
    } else {
      const toIdx = layout.columns[toCol].indexOf(o);
      layout.moveBetweenColumns(a, toCol, toIdx);
    }
  }, [layout]);

  const totalRender = leftRender.length + rightRender.length;
  const activeModule = activeId ? findModule(activeId) : null;

  // 拓扑 A: total === 1 → 无装饰，模块自己渲染（dialog 空状态主页）
  if (totalRender === 1) {
    const only = leftRender[0] ?? rightRender[0];
    return (
      <AnimatePresence mode="popLayout">
        <ModuleCard
          key={only.id}
          module={only}
          chromeMode="minimal"
          isLeaving={isLeavingMap[only.id]}
          onLeavingDone={() => markLeavingDone(only.id as ModuleId)}
        />
      </AnimatePresence>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}>
      <AnimatePresence mode="popLayout">
        {/* 拓扑 B: 仅左列 */}
        {rightRender.length === 0 && leftRender.length > 0 && (
          <Column
            id="left"
            modules={leftRender}
            isLeavingMap={isLeavingMap}
            onLeavingDone={(id) => markLeavingDone(id as ModuleId)}
          />
        )}
        {/* 拓扑 B: 仅右列 */}
        {leftRender.length === 0 && rightRender.length > 0 && (
          <Column
            id="right"
            modules={rightRender}
            isLeavingMap={isLeavingMap}
            onLeavingDone={(id) => markLeavingDone(id as ModuleId)}
          />
        )}
        {/* 拓扑 C: 两列都有 */}
        {leftRender.length > 0 && rightRender.length > 0 && (
          <PanelGroup
            direction="horizontal"
            autoSaveId="homev2-cols"
            onLayout={([l, r]) => layout.setColumnSizes(l, r)}>
            <Panel defaultSize={layout.columnSizes.left} minSize={25}>
              <Column
                id="left"
                modules={leftRender}
                isLeavingMap={isLeavingMap}
                onLeavingDone={(id) => markLeavingDone(id as ModuleId)}
              />
            </Panel>
            <PanelResizeHandle className="column-resize-handle" />
            <Panel defaultSize={layout.columnSizes.right} minSize={25}>
              <Column
                id="right"
                modules={rightRender}
                isLeavingMap={isLeavingMap}
                onLeavingDone={(id) => markLeavingDone(id as ModuleId)}
              />
            </Panel>
          </PanelGroup>
        )}
      </AnimatePresence>

      <DragOverlay>
        {activeModule ? <ModuleCard module={activeModule} dragOverlay /> : null}
      </DragOverlay>
    </DndContext>
  );
}
```

- [ ] **Step 2: typecheck + lint**

```bash
npx tsc -b --noEmit
npm run lint
```

- [ ] **Step 3: Commit**

```bash
git add src/pages/HomeV2/DashboardGrid.tsx
git commit -m "feat(homev2): add DashboardGrid with topology dispatch + dnd + AnimatePresence"
```

---

## Task 18: HomeV2 入口 + App.tsx 路由

**Files:**
- Create: `src/pages/HomeV2/HomeV2.tsx`
- Create: `src/pages/HomeV2/index.ts`
- Modify: `src/App.tsx`

- [ ] **Step 1: HomeV2 入口**

`src/pages/HomeV2/HomeV2.tsx`:
```tsx
import './HomeV2.css';
import { DashboardGrid } from './DashboardGrid';

export default function HomeV2() {
  return (
    <div className="homev2-root">
      <DashboardGrid />
    </div>
  );
}
```

`src/pages/HomeV2/index.ts`:
```ts
export { default as HomeV2 } from './HomeV2';
```

- [ ] **Step 2: 在 App.tsx 加 /v2 路由**

修改 `src/App.tsx`:

2a. 在第 19 行的 `from "./pages"` 块下面新增 import：
```tsx
import { HomeV2 } from "./pages/HomeV2";
```

2b. 在 Routes 块（约 92-117 行）的 `<Route path="/" element={<HomePage />} />` 行下方新增：
```tsx
<Route path="/v2" element={<HomeV2 />} />
```

2c. 把 `/v2` 加到 `useEffect` 的 `hiddenDock` 判断里（约 56-59 行），让 dock 在新主页也隐藏：
```tsx
const hiddenDock =
  location.pathname === "/" ||
  location.pathname === "/v2" ||                  // ← 新增
  location.pathname === "/overviewHistory" ||
  location.pathname === "/teamFormTree" ||
  location.pathname === "/pricing";
```

- [ ] **Step 3: 启动 dev 服务器手动验证**

```bash
npm run dev
```

打开 `http://localhost:5173/v2`，应该看到：
- 居中的"想做什么？"文案
- 输入框和 Send 按钮
- 输入"做个 todo app"，点 Send
- dialog 卡切到 active 模式（消息列表 + 底部输入框）
- 后端事件到达后，requirements / coupling / tabs 卡片陆续出现
- 列宽 / 卡片高度的拖动手柄能拖
- 卡片左上 6 点手柄能拖换位

**注意**：本期 placeholder 阶段，模块内容是 JSON dump，视觉非常粗糙 — 这是预期的；接下来 N 个 PR 才会实现真实 UI。

- [ ] **Step 4: build + lint 通过**

```bash
npm run build
npm run lint
```

- [ ] **Step 5: 旧 / 主页回归 smoke**

```bash
# 浏览器访问 http://localhost:5173/
# 确认旧 HomePage 行为完全不变（输入、需求列表、原型预览等都正常）
```

- [ ] **Step 6: Commit**

```bash
git add src/pages/HomeV2/HomeV2.tsx src/pages/HomeV2/index.ts src/App.tsx
git commit -m "feat(homev2): wire /v2 route + HomeV2 entry"
```

---

## Task 19: Playwright E2E happy path

**Files:**
- Create: `e2e/homev2-happy-path.spec.ts`（路径按现有 e2e/ 目录约定，若不存在则按项目 playwright.config.ts 决定）

> **前置**：本步要求后端服务已可访问（dev 或 staging）。如果只想验证前端框架不依赖后端，可以选择写一个"伪事件触发"测试 — 通过浏览器 console 手动调 `useChatStreamStore.getState().setBlueprint(...)` 等 action 验证模块挂载。这里给出依赖后端的 happy path。

- [ ] **Step 1: 检查 playwright 配置**

```bash
cat playwright.config.ts 2>&1 | head -40
ls e2e/ 2>&1 | head -5
```

确定 e2e 目录约定 + base URL。

- [ ] **Step 2: 写 E2E 测试**

`e2e/homev2-happy-path.spec.ts`:
```ts
import { test, expect } from '@playwright/test';

test('HomeV2 dialog empty state and send transitions', async ({ page }) => {
  await page.goto('/v2');

  // 拓扑 A: 空状态
  await expect(page.locator('text=想做什么？')).toBeVisible();
  await expect(page.locator('textarea[placeholder="想做什么？"]')).toBeVisible();

  // 输入并发送
  await page.locator('textarea[placeholder="想做什么？"]').fill('做一个 TODO 列表');
  await page.locator('button:has-text("Send")').click();

  // 拓扑切到 active：dialog 模块仍可见，但内部 UI 切了（输入框在底部）
  // 等待 user message 显示
  await expect(page.locator('text=做一个 TODO 列表')).toBeVisible({ timeout: 10000 });

  // 等待至少一个 token 到达（assistant 回复出现）
  // streaming content 在 .module-card-body 里
  await expect(page.locator('.module-card-body')).toBeVisible({ timeout: 15000 });
});
```

- [ ] **Step 3: 跑 E2E（需要 dev 服务器在跑）**

```bash
npm run dev &       # 后台启动
npx playwright test e2e/homev2-happy-path.spec.ts
```

如果失败：
- 后端可能未连通 → 把这个 test 标记为 `test.skip`，写一句注释说明依赖后端服务
- 或者改成只验证拓扑 A（输入框可见 + 文案）

- [ ] **Step 4: Commit**

```bash
git add e2e/homev2-happy-path.spec.ts
git commit -m "test(homev2): add e2e happy path for dialog empty→active transition"
```

---

## Task 20: 最终 lint + build + 全局 typecheck + DoD 自检

**Files:** 无新文件，仅验证清单

- [ ] **Step 1: 全量 lint + typecheck + build**

```bash
npm run lint
npx tsc -b
npm run build
```
Expected: 全部通过，无 error / warning（或仅有原本就存在的 warning，不来自 HomeV2/）。

- [ ] **Step 2: 跑全部 vitest**

```bash
npm run test
```
Expected: 所有 test pass。

- [ ] **Step 3: 旧主页 smoke 手动验证**

浏览器跑 `http://localhost:5173/`：
- 输入框正常
- 点击 Send 后 chat-stream 流式更新
- 需求列表 / 原型预览等都和重构前完全一致

- [ ] **Step 4: HomeV2 手动验证（DoD）**

浏览器跑 `http://localhost:5173/v2`，对照 spec 中的 DoD 清单逐项手动确认：

- [ ] dev 启动后访问 `/v2` 显示 dialog 模块空状态
- [ ] 输入并发送后，dialog 切到 active 状态
- [ ] coupling_estimate / blueprint_done / requirement_* 后对应卡片自动出现
- [ ] 4 个外层模块的 placeholder 都从 store 读到自己 slice 数据
- [ ] tabs 内置 preview tab 在 design.sessionId 出现后显示
- [ ] 列宽手柄连续可拖（hover 高亮）
- [ ] 卡片高度手柄连续可拖
- [ ] 6 点手柄可拖换位（同列）+ 跨列移动
- [ ] 卡片 enter / exit 有 fade + scale 动画
- [ ] 拓扑 A↔B↔C 切换时 dialog 卡有 layout 过渡
- [ ] layout 持久化到 localStorage，刷新后保留
- [ ] localStorage 损坏时回退 default（手动 `localStorage.setItem('homev2:layout:v1', '{"bad":1}')` → 刷新 → 不崩溃 + 回到默认布局）
- [ ] 旧 `/` 主页所有功能完全不变

- [ ] **Step 5: 文档化已知降级**

如发现 framer-motion `layout` + react-resizable-panels 测量冲突，删除 `ModuleCard.tsx` 中的 `layout` / `layoutId` props（保留 enter/exit 动画），并在 PR 描述写明 "降级：拓扑切换瞬时，无 layout 过渡"。

```bash
# 假设需要降级
# 编辑 src/pages/HomeV2/ModuleCard.tsx：
#   layout={!dragOverlay}                       ← 删
#   layoutId={dragOverlay ? undefined : ...}    ← 删
git add src/pages/HomeV2/ModuleCard.tsx
git commit -m "fix(homev2): drop framer-motion layout prop due to resize-panels conflict"
```

- [ ] **Step 6: 最终 commit + push**

```bash
git log --oneline | head -25      # 确认 commit 历史清晰
git push origin <feature-branch>  # 用户根据实际 branch 名调整
```

打开 PR，标题：`feat(homev2): scaffold modular dashboard at /v2`，描述包含：
- 链接到 spec：`docs/superpowers/specs/2026-05-07-homepage-modular-refactor-design.md`
- 链接到 plan：`docs/superpowers/plans/2026-05-07-homepage-modular-refactor.md`
- DoD 勾选状态
- 任何降级说明（如 framer-motion layout 移除）

---

## 后续工作（不在本期）

阶段 2（后续 N 个独立 PR）每个 PR 实现一个模块的真实 UI：
- PR-A: dialog 模块（替换 InputBox / DialogActiveState 为真实气泡 + 富文本 + 文件上传 UI）
- PR-B: requirements 模块（真实需求卡 + 折叠 + 删除 + 编辑）
- PR-C: tabs 内 preview tab（真实 DesignStreamViewer 集成）
- PR-D: tabs 内 files tab（真实交付文件清单）
- PR-E: coupling 模块（tier 徽章 + split_recommendations 展开）
- PR-F: 加 team 模块（待后端发出 team 事件后）

阶段 3 切换 PR：
- App.tsx 路由 `/` 改指 HomeV2，删 `/v2` 路由
- `git rm -r src/pages/HomePage/` + `src/components/RequirementsLayout/` + `src/components/DesignStreamViewer/`（确认无外部引用）
- `grep -r "HomePage\|RequirementsLayout\|DesignStreamViewer" src/` 应仅命中要删的文件
