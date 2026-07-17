# 生命周期改版 Phase 1:ProjectShell + Stage3 执行模块 — 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 新增 `GET /api/v1/projects/{id}/lifecycle/` 聚合接口与前端 `/project/:id` 生命周期单壳,首个阶段模块为 Stage3 执行(双态:默认委托态 + 展开围观态)。

**Architecture:** 后端在 `ProjectViewSetExtended` 上加一个 `@action` 聚合 Project.phase + 最新 ExecutionRound + PreviewSession 得出五阶段 stage。前端 ProjectShell 持有 zustand `ProjectLifecycleStore` 与 Centrifugo 订阅(复用 `subscribeToExecution`),按 stage lazy-load 阶段模块;Stage3 事件→里程碑映射为纯函数,TeamFeed 消费。旧路由本阶段不删。

**Tech Stack:** Django 4 + DRF(backend 仓,分支 aliyun)/ React 18 + TS + Vite + zustand 4 + antd + centrifuge 5 + vitest(frontend 仓,分支 aliyun)。

## Global Constraints

- 两个独立 git 仓:后端任务在 `/Users/prayer/yiju/backend`,前端任务在 `/Users/prayer/yiju/frontend`;每个 Bash 命令显式 `cd` 绝对路径
- 后端测试:`cd /Users/prayer/yiju/backend && pytest tests/<file> -v`(sqlite 内存库);前端测试:`cd /Users/prayer/yiju/frontend && npx vitest run <file>`
- commit 遵循 Conventional Commits,禁止 AI 署名/Co-authored-by
- 前端不新增 Centrifugo namespace(只用已有 `execution`),避免 code 102
- realtime 单例 `getRealtimeClient()` 绝不销毁重建(历史事故 04d0ca7)
- 文案与设计稿一致:见 `frontend/design/lifecycle-redesign.pen` 第 3/4 屏;品牌色 #14c9c9 / #212536 / #676d8d
- Python 代码:懒加载 import、`_` 前缀内部函数、完整英文 docstring(项目规范)

---

### Task 1(backend):lifecycle 聚合接口

**Files:**
- Modify: `/Users/prayer/yiju/backend/api/views.py`(`ProjectViewSetExtended`,类定义在 api/views.py:2701)
- Test: `/Users/prayer/yiju/backend/tests/project_lifecycle_endpoint_test.py`(新建)

**Interfaces:**
- Consumes: `Project`(api/models.py:199,字段 `phase`/`status`/`progress`/`main_conversation`/`latest_execution_round_id`)、`ExecutionRound`(execution/models.py:13,字段 `status`/`execution_phase`/`round_number`/`started_at`/`completed_at`/`passed_requirements`/`total_requirements`/`user_acceptance`)、`PreviewSession.preview_url`(execution/models.py:766, property :890)
- Produces: `GET /api/v1/projects/{id}/lifecycle/` → JSON:
  ```json
  {
    "project_id": 1, "stage": "execute",
    "status": "in_progress", "phase": "working", "progress": 40,
    "conversation_id": 3,
    "round": {"id": "…uuid…", "status": "running", "execution_phase": "agents_running",
               "round_number": 2, "started_at": "…", "completed_at": null,
               "passed_requirements": 3, "total_requirements": 8},
    "preview_url": "https://p1234abcd.…/" 
  }
  ```
  `stage` ∈ `ideate | clarify | execute | accept | deliver`;`round`/`preview_url`/`conversation_id` 可为 null

- [ ] **Step 1: 写失败测试**

```python
"""Tests for the project lifecycle aggregation endpoint."""
import pytest
from unittest.mock import patch
from rest_framework.test import APIClient

from api.models import Project, Conversation
from api.views import ProjectViewSetExtended
from execution.models import ExecutionRound


@pytest.fixture()
def client_all_projects():
    """APIClient with tenant filtering bypassed (pattern from tests/team_endpoint_no_autoseed_test.py)."""
    with patch.object(
        ProjectViewSetExtended, "get_queryset", lambda self: Project.objects.all()
    ):
        yield APIClient()


@pytest.mark.django_db
def test_lifecycle_clarify_stage_without_round(client_all_projects):
    conv = Conversation.objects.create()
    project = Project.objects.create(
        name="p1", phase=Project.Phase.CONVERSATION, main_conversation=conv
    )
    resp = client_all_projects.get(f"/api/v1/projects/{project.id}/lifecycle/")
    assert resp.status_code == 200
    body = resp.json()
    assert body["stage"] == "clarify"
    assert body["conversation_id"] == conv.id
    assert body["round"] is None
    assert body["preview_url"] is None


@pytest.mark.django_db
def test_lifecycle_execute_stage_with_running_round(client_all_projects):
    project = Project.objects.create(name="p2", phase=Project.Phase.WORKING)
    rnd = ExecutionRound.objects.create(
        project=project, round_number=1, status="running",
        execution_phase="agents_running",
        passed_requirements=3, total_requirements=8,
    )
    project.latest_execution_round_id = str(rnd.id)
    project.save(update_fields=["latest_execution_round_id"])
    resp = client_all_projects.get(f"/api/v1/projects/{project.id}/lifecycle/")
    body = resp.json()
    assert body["stage"] == "execute"
    assert body["round"]["id"] == str(rnd.id)
    assert body["round"]["passed_requirements"] == 3


@pytest.mark.django_db
def test_lifecycle_accept_stage_when_round_completed_pending_acceptance(client_all_projects):
    project = Project.objects.create(name="p3", phase=Project.Phase.WORKING)
    rnd = ExecutionRound.objects.create(
        project=project, round_number=1, status="completed",
        user_acceptance="pending",
    )
    project.latest_execution_round_id = str(rnd.id)
    project.save(update_fields=["latest_execution_round_id"])
    resp = client_all_projects.get(f"/api/v1/projects/{project.id}/lifecycle/")
    assert resp.json()["stage"] == "accept"


@pytest.mark.django_db
def test_lifecycle_deliver_stage(client_all_projects):
    project = Project.objects.create(name="p4", phase=Project.Phase.DELIVERY)
    resp = client_all_projects.get(f"/api/v1/projects/{project.id}/lifecycle/")
    assert resp.json()["stage"] == "deliver"
```

注意:`Project.Phase` 的成员名以 api/models.py:321 实际定义为准(先 Read 该段;若成员是小写值 `Phase.CONVERSATION` 不存在,改用字符串 `"conversation"` 等)。`ExecutionRound.objects.create` 若因 TenantModelMixin 必填 tenant 报错,补 `tenant=None` 或按 mixin 定义处理——写代码前 Read execution/models.py:13-40 核对。

- [ ] **Step 2: 跑测试确认失败**

Run: `cd /Users/prayer/yiju/backend && pytest tests/project_lifecycle_endpoint_test.py -v`
Expected: 4 个测试全部 FAIL(404,路由不存在)

- [ ] **Step 3: 实现 @action**

在 `api/views.py` 的 `ProjectViewSetExtended` 类内追加(仿照 api/views.py:415 `confirm-team` 的 @action 写法;import 按该文件既有风格,`from rest_framework.decorators import action` 等已存在则不重复):

```python
    @action(detail=True, methods=["get"], url_path="lifecycle")
    def lifecycle(self, request, pk=None):
        """Aggregate project lifecycle state for the ProjectShell frontend.

        Returns:
            `Response`:
                stage (ideate|clarify|execute|accept|deliver), project meta,
                latest execution round summary and preview url.
        """
        project = self.get_object()
        round_obj = _get_latest_round(project)
        return Response(
            {
                "project_id": project.id,
                "stage": _derive_lifecycle_stage(project, round_obj),
                "status": project.status,
                "phase": project.phase,
                "progress": project.progress,
                "conversation_id": project.main_conversation_id,
                "round": _serialize_round_summary(round_obj),
                "preview_url": _get_preview_url(round_obj),
            }
        )
```

模块级私有函数(放在 `ProjectViewSetExtended` 类定义之前):

```python
def _get_latest_round(project):
    """Return the latest ExecutionRound of a project or None."""
    from execution.models import ExecutionRound

    if project.latest_execution_round_id:
        found = ExecutionRound.objects.filter(
            id=project.latest_execution_round_id
        ).first()
        if found is not None:
            return found
    return (
        ExecutionRound.objects.filter(project=project)
        .order_by("-round_number")
        .first()
    )


def _derive_lifecycle_stage(project, round_obj):
    """Map Project.phase + latest round state to the 5-stage lifecycle."""
    if project.phase == "delivery":
        return "deliver"
    if round_obj is not None and round_obj.status == "completed":
        if getattr(round_obj, "user_acceptance", "pending") == "pending":
            return "accept"
        return "deliver"
    if round_obj is not None and round_obj.status in ("pending", "running"):
        return "execute"
    if project.phase in ("team_building", "working"):
        return "execute"
    if project.phase == "conversation":
        return "clarify"
    return "ideate"


def _serialize_round_summary(round_obj):
    """Return a compact dict of the round for the lifecycle payload."""
    if round_obj is None:
        return None
    return {
        "id": str(round_obj.id),
        "status": round_obj.status,
        "execution_phase": round_obj.execution_phase,
        "round_number": round_obj.round_number,
        "started_at": round_obj.started_at.isoformat() if round_obj.started_at else None,
        "completed_at": round_obj.completed_at.isoformat() if round_obj.completed_at else None,
        "passed_requirements": round_obj.passed_requirements,
        "total_requirements": round_obj.total_requirements,
    }


def _get_preview_url(round_obj):
    """Return the running PreviewSession url for the round, if any."""
    if round_obj is None:
        return None
    from execution.models import PreviewSession

    session = (
        PreviewSession.objects.filter(execution_round=round_obj)
        .order_by("-id")
        .first()
    )
    if session is None:
        return None
    return session.preview_url or None
```

注意:`PreviewSession` 的 FK 字段名与排序键以 execution/models.py:766 附近原文为准(先 Read;若 FK 名不是 `execution_round` 或无自增 id 排序,按实际改)。

- [ ] **Step 4: 跑测试确认通过**

Run: `cd /Users/prayer/yiju/backend && pytest tests/project_lifecycle_endpoint_test.py -v`
Expected: 4 passed

- [ ] **Step 5: 回归**

Run: `cd /Users/prayer/yiju/backend && pytest tests/ -x -q --timeout=300 -k "project or lifecycle"`
Expected: 无新增失败

- [ ] **Step 6: Commit**

```bash
cd /Users/prayer/yiju/backend && git add api/views.py tests/project_lifecycle_endpoint_test.py && git commit -m "feat(api): project lifecycle aggregation endpoint"
```

---

### Task 2(frontend):lifecycle API 封装与类型

**Files:**
- Create: `/Users/prayer/yiju/frontend/src/api/lifecycle.ts`
- Test: `/Users/prayer/yiju/frontend/src/api/lifecycle.test.ts`

**Interfaces:**
- Consumes: `apiClient`(src/api/client.ts:14 默认导出 axios 实例)、`keysToCamelCase<T>`(src/api/utils.ts:22)
- Produces:
  ```ts
  export type LifecycleStage = "ideate" | "clarify" | "execute" | "accept" | "deliver";
  export interface LifecycleRoundSummary { id: string; status: string; executionPhase: string; roundNumber: number; startedAt: string | null; completedAt: string | null; passedRequirements: number; totalRequirements: number; }
  export interface ProjectLifecycle { projectId: number; stage: LifecycleStage; status: string; phase: string; progress: number; conversationId: number | null; round: LifecycleRoundSummary | null; previewUrl: string | null; }
  export async function getProjectLifecycle(projectId: number | string): Promise<ProjectLifecycle>
  ```

- [ ] **Step 1: 写失败测试**

```ts
import { describe, expect, it, vi } from "vitest";

vi.mock("./client", () => ({
  default: { get: vi.fn() },
}));

import apiClient from "./client";
import { getProjectLifecycle } from "./lifecycle";

describe("getProjectLifecycle", () => {
  it("fetches and camelizes the payload", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: {
        project_id: 7,
        stage: "execute",
        status: "in_progress",
        phase: "working",
        progress: 40,
        conversation_id: 3,
        round: {
          id: "r-1", status: "running", execution_phase: "agents_running",
          round_number: 2, started_at: null, completed_at: null,
          passed_requirements: 3, total_requirements: 8,
        },
        preview_url: null,
      },
    });
    const result = await getProjectLifecycle(7);
    expect(apiClient.get).toHaveBeenCalledWith("/projects/7/lifecycle/");
    expect(result.projectId).toBe(7);
    expect(result.round?.executionPhase).toBe("agents_running");
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `cd /Users/prayer/yiju/frontend && npx vitest run src/api/lifecycle.test.ts`
Expected: FAIL(模块不存在)

- [ ] **Step 3: 实现**

```ts
import apiClient from "./client";
import { keysToCamelCase } from "./utils";

export type LifecycleStage = "ideate" | "clarify" | "execute" | "accept" | "deliver";

export interface LifecycleRoundSummary {
  id: string;
  status: string;
  executionPhase: string;
  roundNumber: number;
  startedAt: string | null;
  completedAt: string | null;
  passedRequirements: number;
  totalRequirements: number;
}

export interface ProjectLifecycle {
  projectId: number;
  stage: LifecycleStage;
  status: string;
  phase: string;
  progress: number;
  conversationId: number | null;
  round: LifecycleRoundSummary | null;
  previewUrl: string | null;
}

export async function getProjectLifecycle(
  projectId: number | string,
): Promise<ProjectLifecycle> {
  const response = await apiClient.get(`/projects/${projectId}/lifecycle/`);
  return keysToCamelCase<ProjectLifecycle>(response.data);
}
```

注意:baseURL 是否含 `/api/v1` 以 client.ts 的 `API_BASE_URL` 原文为准(Read 后对齐路径写法,与 execution.ts:562 `/execution/rounds/…` 同风格)。

- [ ] **Step 4: 跑测试确认通过**

Run: `cd /Users/prayer/yiju/frontend && npx vitest run src/api/lifecycle.test.ts`
Expected: 1 passed。随后 `npx tsc --noEmit 2>&1 | head -20` 无新错误。

- [ ] **Step 5: Commit**

```bash
cd /Users/prayer/yiju/frontend && git add src/api/lifecycle.ts src/api/lifecycle.test.ts && git commit -m "feat(api): getProjectLifecycle client"
```

---

### Task 3(frontend):ProjectLifecycleStore 与事件→阶段状态机

**Files:**
- Create: `/Users/prayer/yiju/frontend/src/pages/ProjectShell/store/lifecycleStore.ts`
- Test: `/Users/prayer/yiju/frontend/src/pages/ProjectShell/store/lifecycleStore.test.ts`

**Interfaces:**
- Consumes: Task 2 的 `ProjectLifecycle` / `LifecycleStage` 类型;zustand `create`(范式同 src/pages/HomeV2/store/chatStreamStore.ts:126 裸 store + 外挂 actions)
- Produces:
  ```ts
  export const useLifecycleStore: /* zustand hook */ & {
    load(projectId: number | string): Promise<void>;
    applyExecutionEvent(eventType: string): void;   // SSE 事件名 → 可能的 stage 迁移
    reset(): void;
  }
  export function stageFromEvent(eventType: string, current: LifecycleStage): LifecycleStage
  ```
  state:`{ lifecycle: ProjectLifecycle | null; loading: boolean; error: string | null }`

- [ ] **Step 1: 写失败测试(状态机为主)**

```ts
import { describe, expect, it } from "vitest";
import { stageFromEvent } from "./lifecycleStore";

describe("stageFromEvent", () => {
  it("execution_started moves clarify -> execute", () => {
    expect(stageFromEvent("execution_started", "clarify")).toBe("execute");
  });
  it("round_completed moves execute -> accept", () => {
    expect(stageFromEvent("round_completed", "execute")).toBe("accept");
  });
  it("delivery_ready moves any -> deliver", () => {
    expect(stageFromEvent("delivery_ready", "accept")).toBe("deliver");
  });
  it("execution_failed keeps execute (rework stays in execute)", () => {
    expect(stageFromEvent("execution_failed", "execute")).toBe("execute");
  });
  it("unknown event keeps current stage", () => {
    expect(stageFromEvent("heartbeat", "execute")).toBe("execute");
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `cd /Users/prayer/yiju/frontend && npx vitest run src/pages/ProjectShell/store/lifecycleStore.test.ts`
Expected: FAIL

- [ ] **Step 3: 实现**

```ts
import { create } from "zustand";
import {
  getProjectLifecycle,
  type LifecycleStage,
  type ProjectLifecycle,
} from "@/api/lifecycle";

interface LifecycleState {
  lifecycle: ProjectLifecycle | null;
  loading: boolean;
  error: string | null;
}

const INITIAL_STATE: LifecycleState = {
  lifecycle: null,
  loading: false,
  error: null,
};

// 事件名来源: src/api/execution.ts SSEEventType(execution.ts:247)
const EVENT_STAGE_TRANSITIONS: Record<string, LifecycleStage> = {
  execution_started: "execute",
  execution_progress: "execute",
  round_completed: "accept",
  execution_completed: "accept",
  delivery_ready: "deliver",
};

export function stageFromEvent(
  eventType: string,
  current: LifecycleStage,
): LifecycleStage {
  return EVENT_STAGE_TRANSITIONS[eventType] ?? current;
}

const _inner = create<LifecycleState>()(() => ({ ...INITIAL_STATE }));

export const useLifecycleStore = Object.assign(_inner, {
  async load(projectId: number | string): Promise<void> {
    _inner.setState({ loading: true, error: null });
    try {
      const lifecycle = await getProjectLifecycle(projectId);
      _inner.setState({ lifecycle, loading: false });
    } catch (err) {
      _inner.setState({
        loading: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },
  applyExecutionEvent(eventType: string): void {
    const { lifecycle } = _inner.getState();
    if (!lifecycle) return;
    const next = stageFromEvent(eventType, lifecycle.stage);
    if (next !== lifecycle.stage) {
      _inner.setState({ lifecycle: { ...lifecycle, stage: next } });
    }
  },
  reset(): void {
    _inner.setState({ ...INITIAL_STATE });
  },
});
```

- [ ] **Step 4: 跑测试确认通过**

Run: `cd /Users/prayer/yiju/frontend && npx vitest run src/pages/ProjectShell/store/lifecycleStore.test.ts`
Expected: 5 passed

- [ ] **Step 5: Commit**

```bash
cd /Users/prayer/yiju/frontend && git add src/pages/ProjectShell/store/ && git commit -m "feat(shell): lifecycle store and event stage machine"
```

---

### Task 4(frontend):TeamFeed 事件→里程碑映射(纯函数)

**Files:**
- Create: `/Users/prayer/yiju/frontend/src/pages/ProjectShell/stages/execute/milestones.ts`
- Test: `/Users/prayer/yiju/frontend/src/pages/ProjectShell/stages/execute/milestones.test.ts`

**Interfaces:**
- Consumes: 无(纯函数;事件名对齐 execution.ts:247 SSEEventType)
- Produces:
  ```ts
  export interface Milestone { key: string; agentName: string | null; text: string; tone: "done" | "active" | "info"; at: number; }
  export function milestoneFromEvent(eventType: string, data: Record<string, unknown>, now?: number): Milestone | null
  ```
  返回 null 表示该事件不进入 TeamFeed(如 heartbeat/agent_thinking_delta)。

- [ ] **Step 1: 写失败测试**

```ts
import { describe, expect, it } from "vitest";
import { milestoneFromEvent } from "./milestones";

describe("milestoneFromEvent", () => {
  it("agent_completed becomes a done milestone with agent name", () => {
    const m = milestoneFromEvent("agent_completed", { agent_name: "后端 Agent" }, 1000);
    expect(m).toMatchObject({ tone: "done", agentName: "后端 Agent", at: 1000 });
    expect(m!.text).toContain("完成");
  });
  it("agent_started becomes an active milestone", () => {
    const m = milestoneFromEvent("agent_started", { agent_name: "前端 Agent" }, 1000);
    expect(m!.tone).toBe("active");
  });
  it("heartbeat is filtered out", () => {
    expect(milestoneFromEvent("heartbeat", {}, 1000)).toBeNull();
  });
  it("agent_thinking_delta is filtered out", () => {
    expect(milestoneFromEvent("agent_thinking_delta", {}, 1000)).toBeNull();
  });
  it("round_completed becomes info milestone", () => {
    const m = milestoneFromEvent("round_completed", {}, 1000);
    expect(m).toMatchObject({ tone: "info", agentName: null });
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `cd /Users/prayer/yiju/frontend && npx vitest run src/pages/ProjectShell/stages/execute/milestones.test.ts`
Expected: FAIL

- [ ] **Step 3: 实现**

```ts
export interface Milestone {
  key: string;
  agentName: string | null;
  text: string;
  tone: "done" | "active" | "info";
  at: number;
}

const IGNORED_EVENTS = new Set([
  "heartbeat",
  "connected",
  "agent_thinking",
  "agent_thinking_delta",
  "collaboration_message",
  "topology_update",
]);

interface MilestoneRule {
  tone: Milestone["tone"];
  text: (agentName: string | null) => string;
}

const RULES: Record<string, MilestoneRule> = {
  execution_started: { tone: "info", text: () => "团队已开工" },
  agent_started: { tone: "active", text: (a) => `${a ?? "Agent"} 开始工作` },
  agent_completed: { tone: "done", text: (a) => `${a ?? "Agent"} 完成了当前任务` },
  agent_error: { tone: "info", text: (a) => `${a ?? "Agent"} 遇到问题,正在重试` },
  artifact_created: { tone: "done", text: (a) => `${a ?? "团队"} 产出了新文件` },
  requirement_changed: { tone: "info", text: () => "需求进度更新" },
  round_completed: { tone: "info", text: () => "本轮工作完成,进入验收" },
  execution_completed: { tone: "info", text: () => "执行完成" },
  execution_failed: { tone: "info", text: () => "本轮未达标,自动返工中" },
  delivery_ready: { tone: "done", text: () => "交付物已就绪" },
};

let _seq = 0;

export function milestoneFromEvent(
  eventType: string,
  data: Record<string, unknown>,
  now: number = Date.now(),
): Milestone | null {
  if (IGNORED_EVENTS.has(eventType)) return null;
  const rule = RULES[eventType];
  if (!rule) return null;
  const agentName =
    typeof data.agent_name === "string" ? data.agent_name : null;
  _seq += 1;
  return {
    key: `${eventType}-${now}-${_seq}`,
    agentName,
    text: rule.text(agentName),
    tone: rule.tone,
    at: now,
  };
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `cd /Users/prayer/yiju/frontend && npx vitest run src/pages/ProjectShell/stages/execute/milestones.test.ts`
Expected: 5 passed

- [ ] **Step 5: Commit**

```bash
cd /Users/prayer/yiju/frontend && git add src/pages/ProjectShell/stages/execute/milestones.* && git commit -m "feat(shell): execution event to milestone mapping"
```

---

### Task 5(frontend):Stage3 执行模块组件(双态)

**Files:**
- Create: `/Users/prayer/yiju/frontend/src/pages/ProjectShell/stages/execute/ExecuteStage.tsx`
- Create: `/Users/prayer/yiju/frontend/src/pages/ProjectShell/stages/execute/ExecuteStage.module.css`
- Test: `/Users/prayer/yiju/frontend/src/pages/ProjectShell/stages/execute/ExecuteStage.test.tsx`

**Interfaces:**
- Consumes: `useLifecycleStore`(Task 3)、`milestoneFromEvent`/`Milestone`(Task 4)、`subscribeToExecution(roundId: string, handlers: ExecutionHandlers): () => void`(src/api/execution.ts:1250——实现前 Read 该处核对 `ExecutionHandlers` 的回调名,事件回调按实际接口接入)
- Produces: `export default function ExecuteStage({ roundId }: { roundId: string }): JSX.Element`
  - 默认委托态:大标题"AI 团队工作中"、副行"可以关闭页面,完成后通知你"、单行脉搏(最近一条 active 里程碑文本)、按钮"看看团队在干嘛"
  - 展开围观态:里程碑列表(倒序)+ 链接"旁听圆桌"(href `/round/{roundId}`)、"工作树"(`/workTree`)——Phase 1 复用旧路由作抽屉替身
  - 展开偏好存 localStorage key `project-shell:execute-expanded`

- [ ] **Step 1: 写失败测试**(mock 订阅,断言双态切换与文案)

```tsx
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/api/execution", () => ({
  subscribeToExecution: vi.fn(() => () => {}),
}));

import ExecuteStage from "./ExecuteStage";

function renderStage() {
  return render(
    <MemoryRouter>
      <ExecuteStage roundId="r-1" />
    </MemoryRouter>,
  );
}

describe("ExecuteStage", () => {
  it("renders calm state by default", () => {
    localStorage.removeItem("project-shell:execute-expanded");
    renderStage();
    expect(screen.getByText("AI 团队工作中")).toBeInTheDocument();
    expect(screen.getByText(/可以关闭页面/)).toBeInTheDocument();
    expect(screen.queryByText("团队动态")).not.toBeInTheDocument();
  });

  it("expands to feed view on toggle and persists preference", () => {
    localStorage.removeItem("project-shell:execute-expanded");
    renderStage();
    fireEvent.click(screen.getByText(/看看团队在干嘛/));
    expect(screen.getByText("团队动态")).toBeInTheDocument();
    expect(localStorage.getItem("project-shell:execute-expanded")).toBe("1");
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `cd /Users/prayer/yiju/frontend && npx vitest run src/pages/ProjectShell/stages/execute/ExecuteStage.test.tsx`
Expected: FAIL(组件不存在)

- [ ] **Step 3: 实现组件**

先 `Read /Users/prayer/yiju/frontend/src/api/execution.ts:1240-1320` 核对 `ExecutionHandlers` 回调签名,然后:

```tsx
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { subscribeToExecution } from "@/api/execution";
import { milestoneFromEvent, type Milestone } from "./milestones";
import styles from "./ExecuteStage.module.css";

const EXPANDED_KEY = "project-shell:execute-expanded";

export default function ExecuteStage({ roundId }: { roundId: string }) {
  const [expanded, setExpanded] = useState(
    () => localStorage.getItem(EXPANDED_KEY) === "1",
  );
  const [milestones, setMilestones] = useState<Milestone[]>([]);

  useEffect(() => {
    // 以 execution.ts 实际 ExecutionHandlers 接口为准接入;
    // 每收到一个事件调用 milestoneFromEvent,非 null 则 prepend。
    const push = (eventType: string, data: Record<string, unknown>) => {
      const m = milestoneFromEvent(eventType, data);
      if (m) setMilestones((prev) => [m, ...prev].slice(0, 50));
    };
    const cleanup = subscribeToExecution(roundId, {
      onEvent: (type: string, data: Record<string, unknown>) => push(type, data),
    } as never);
    return cleanup;
  }, [roundId]);

  const pulse = useMemo(
    () => milestones.find((m) => m.tone === "active") ?? milestones[0] ?? null,
    [milestones],
  );

  const toggle = () => {
    const next = !expanded;
    setExpanded(next);
    localStorage.setItem(EXPANDED_KEY, next ? "1" : "0");
  };

  if (!expanded) {
    return (
      <div className={styles.calm}>
        <span className={styles.dot} />
        <h1 className={styles.title}>AI 团队工作中</h1>
        <p className={styles.subtitle}>可以关闭页面,完成后通知你</p>
        {pulse && <p className={styles.pulse}>{pulse.text}</p>}
        <button type="button" className={styles.expandBtn} onClick={toggle}>
          看看团队在干嘛 ↓
        </button>
      </div>
    );
  }

  return (
    <div className={styles.open}>
      <div className={styles.summaryBar}>
        <h2 className={styles.summaryTitle}>AI 团队工作中</h2>
        <button type="button" className={styles.expandBtn} onClick={toggle}>
          收起 ↑
        </button>
      </div>
      <div className={styles.feed}>
        <p className={styles.feedLabel}>团队动态</p>
        <ul className={styles.feedList}>
          {milestones.map((m) => (
            <li key={m.key} className={styles.feedItem} data-tone={m.tone}>
              {m.agentName && <strong>{m.agentName}</strong>} {m.text}
            </li>
          ))}
        </ul>
      </div>
      <div className={styles.drawers}>
        <Link to={`/round/${roundId}`}>旁听圆桌</Link>
        <Link to="/workTree">工作树</Link>
      </div>
    </div>
  );
}
```

`ExecuteStage.module.css`(按设计稿第 3/4 屏,品牌色内联于 CSS 变量之外时用字面量;间距用内联/模块 css,不用 Tailwind 间距类——项目已知死代码陷阱):

```css
.calm { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 20px; min-height: 60vh; }
.dot { width: 14px; height: 14px; border-radius: 50%; background: #14c9c9; }
.title { font-size: 44px; color: #212536; font-weight: 400; margin: 0; }
.subtitle { font-size: 16px; color: #676d8d; margin: 0; }
.pulse { font-size: 13px; color: #9cacc9; margin: 16px 0 0; }
.expandBtn { margin-top: 24px; border: none; background: none; color: #0da5aa; font-size: 14px; font-weight: 500; cursor: pointer; }
.open { padding: 24px 40px; }
.summaryBar { display: flex; justify-content: space-between; align-items: center; }
.summaryTitle { font-size: 22px; color: #212536; font-weight: 400; }
.feedLabel { font-size: 13px; letter-spacing: 1.5px; color: #676d8d; }
.feedList { list-style: none; margin: 0; padding: 0; }
.feedItem { padding: 14px 0; border-bottom: 1px solid #f0f0f4; color: #676d8d; font-size: 14px; }
.feedItem strong { color: #212536; font-weight: 600; margin-right: 8px; }
.drawers { display: flex; gap: 28px; padding-top: 16px; }
.drawers a { color: #676d8d; font-size: 13px; text-decoration: underline; }
```

- [ ] **Step 4: 跑测试确认通过**

Run: `cd /Users/prayer/yiju/frontend && npx vitest run src/pages/ProjectShell/stages/execute/ExecuteStage.test.tsx`
Expected: 2 passed;`npx tsc --noEmit 2>&1 | head -20` 无新错误(若 `as never` 处类型报错,按 Read 到的真实 ExecutionHandlers 修正回调结构后去掉 as never)

- [ ] **Step 5: Commit**

```bash
cd /Users/prayer/yiju/frontend && git add src/pages/ProjectShell/stages/execute/ && git commit -m "feat(shell): dual-state ExecuteStage module"
```

---

### Task 6(frontend):ProjectShell 外壳 + LifecycleBar + 路由

**Files:**
- Create: `/Users/prayer/yiju/frontend/src/pages/ProjectShell/ProjectShell.tsx`
- Create: `/Users/prayer/yiju/frontend/src/pages/ProjectShell/LifecycleBar.tsx`
- Modify: `/Users/prayer/yiju/frontend/src/App.tsx`(新增 Route)
- Test: `/Users/prayer/yiju/frontend/src/pages/ProjectShell/ProjectShell.test.tsx`

**Interfaces:**
- Consumes: `useLifecycleStore`(Task 3)、`ExecuteStage`(Task 5,经 `React.lazy` 动态 import)
- Produces:
  - `export default function ProjectShell(): JSX.Element`(路由 `/project/:projectId`,`useParams`)
  - `export function LifecycleBar({ stage }: { stage: LifecycleStage }): JSX.Element` — 五项"① 说出需求…⑤ 交付上线",当前项高亮 #0da5aa
  - 非 execute 阶段 Phase 1 先渲染占位卡:clarify → 链接回 HomeV2 会话;accept/deliver → 链接 `/desk/{roundId}` 与 `/delivery`

- [ ] **Step 1: 写失败测试**

```tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

vi.mock("@/api/lifecycle", () => ({
  getProjectLifecycle: vi.fn().mockResolvedValue({
    projectId: 7, stage: "execute", status: "in_progress", phase: "working",
    progress: 40, conversationId: 3,
    round: { id: "r-1", status: "running", executionPhase: "agents_running",
      roundNumber: 1, startedAt: null, completedAt: null,
      passedRequirements: 0, totalRequirements: 5 },
    previewUrl: null,
  }),
}));
vi.mock("@/api/execution", () => ({ subscribeToExecution: vi.fn(() => () => {}) }));

import ProjectShell from "./ProjectShell";

describe("ProjectShell", () => {
  it("loads lifecycle and renders ExecuteStage for execute stage", async () => {
    render(
      <MemoryRouter initialEntries={["/project/7"]}>
        <Routes>
          <Route path="/project/:projectId" element={<ProjectShell />} />
        </Routes>
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(screen.getByText("AI 团队工作中")).toBeInTheDocument(),
    );
    expect(screen.getByText("③ 团队开工")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `cd /Users/prayer/yiju/frontend && npx vitest run src/pages/ProjectShell/ProjectShell.test.tsx`
Expected: FAIL

- [ ] **Step 3: 实现 LifecycleBar 与 ProjectShell**

`LifecycleBar.tsx`:

```tsx
import type { LifecycleStage } from "@/api/lifecycle";

const STEPS: Array<{ stage: LifecycleStage; label: string }> = [
  { stage: "ideate", label: "① 说出需求" },
  { stage: "clarify", label: "② 确认方向" },
  { stage: "execute", label: "③ 团队开工" },
  { stage: "accept", label: "④ 自动验收" },
  { stage: "deliver", label: "⑤ 交付上线" },
];

export function LifecycleBar({ stage }: { stage: LifecycleStage }) {
  return (
    <nav style={{ display: "flex", gap: 32, alignItems: "center" }}>
      {STEPS.map((s) => (
        <span
          key={s.stage}
          style={{
            fontSize: 13,
            color: s.stage === stage ? "#0da5aa" : "#9cacc9",
            fontWeight: s.stage === stage ? 600 : 400,
            textDecoration: s.stage === stage ? "underline" : "none",
          }}
        >
          {s.label}
        </span>
      ))}
    </nav>
  );
}
```

`ProjectShell.tsx`:

```tsx
import { lazy, Suspense, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { useLifecycleStore } from "./store/lifecycleStore";
import { LifecycleBar } from "./LifecycleBar";

const ExecuteStage = lazy(() => import("./stages/execute/ExecuteStage"));

export default function ProjectShell() {
  const { projectId } = useParams<{ projectId: string }>();
  const { lifecycle, loading, error } = useLifecycleStore();

  useEffect(() => {
    if (projectId) void useLifecycleStore.load(projectId);
    return () => useLifecycleStore.reset();
  }, [projectId]);

  if (loading || !lifecycle) {
    return <div style={{ padding: 80, color: "#676d8d" }}>{error ?? "加载中…"}</div>;
  }

  return (
    <div style={{ minHeight: "100vh", background: "#fff" }}>
      <header
        style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          padding: "16px 40px", borderBottom: "1px solid #f0f0f4",
        }}
      >
        <span style={{ fontSize: 20, fontWeight: 500, color: "#212536" }}>ONES</span>
        <LifecycleBar stage={lifecycle.stage} />
        <span />
      </header>
      <Suspense fallback={<div style={{ padding: 80 }}>…</div>}>
        {lifecycle.stage === "execute" && lifecycle.round ? (
          <ExecuteStage roundId={lifecycle.round.id} />
        ) : lifecycle.stage === "accept" && lifecycle.round ? (
          <StagePlaceholder text="验收报告" to={`/desk/${lifecycle.round.id}`} />
        ) : lifecycle.stage === "deliver" ? (
          <StagePlaceholder text="查看交付" to={`/delivery?projectId=${lifecycle.projectId}`} />
        ) : (
          <StagePlaceholder text="回到对话继续澄清" to="/" />
        )}
      </Suspense>
    </div>
  );
}

function StagePlaceholder({ text, to }: { text: string; to: string }) {
  return (
    <div style={{ padding: 80 }}>
      <Link to={to} style={{ color: "#0da5aa", fontSize: 15 }}>
        {text} →
      </Link>
    </div>
  );
}
```

`App.tsx`:在 workSpace 路由块旁(App.tsx:143 附近)新增,import 方式与该文件既有静态 import 一致:

```tsx
import ProjectShell from "./pages/ProjectShell/ProjectShell";
// ...
<Route path="/project/:projectId" element={<ProjectShell />} />
```

- [ ] **Step 4: 跑测试确认通过**

Run: `cd /Users/prayer/yiju/frontend && npx vitest run src/pages/ProjectShell/ && npx tsc --noEmit 2>&1 | head -20`
Expected: 全部 passed,无新类型错误

- [ ] **Step 5: 全量前端测试回归**

Run: `cd /Users/prayer/yiju/frontend && npm test`
Expected: 无新增失败

- [ ] **Step 6: Commit**

```bash
cd /Users/prayer/yiju/frontend && git add src/pages/ProjectShell/ src/App.tsx && git commit -m "feat(shell): ProjectShell route with LifecycleBar and stage switching"
```

---

### Task 7(frontend):壳内实时阶段推进(订阅接入 store)

**Files:**
- Modify: `/Users/prayer/yiju/frontend/src/pages/ProjectShell/ProjectShell.tsx`
- Test: `/Users/prayer/yiju/frontend/src/pages/ProjectShell/ProjectShell.test.tsx`(追加用例)

**Interfaces:**
- Consumes: `useLifecycleStore.applyExecutionEvent`(Task 3)、`subscribeToExecution`(execution.ts:1250)
- Produces: 壳层持有订阅——round 存在时订阅其 execution channel,事件到达时 ①`applyExecutionEvent(type)` 推进 stage,②`round_completed`/`delivery_ready` 时重新 `load(projectId)` 校正(spec:冲突以 lifecycle 接口为准)

- [ ] **Step 1: 追加失败测试**

```tsx
  it("advances stage when round_completed arrives", async () => {
    let capturedHandlers: Record<string, (t: string, d: object) => void> = {};
    vi.mocked(subscribeToExecution).mockImplementation(
      (_roundId: string, handlers: never) => {
        capturedHandlers = handlers as never;
        return () => {};
      },
    );
    render(/* 同上一个用例的 render */);
    await waitFor(() => screen.getByText("AI 团队工作中"));
    // 触发事件回调(按实际 ExecutionHandlers 接口名调用)
    act(() => capturedHandlers.onEvent("round_completed", {}));
    await waitFor(() =>
      expect(screen.getByText("④ 自动验收")).toHaveStyle({ color: "#0da5aa" }),
    );
  });
```

(import `act` 自 `@testing-library/react`;`subscribeToExecution` 已在文件顶 mock,此处 `vi.mocked` 重设实现。)

- [ ] **Step 2: 跑测试确认失败**

Run: `cd /Users/prayer/yiju/frontend && npx vitest run src/pages/ProjectShell/ProjectShell.test.tsx`
Expected: 新用例 FAIL

- [ ] **Step 3: 实现壳层订阅**

在 `ProjectShell` 组件内追加(位于现有 load useEffect 之后):

```tsx
  const roundId = lifecycle?.round?.id ?? null;
  useEffect(() => {
    if (!roundId || !projectId) return;
    const cleanup = subscribeToExecution(roundId, {
      onEvent: (type: string) => {
        useLifecycleStore.applyExecutionEvent(type);
        if (type === "round_completed" || type === "delivery_ready") {
          void useLifecycleStore.load(projectId);
        }
      },
    } as never);
    return cleanup;
  }, [roundId, projectId]);
```

注意:hooks 顺序——该 useEffect 必须放在早期 return(loading 分支)之前,组件需重构为所有 hooks 在顶部、渲染分支在后。`as never` 同 Task 5,按真实 ExecutionHandlers 修正后移除。

- [ ] **Step 4: 跑测试确认通过 + 回归**

Run: `cd /Users/prayer/yiju/frontend && npx vitest run src/pages/ProjectShell/ && npm test && npx tsc --noEmit 2>&1 | head -20`
Expected: 全部通过

- [ ] **Step 5: Commit**

```bash
cd /Users/prayer/yiju/frontend && git add src/pages/ProjectShell/ && git commit -m "feat(shell): realtime stage advancement via execution events"
```

---

### Task 8(frontend):执行入口接线——提交执行后跳转 /project/:id

**Files:**
- Modify: 提交执行的触发点(定位步骤见 Step 1;预期在 `src/pages/HomeV2/modules/dialog/` 或 TeamFormTree 确认组件内)
- Test: 手工验证(E2E 属 Phase 4)

**Interfaces:**
- Consumes: `useNavigate`(react-router-dom)、触发执行的现有 API 调用返回值中的 projectId
- Produces: 用户点击"确认执行/开工"成功后 `navigate(\`/project/${projectId}\`)`

- [ ] **Step 1: 定位触发点**

Run: `cd /Users/prayer/yiju/frontend && grep -rn "execute" src/pages/HomeV2/modules/dialog/ src/api/project*.ts --include="*.ts*" -l && grep -rn "ProjectExecute\|/execute" src/api/ --include="*.ts" | head -20`
Read 命中文件,找到"提交执行"成功回调当前做什么(跳 workSpace?留在原地?),记录原行为。

- [ ] **Step 2: 修改成功回调**

在成功回调中(拿到 projectId 后)替换/追加导航:

```tsx
navigate(`/project/${projectId}`);
```

若原逻辑跳 `/workSpace/...`,Phase 1 直接替换为 `/project/`(无存量用户,不留开关)。

- [ ] **Step 3: 手工验证**

Run: `cd /Users/prayer/yiju/frontend && npm run dev`
浏览器走通:发需求 → 确认执行 → 落在 `/project/:id` 且 LifecycleBar 高亮"③ 团队开工"、默认委托态呈现。同时 `npm test` 回归无失败。

- [ ] **Step 4: Commit**

```bash
cd /Users/prayer/yiju/frontend && git add -A && git commit -m "feat(shell): route execution submit to /project/:id"
```

---

## Self-Review 结论

- Spec 覆盖:Phase 1 范围(壳+Stage3+lifecycle 接口+入口接线)全部有任务;Stage1/2/4/5、导航收敛、旧路由删除属 Phase 2-4,不在本计划
- 类型一致:`LifecycleStage`/`ProjectLifecycle`/`Milestone` 在 Task 2/3/4/5/6 引用一致;`subscribeToExecution` 回调结构在 Task 5/7 均标注"以 execution.ts:1250 原文为准,移除 as never"
- 已知不确定点(实现者必须先 Read 再写,不得跳过):`Project.Phase` 成员名(api/models.py:321)、`ExecutionRound` 的 tenant 必填性(execution/models.py:13-40)、`PreviewSession` FK 字段名(execution/models.py:766)、`ExecutionHandlers` 回调名(execution.ts:1250)、`API_BASE_URL` 是否已含 /api/v1(client.ts)
- 召回通知(spec Stage3 硬依赖)Phase 1 复用现有 `useNotifications` 铃铛(后端已有 notification channel),不新建任务;完成通知的触达增强放 Phase 2 backlog
