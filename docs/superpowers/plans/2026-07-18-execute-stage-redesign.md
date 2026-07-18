# 执行阶段(团队开工)重设计 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 按 `frontend/design/lifecycle-redesign.pen` 定稿重建执行阶段(默认委托态 + 展开围观态 + 工作树 + 决策回放 + 产出文件),并打通 git diff / 文件归属 / per-agent 成本 / 圆桌标签四条数据管道。

**Architecture:** 数据侧(Part A):diff 与文件归属在 ECI 容器内用真实 git 计算(container_orchestrator 属 backend 仓、经 bundle 进容器),随 `file_details` 回传落库;per-agent usage 由 sidecar A2A 响应 metadata 携带,backend 落 `UsageRecord`。前端侧(Part B):ExecuteStage 双态壳 + 三个子页,复用已有的 Centrifugo 订阅、进度种子回填(milestones.ts)与 `/agent-collaborations/` 端点。

**Tech Stack:** Django/DRF + Celery(backend)、Python sidecar(deploy/agent)、React+TS+CSS Modules+zustand(frontend)、OSS 存储。

**Spec:** `frontend/docs/superpowers/specs/2026-07-18-execute-stage-redesign-design.md`

## Global Constraints

- 三仓路径:backend=`/Users/prayer/yiju/backend`(branch aliyun)、frontend=`/Users/prayer/yiju/frontend`(branch aliyun)、deploy=`/Users/prayer/yiju/deploy`(branch main);每个 Bash 调用显式 cd 绝对路径
- 品牌令牌(从 .pen 提取,精确使用):主青 `#14c9c9`、链接/hover `#0da5aa`、墨 `#212536`、次要 `#676d8d`、占位 `#9cacc9`、卡面 `#f0f0f4`、分隔 `#F4F5F5`、边框 `#dae3f4`/`#cad3e4`、强调红 `#e32019`;衬线标题 `Noto Serif SC`(围观态标题 22px),正文 `Noto Sans SC` 14px/1.7,时间戳 12px `#9cacc9`,卡圆角 3px,页横向 padding 40px
- 前端禁用 Tailwind 间距类与 `dark:` 前缀(死代码);样式用 CSS Modules;新组件遵循 `src/pages/ProjectShell/stages/execute/` 现有结构
- 文案全中文,阶段桶文案与 `phaseToText`(milestones.ts)一致
- backend:懒加载 import、`_` 前缀内部函数、完整英文 docstring、新功能必须带单测;迁移文件不手写依赖错误
- Conventional Commits,禁止 AI 署名;`git add` 逐路径
- 兜底原则:老 round 无新字段数据时前端优雅缺省(不显徽标/行数/成本),功能不崩
- 部署动作(push、bundle 发版、OSS/CDN)必须先获得用户明确确认,计划内标注 `[需用户确认]`
- 验证命令:backend `cd /Users/prayer/yiju/backend && python3 -m pytest tests/<file> -q`;frontend `cd /Users/prayer/yiju/frontend && npx tsc --noEmit && npx vitest run <paths> && npm run build`

---

# Part A 数据管道(backend + deploy)

### Task A1: ExecutionArtifact 变更元数据字段

**Files:**
- Modify: `backend/execution/models.py`(class ExecutionArtifact, ~line 453)
- Create: `backend/execution/migrations/00XX_artifact_change_metadata.py`(makemigrations 生成)
- Modify: `backend/execution/views.py:457` 附近 artifacts 序列化 dict(以及 `execution/serializers.py` 中 ExecutionArtifact 序列化器,先 grep 确认实际序列化位置)
- Test: `backend/tests/artifact_change_metadata_test.py`

**Interfaces:**
- Produces: `ExecutionArtifact.change_type`(CharField choices `added|modified|deleted`,default `""` 空=未知)、`additions`(IntegerField default 0)、`deletions`(IntegerField default 0)、`author_agent_name`(CharField max_length=100 default "")。序列化输出同名 snake_case 字段。

- [ ] **Step 1: 失败测试**

```python
"""Tests for ExecutionArtifact change metadata fields (git diff pipeline)."""
import pytest
from api.models import Project
from execution.models import ExecutionRound, ExecutionArtifact


@pytest.fixture()
def round_(db):
    from tenants.models import Tenant
    t = Tenant.objects.create(name="t", slug="artifact-meta-t")
    p = Project.objects.create(name="p", tenant=t)
    return ExecutionRound.objects.create(tenant=t, project=p, round_number=1, requirement_text="r")


@pytest.mark.django_db
def test_change_metadata_fields_default_and_store(round_):
    a = ExecutionArtifact.objects.create(
        tenant=round_.tenant, execution_round=round_,
        file_path="src/Menu.tsx", file_name="Menu.tsx",
    )
    assert (a.change_type, a.additions, a.deletions, a.author_agent_name) == ("", 0, 0, "")
    a.change_type = "modified"; a.additions = 12; a.deletions = 3; a.author_agent_name = "前端 Agent"
    a.save()
    a.refresh_from_db()
    assert a.change_type == "modified" and a.additions == 12
```

- [ ] **Step 2: 跑测试确认失败**(FieldError/AttributeError)
- [ ] **Step 3: models.py 加 4 字段(choices 含空串默认)→ `python3 manage.py makemigrations execution`(用 settings_test 或本地配置,与现有迁移流程一致)**
- [ ] **Step 4: 序列化透出**:grep `size_bytes` 在 execution/serializers.py 与 views.py 的出现处,把 4 个新字段加进同一批输出;补一条序列化断言到测试
- [ ] **Step 5: 跑 `pytest tests/artifact_change_metadata_test.py -q` 全过;再跑 `pytest tests/ -q -k artifact` 无回归**
- [ ] **Step 6: Commit** `feat(execution): artifact change metadata fields for git diff pipeline`

### Task A2: AgentCollaboration.tag 字段 + 过滤

**Files:**
- Modify: `backend/api/models.py`(class AgentCollaboration, ~line 963)
- Create: migration(makemigrations api)
- Modify: `backend/api/views.py:1753` AgentCollaborationViewSet(filterset_fields 加 `project`、`inner_round_number`;先读现状,已有则跳过)+ 对应 serializer 透出 `tag`
- Modify: `backend/observability/pubsub.py` 中写 AgentCollaboration 的位置(grep `AgentCollaboration.objects.create`),透传事件里的 `tag`(默认 `"discussion"`)
- Test: `backend/tests/agent_collab_tag_test.py`

**Interfaces:**
- Produces: `AgentCollaboration.tag` CharField choices `discussion|output|decision` default `discussion`;`GET /api/v1/agent-collaborations/?project=<id>&inner_round_number=<n>` 返回含 `tag`。

- [ ] **Step 1: 失败测试**

```python
"""AgentCollaboration.tag field + list filtering."""
import pytest
from api.models import Project, AgentCollaboration


@pytest.mark.django_db
def test_tag_default_and_choices():
    p = Project.objects.create(name="p")
    c = AgentCollaboration.objects.create(project=p, content="讨论一下")
    assert c.tag == "discussion"
    c.tag = "decision"; c.save(); c.refresh_from_db()
    assert c.tag == "decision"


@pytest.mark.django_db
def test_list_filter_by_round(client_all=None):
    from rest_framework.test import APIClient
    from unittest.mock import patch
    from api.views import AgentCollaborationViewSet
    p = Project.objects.create(name="p")
    AgentCollaboration.objects.create(project=p, content="r1", inner_round_number=1)
    AgentCollaboration.objects.create(project=p, content="r2", inner_round_number=2)
    with patch.object(AgentCollaborationViewSet, "get_queryset",
                      lambda self: AgentCollaboration.objects.all()):
        resp = APIClient().get(f"/api/v1/agent-collaborations/?project={p.id}&inner_round_number=2")
    assert resp.status_code == 200
    rows = resp.json()["results"] if isinstance(resp.json(), dict) else resp.json()
    assert [r["content"] for r in rows] == ["r2"] and rows[0]["tag"] == "discussion"
```

- [ ] **Step 2: 确认失败 → Step 3: 加字段+迁移+filterset+serializer+pubsub 透传(pubsub 写入点从事件 dict `data.get("tag", "discussion")` 取值)**
- [ ] **Step 4: 测试全过 + `pytest tests/ -q -k collab` 无回归**
- [ ] **Step 5: Commit** `feat(api): agent collaboration tag field and round filtering`

### Task A3: 容器内 git 变更采集(numstat + author + patch)

**Files:**
- Create: `backend/orchestration/_git_change_collector.py`
- Modify: `backend/orchestration/container_orchestrator.py`:`_upload_to_s3` 返回后、`round_result["file_details"] = file_details`(~line 8788 与 ~9708 两处)之前,调用 collector 富化 file_details;并把 patch 文本上传 OSS(复用该文件内已有的 OSS 上传工具函数,grep `def _upload` 确认签名后使用)
- Test: `backend/tests/git_change_collector_test.py`

**Interfaces:**
- Produces:
  - `collect_git_changes(workspace_dir: str, base_ref: str = "HEAD") -> dict[str, dict]`:返回 `{rel_path: {"change_type": "added|modified|deleted", "additions": int, "deletions": int, "author_agent_name": str}}`;内部执行 `git log --numstat --format=%H|%an -n 200`(整轮全部提交)并聚合;git 不可用/非 git 目录返回 `{}`(绝不抛异常)
  - `render_round_patch(workspace_dir: str) -> str`:`git log -p --format=fuller -n 200` 的合并 patch 文本(上限 2MB,超限截断并附提示行);失败返回 `""`
  - file_details 每项新增键:`change_type`/`additions`/`deletions`/`author_agent_name`;round_result 新增键 `patch_s3_key: str`(空串=无)

- [ ] **Step 1: 失败测试**(用 tmp_path 造真实 git 仓)

```python
"""Pure-function tests for the in-container git change collector."""
import subprocess
from orchestration._git_change_collector import collect_git_changes, render_round_patch


def _git(cwd, *args):
    subprocess.run(["git", *args], cwd=cwd, check=True, capture_output=True)


def _init_repo(tmp_path):
    _git(tmp_path, "init"); _git(tmp_path, "config", "user.email", "a@b.c")
    _git(tmp_path, "config", "user.name", "前端 Agent")
    (tmp_path / "a.txt").write_text("1\n2\n")
    _git(tmp_path, "add", "."); _git(tmp_path, "commit", "-m", "init")
    (tmp_path / "a.txt").write_text("1\n2\n3\n")
    (tmp_path / "b.txt").write_text("new\n")
    _git(tmp_path, "add", "."); _git(tmp_path, "commit", "-m", "change")
    return tmp_path


def test_collect_reports_added_and_modified(tmp_path):
    repo = _init_repo(tmp_path)
    changes = collect_git_changes(str(repo))
    assert changes["b.txt"]["change_type"] == "added"
    assert changes["a.txt"]["additions"] >= 1
    assert changes["a.txt"]["author_agent_name"] == "前端 Agent"


def test_collect_non_git_dir_returns_empty(tmp_path):
    assert collect_git_changes(str(tmp_path)) == {}


def test_render_round_patch_contains_diff(tmp_path):
    repo = _init_repo(tmp_path)
    patch = render_round_patch(str(repo))
    assert "+3" in patch or "b.txt" in patch
```

- [ ] **Step 2: 确认失败 → Step 3: 实现 collector(subprocess + 解析 numstat;首个 commit 的文件=added,后续再出现=modified;`-`(二进制)记 0;author 取该文件最后一次提交的 %an)**
- [ ] **Step 4: 接线 container_orchestrator 两处**:file_details 构建后 `changes = collect_git_changes(workspace_dir)`,按 path 匹配富化(前缀 `frontend/` 等 path_prefix 场景做后缀匹配);patch 经现有 OSS 上传函数存 `deliveries/.../logs/round_patch.diff`,round_result 加 `patch_s3_key`。全部包 try/except,失败只 log 不阻塞交付
- [ ] **Step 5: `pytest tests/git_change_collector_test.py -q` 全过;`python3 -c "from orchestration.container_orchestrator import *"` 无 import 错误**
- [ ] **Step 6: Commit** `feat(orchestration): collect git change metadata and round patch in container`

### Task A4: 落库映射 + patch 读取端点

**Files:**
- Modify: `backend/orchestration/tasks.py:3018` `_save_delivery_artifacts`(签名不变,file_details 里新键映射进 defaults)+ 调用处附近把 `round_result["patch_s3_key"]` 存 `ExecutionRound.ecs_context["patch_s3_key"]`(grep `_save_delivery_artifacts(` 的调用处落点)
- Modify: `backend/execution/views.py`:round 详情或新 action `GET /execution/rounds/{id}/patch/` 返回 patch 文本(读 OSS `patch_s3_key`;无则 404 JSON `{"detail": "no patch"}`)
- Modify: `backend/execution/urls.py`(如 action 需要注册;ViewSet action 则自动)
- Test: `backend/tests/delivery_artifact_mapping_test.py`

**Interfaces:**
- Consumes: A1 字段、A3 的 file_details 新键
- Produces: `GET /api/v1/execution/rounds/{round_id}/patch/` → `{"patch": str}`;`_save_delivery_artifacts` 落 change_type/additions/deletions/author_agent_name

- [ ] **Step 1: 失败测试**

```python
"""_save_delivery_artifacts maps git change metadata into ExecutionArtifact."""
import pytest
from api.models import Project
from execution.models import ExecutionRound, ExecutionArtifact
from orchestration.tasks import _save_delivery_artifacts


@pytest.mark.django_db
def test_mapping_new_keys():
    from tenants.models import Tenant
    t = Tenant.objects.create(name="t", slug="map-t")
    p = Project.objects.create(name="p", tenant=t)
    er = ExecutionRound.objects.create(tenant=t, project=p, round_number=1, requirement_text="r")
    _save_delivery_artifacts(er, [{
        "path": "src/Menu.tsx", "s3_key": "k", "size_bytes": 10, "content_hash": "h",
        "change_type": "added", "additions": 42, "deletions": 0, "author_agent_name": "前端 Agent",
    }])
    a = ExecutionArtifact.objects.get(execution_round=er, file_path="src/Menu.tsx")
    assert (a.change_type, a.additions, a.author_agent_name) == ("added", 42, "前端 Agent")


@pytest.mark.django_db
def test_mapping_missing_keys_defaults():
    from tenants.models import Tenant
    t = Tenant.objects.create(name="t", slug="map-t2")
    p = Project.objects.create(name="p", tenant=t)
    er = ExecutionRound.objects.create(tenant=t, project=p, round_number=1, requirement_text="r")
    _save_delivery_artifacts(er, [{"path": "a.txt", "s3_key": "k", "size_bytes": 1, "content_hash": "h"}])
    assert ExecutionArtifact.objects.get(execution_round=er).change_type == ""
```

- [ ] **Step 2-4: 失败 → 实现映射(`fd.get("change_type", "")` 等)与 patch action(OSS 读取用 execution/storage 或 orchestration 内现有 OSS client,grep 确认后复用)→ 测试全过**
- [ ] **Step 5: Commit** `feat(execution): persist git change metadata and expose round patch endpoint`

### Task A5: sidecar per-agent usage 上报(修 v163 sub-bug)

**Files:**
- Modify: `deploy/agent/claude_runner.py`(RunResult.usage 已捕获,确认 result 事件里也取 `total_cost_usd`:在 ~line 964 的 `elif etype == "result"` 分支同时抓 `evt.get("total_cost_usd")` 存 `_usage["total_cost_usd"]`)
- Modify: `deploy/agent/agent_server/executor.py`:A2A 任务完成响应的 metadata 加 `usage` dict(grep `metadata` 在响应构造处的用法,把 `run_result.usage` + `agent_no` 塞入;`agent_no` 来源:executor 已知的自身 agent 标识,grep `agent_no` 确认变量名)
- Modify: `backend/orchestration/tasks.py`:收 A2A 响应处(grep `resp.metadata` 已有用法,如 design_done 的 session_id 提取)读取 `usage`,`UsageRecord.objects.create` 落库:`agent_name`=TeamMember 显示名(经 agent_no 反查,查不到用 agent_no 本身)、`input_tokens/output_tokens/total_tokens/cost_usd` 实值、`span_id=f"round_{er.id}_agent_{agent_no}_{task_seq}"` 幂等
- Test: `backend/tests/per_agent_usage_ingest_test.py`(backend 落库函数抽成 `_record_agent_usage(execution_round, agent_no, usage: dict) -> None` 可测纯函数);deploy 侧 `deploy/agent/test_usage_capture.py`(仿现有 test_claude_runner_race.py 风格,单测 result 事件解析)

**Interfaces:**
- Produces: `_record_agent_usage(er, agent_no, usage)`;UsageRecord 里 agent_name 为真实角色名。**注意:不改动现有 chunk 计费扣款逻辑(orchestration/tasks.py:2160 起),per-agent 记录用于展示,`cost_usd` 落 0 或实值均不再二次扣款——span_id 前缀 `round_..._agent_` 与扣款记录 `round_..._chunk_` 区分,`deduct_for_usage` 不调用**

- [ ] **Step 1: backend 失败测试**

```python
"""Per-agent usage ingest from A2A response metadata."""
import pytest
from api.models import Project
from execution.models import ExecutionRound
from observability.models import UsageRecord
from orchestration.tasks import _record_agent_usage


@pytest.mark.django_db
def test_record_agent_usage_idempotent():
    from tenants.models import Tenant
    t = Tenant.objects.create(name="t", slug="usage-t")
    p = Project.objects.create(name="p", tenant=t)
    er = ExecutionRound.objects.create(tenant=t, project=p, round_number=1, requirement_text="r")
    usage = {"input_tokens": 100, "output_tokens": 50, "total_cost_usd": 0.12, "task_seq": 1}
    _record_agent_usage(er, "agent-795-2", usage)
    _record_agent_usage(er, "agent-795-2", usage)  # same seq → idempotent
    recs = UsageRecord.objects.filter(project=p)
    assert recs.count() == 1
    r = recs.first()
    assert r.input_tokens == 100 and r.output_tokens == 50
    assert "agent-795-2" in (r.agent_name or "") or r.agent_name  # 真实归属非 chunk
    assert r.agent_name != "ClaudeCode (chunk)"
```

- [ ] **Step 2-4: 失败 → 实现 backend `_record_agent_usage` + A2A 响应读取接线;sidecar 侧 usage 进 metadata + total_cost_usd 捕获 + sidecar 单测 → backend/deploy 各自测试全过**
- [ ] **Step 5: Commit(两仓各一)** backend `feat(orchestration): ingest per-agent usage from a2a metadata`;deploy `feat(agent): report per-run usage in a2a response metadata`

### Task A6: per-agent 成本聚合端点

**Files:**
- Modify: `backend/execution/views.py`:round ViewSet 加 action `GET /execution/rounds/{id}/agent-usage/` → `{"agents": [{"agent_name": str, "total_tokens": int, "cost": float}], "round_total_cost": float}`(cost 单位为 ¥,与 total_cost_usd 字段口径一致;`round_total_cost` 取 `ExecutionRound.total_cost_usd`)
- Test: `backend/tests/agent_usage_endpoint_test.py`

**Interfaces:**
- Consumes: A5 落的 UsageRecord
- Produces: 上述 JSON;归属缺失(agent_name="ClaudeCode (chunk)")聚为 `"团队共用"`

- [ ] **Step 1: 失败测试**

```python
"""Round agent-usage aggregation endpoint."""
import pytest
from unittest.mock import patch
from rest_framework.test import APIClient
from api.models import Project
from execution.models import ExecutionRound
from observability.models import UsageRecord
from django.utils import timezone


@pytest.mark.django_db
def test_agent_usage_grouping():
    from tenants.models import Tenant
    t = Tenant.objects.create(name="t", slug="au-t")
    p = Project.objects.create(name="p", tenant=t)
    er = ExecutionRound.objects.create(tenant=t, project=p, round_number=1,
                                       requirement_text="r", total_cost_usd=5)
    for name, cost in [("前端 Agent", 2), ("前端 Agent", 1), ("ClaudeCode (chunk)", 2)]:
        UsageRecord.objects.create(tenant=t, project=p, timestamp=timezone.now(),
                                   agent_name=name, model_name="m", cost_usd=cost)
    from execution.views import ExecutionRoundViewSet  # grep 实际 ViewSet 类名后修正
    with patch.object(ExecutionRoundViewSet, "get_queryset",
                      lambda self: ExecutionRound.objects.all()):
        resp = APIClient().get(f"/api/v1/execution/rounds/{er.id}/agent-usage/")
    assert resp.status_code == 200
    body = resp.json()
    names = {a["agent_name"]: a["cost"] for a in body["agents"]}
    assert names["前端 Agent"] == 3.0 and names["团队共用"] == 2.0
    assert body["round_total_cost"] == 5.0
```

- [ ] **Step 2-4: 失败 → 实现(UsageRecord 按 project+round 时间窗过滤:span_id 前缀 `round_{er.id}_` 优先,无 span 的按 project 聚合)→ 全过**
- [ ] **Step 5: Commit** `feat(execution): per-agent usage aggregation endpoint`

### Task A7: [需用户确认] 两仓 push + bundle 发版 + 生产验证

- [ ] backend push aliyun + `git pull && systemctl restart`(三服务);deploy 仓按 memory `bundle_fire_and_forget_deploy`/`push_code.sh 工作树打包陷阱` 流程:打包前两仓 `git status` 确认干净 → push_code.sh → fire 后 sleep 30s 回退 env
- [ ] 生产真实跑一轮(免费 chat 阶段之外的 execute 需用户点确认),验证:新 round 的 artifacts 带 change_type/additions;`/patch/` 返回非空;UsageRecord 出现真实 agent_name
- [ ] Commit/记录验证结果到 ledger

---

# Part B 前端六屏

> 视觉基准:`frontend/design/lifecycle-redesign.pen`(bJxLS/hAyzH/Q7uSk/EddmG + 完整日志 + 产出文件截图)。实现者无法读 .pen,以任务内文字规格 + Global Constraints 令牌为准。

### Task B1: API 层新字段 + ExecuteStage 双态壳与信任头

**Files:**
- Modify: `frontend/src/api/execution.ts`:`ExecutionArtifact`/`ExecutionArtifactListItem` 加 `change_type/additions/deletions/author_agent_name`(snake_case,与后端一致);新增 `getRoundPatch(roundId): Promise<{patch: string}>`(GET `/execution/rounds/{id}/patch/`)、`getAgentUsage(roundId): Promise<{agents: {agent_name: string; total_tokens: number; cost: number}[]; round_total_cost: number}>`(GET `.../agent-usage/`)
- Modify: `frontend/src/api/conversation.ts` 或新 `frontend/src/api/collab.ts`:`listCollaborations(projectId, innerRound?): Promise<CollabMessage[]>`(GET `/agent-collaborations/?project=&inner_round_number=`,`CollabMessage = {id: number; content: string; tag: "discussion"|"output"|"decision"; agentNo: string; innerRoundNumber: number; createdAt: string}`,注意响应经 keysToCamelCase)
- Rewrite: `frontend/src/pages/ProjectShell/stages/execute/ExecuteStage.tsx` + `.module.css`
- Create: `frontend/src/pages/ProjectShell/stages/execute/TrustHeader.tsx`
- Test: `ExecuteStage.test.tsx`(更新)、`TrustHeader.test.tsx`

**Interfaces:**
- Consumes: `phaseToText`/`seedMilestoneFromProgress`(milestones.ts 已有)、`subscribeToExecution`/`getExecutionStatus`(已有)
- Produces: `<TrustHeader roundNumber={number} passed={number} total={number} etaText={string|null} phase={string} totalCost={number|null} />`;ExecuteStage 保持现有 props `{roundId, projectId, etaSeconds}` 不变(ProjectShell 不动)

**视觉规格:**
- 默认委托态(bJxLS):全屏居中纵排——阶段 pill(青底 10% 透明 `#14c9c9`1A、青字 12px,文案=phaseToText 当前桶)→ `Noto Serif SC` 40px `#212536` "AI 团队工作中" → 进度条(宽 420px 高 6px 圆角 3,底 `#f0f0f4` 填充 `#14c9c9`,右侧百分比 13px `#676d8d`)→ 副行 13px `#676d8d` "预计 X · 可以关闭页面,完成后通知你 · 不达标自动返工" → pulse 一行(最新 milestone.text,13px `#9cacc9`)→ 按钮 "看看团队在干嘛 ↓"(青字 14px 无底)。底部居中脚注 12px `#9cacc9`:"完成后我们会通知你,不合格会自动返工"
- 围观态壳:顶 SummaryBar(青点 12px + 22px 衬线标题 "AI 团队工作中 · 预计X" 左,"收起 ↑" 青字右)下接 TrustHeader:左 "第 N 轮 · 已完成 x/y 项需求" 13px `#676d8d`;右整轮成本 "本轮成本 ¥Z"(agent-usage 的 round_total_cost,null 隐藏);下方阶段轨:五段(共识/规划/开发/验收/收尾)横排等宽,段间 4px,完成段填 `#14c9c9`、当前段 `#14c9c9` 半透明+段名青字、未来段 `#f0f0f4`+段名 `#9cacc9`,段名 12px 居中;当前段判定复用 phaseToText 的桶(共识/规划/开发/验收/收尾 与桶一一对应,启动桶归入共识段前的 "准备" 不单列——启动期五段全灰、当前高亮共识段左侧小字 "环境启动中")
- 数据:`getExecutionStatus` 已在挂载调用(种子回填),从同一响应取 progress 的 completedRequirements/totalRequirements/progressPercent;roundNumber 取 ExecutionStatus.roundNumber;成本挂载时 `getAgentUsage` 一次,失败静默 null

- [ ] Step 1: 更新/新增测试(渲染默认态断言 pill+进度条+脚注;展开断言 TrustHeader 与阶段轨当前段;`getAgentUsage`/`getExecutionStatus` mock 后成本行渲染;mock 缺失时成本行隐藏)
- [ ] Step 2: 确认失败 → Step 3: 实现 API 层与组件 → Step 4: `npx tsc --noEmit && npx vitest run src/pages/ProjectShell/ && npm run build` 全过
- [ ] Step 5: Commit `feat(execute): dual-state shell with trust header and stage track`

### Task B2: ActivityFeed(EddmG 还原)+ 回填合成 + 成本徽标

**Files:**
- Create: `frontend/src/pages/ProjectShell/stages/execute/ActivityFeed.tsx`、`ActivityRow.tsx`(样式并入 ExecuteStage.module.css 或独立 module)
- Modify: `ExecuteStage.tsx`(feed 区替换为 ActivityFeed)
- Modify: `milestones.ts`:新增 `synthesizeBackfill(artifacts: {file_name: string; author_agent_name: string; created_at: string}[], collabs: {content: string; agentNo: string; tag: string; createdAt: string}[], limit?: number): Milestone[]`(合并按时间倒序取前 limit=20;artifact→"产出了 {file_name}" tone done;collab decision→tone info "达成决策:{content 前40字}",其余 discussion 不进 feed)
- Test: `milestones.test.ts` 增补、`ActivityFeed.test.tsx`

**Interfaces:**
- Consumes: `getExecutionArtifacts(roundId)`(已有)、`listCollaborations(projectId)`(B1)、`getAgentUsage`(B1)、实时 push(现有 subscribeToExecution 回调链)
- Produces: `<ActivityFeed milestones={Milestone[]} agentCosts={Record<string, number>} />`

**视觉规格(EddmG 行):** 左色点 8px(tone: active `#0da5aa` / done `#14c9c9` / info `#9cacc9`)+ agent 名 14px 600 `#212536` + 描述 14px `#676d8d`(fill 剩余宽)+ 右侧产物 chip(如有 artifact 文件名:11px 青字 `#0da5aa` 边框 `#dae3f4` 圆角 2 padding 2/6)+ 成本徽标(该 agent 累计 ¥,11px `#9cacc9`,agentCosts 查不到则不显)+ 相对时间 12px `#9cacc9`;行 padding 14/0,底边 1px `#F4F5F5`

- [ ] Step 1: 测试(synthesizeBackfill 合并排序/limit/decision 过滤断言;ActivityRow 渲染 chip 与成本;成本缺失不渲染)
- [ ] Step 2-4: 失败 → 实现 → 全套验证命令过
- [ ] Step 5: Commit `feat(execute): activity feed with backfill synthesis and cost chips`

### Task B3: RoundtableCard(回填 + 实时)

**Files:**
- Create: `frontend/src/pages/ProjectShell/stages/execute/RoundtableCard.tsx`
- Modify: `ExecuteStage.tsx`(替换现有 latestCollab 卡)
- Test: `RoundtableCard.test.tsx`

**Interfaces:**
- Consumes: `listCollaborations(projectId)`(挂载取最近 3 条)、现有 `onCollaborationMessage` 实时回调(经 props 传入最新一条向前插入,去重按 id/内容)
- Produces: `<RoundtableCard projectId={number|string} latestRealtime={CollaborationEvent|null} replayHref={string} />`

**视觉规格:** 卡 `#f0f0f4` 圆角 3 padding 20/24;头行:左青点 8px + "圆桌协作进行中 · 第 N 轮" 14px 600 `#212536`,右 "旁听全程 →" 13px `#0da5aa` Link → replayHref;体:最近 2-3 条,每条 "{agent} :{内容截 80}" 14px `#676d8d` 1.7,decision 条前加 "【决策】" 青字;空态(无任何消息)整卡隐藏

- [ ] Step 1: 测试(回填渲染 3 条/实时插入去重/空态隐藏/decision 前缀)→ Step 2-4: 失败 → 实现 → 验证过
- [ ] Step 5: Commit `feat(execute): roundtable card with backfill and realtime`

### Task B4: 子页路由 + 导航骨架

**Files:**
- Modify: `frontend/src/App.tsx`:`/project/:projectId` 下加三条子路由(或平级路由)`/project/:projectId/worktree|replay|files`,均渲染 ProjectShell 内对应 lazy 页(读 App.tsx 现有路由风格决定嵌套方式,ProjectShell 不含 Outlet 则平级路由+独立页面组件,页面内自带与 ProjectShell 相同的顶栏组件)
- Create: `frontend/src/pages/ProjectShell/stages/execute/subpages/SubpageChrome.tsx`(共享:ProjectShell 同款顶栏 + 面包屑行 "← 团队围观 | {页名}" 左,右侧插槽;"← 团队围观" navigate 回 `/project/:id`)
- Modify: `ExecuteStage.tsx`:底部三卡(工作树/完整日志/产出文件,卡样式:边框 `#dae3f4` 圆角 3 padding 16,图标 lucide 16px 青 + 名 14px `#212536` + 副行 12px `#9cacc9`)Link 到三子路由,替换现禁用 span
- Test: `SubpageChrome.test.tsx` + App 路由冒烟(vitest 渲染 MemoryRouter 初始路径断言页存在)

**Interfaces:**
- Produces: 路由 `/project/:projectId/worktree` `/project/:projectId/replay` `/project/:projectId/files`;`<SubpageChrome title={string} right={ReactNode?}>{children}</SubpageChrome>`

- [ ] Step 1-4: TDD 循环 → Step 5: Commit `feat(execute): subpage routes and chrome with entry cards`

### Task B5: 产出文件页

**Files:**
- Create: `frontend/src/pages/ProjectShell/stages/execute/subpages/ArtifactsPage.tsx` + `.module.css` + `artifactsTree.ts`
- Test: `artifactsTree.test.ts`、`ArtifactsPage.test.tsx`

**Interfaces:**
- Consumes: `getExecutionArtifacts(roundId)`(round 来源:lifecycle store 的 `lifecycle.round.id`,页挂载时若 store 空先 `useLifecycleStore.load(projectId)`)、`change_type` 等新字段
- Produces: `buildDirTree(artifacts: {file_path: string}[]): {name: string; count: number; prefix: string}[]`(一级目录聚合 + "全部文件" 项)

**视觉规格:** 右上统计 "{N} 个文件 · {M} 个目录";头行右侧 "在工作树查看改动"(青字 Link → worktree)+ "下载全部" 青底白字按钮(圆角 3,逐文件触发 download_url,无 url 文件跳过);左栏 200px 目录列表(项:文件夹图标 + 名 + 右计数 12px `#9cacc9`,选中青字);右列表行:文件图标 + 等宽字体文件名 13px `#212536` + 路径 12px `#9cacc9` + 徽标(`新增` 青底10%青字 / `修改` 橙 `#d4a020` 底10%橙字,change_type 空则无)+ 大小(size_bytes 人话化)+ 相对时间 + 下载图标;按 created_at 倒序
- [ ] Step 1-4: TDD(buildDirTree 纯函数断言;列表渲染徽标/无徽标缺省;目录筛选)→ Step 5: Commit `feat(execute): artifacts page with dir tree and change badges`

### Task B6: 工作树页

**Files:**
- Create: `frontend/src/pages/ProjectShell/stages/execute/subpages/WorktreePage.tsx` + `.module.css` + `patchParser.ts`
- Test: `patchParser.test.ts`、`WorktreePage.test.tsx`

**Interfaces:**
- Consumes: `getExecutionArtifacts`、`getRoundPatch(roundId)`(B1)、`getAgentDecisions(roundId)`(已有,花名册)、`TeamMember` 状态经 lifecycle/agents 数据
- Produces: `parsePatch(patch: string): {file: string; hunks: {header: string; lines: {kind: "add"|"del"|"ctx"; text: string}[]}[]}[]`(标准 unified diff 解析,容错:解析失败返回 `[]`)

**视觉规格:** 左栏 240px agent 花名册(状态点 + 名 14px + 当前任务 12px `#9cacc9` 截断);主区上半:变更文件列表(路径等宽 13px + 徽标同 B5 + `+A` 绿 `#14c9c9` `-D` 红 `#e32019` 12px 等宽 + author_agent_name 12px `#676d8d`);点击文件 → 下半 diff 视图:hunk 头 12px `#9cacc9` 底 `#f0f0f4`,add 行底 `#14c9c9`14 前缀 `+`,del 行底 `#e32019`14 前缀 `-`,等宽 12px,横向溢出容器内滚动;patch 缺失(404/空)→ 列表仍显(基于 artifacts),diff 区显 "该轮次无 diff 数据(旧版本执行)" 13px `#9cacc9`
- [ ] Step 1-4: TDD(parsePatch 多 hunk/容错断言;无 patch 缺省态)→ Step 5: Commit `feat(execute): worktree page with git diff viewer`

### Task B7: 决策回放页

**Files:**
- Create: `frontend/src/pages/ProjectShell/stages/execute/subpages/ReplayPage.tsx` + `.module.css` + `replayTimeline.ts`
- Test: `replayTimeline.test.ts`、`ReplayPage.test.tsx`

**Interfaces:**
- Consumes: `listCollaborations(projectId)`(全量,含 tag/innerRoundNumber/createdAt)
- Produces: `buildTimeline(msgs: CollabMessage[]): {rounds: {round: number; title: string; items: CollabMessage[]}[]; startMs: number; endMs: number}`(按 innerRoundNumber 分组升序;title = "第 N 轮";老数据 tag 全 discussion 时启发式:内容含 决策|决定|采用|锁定 → decision);`playheadIndex(nowOffsetMs: number, msgs): number`(时间轴 → 应显示到第几条)

**视觉规格:** 顶部播放条:播放/暂停圆钮(青)+ 轨道(已放 `#14c9c9`/未放 `#f0f0f4`,拖拽 seek)+ 右 "MM:SS / MM:SS" 等宽 12px + 倍速钮(1×/2×/4× 循环);轨道时间 = createdAt 归一化(首条 0,末条为总时长);正文:轮次节(菱形标 + "第 N 轮 · {title}" 14px 600)下逐条:时间 HH:MM 12px `#9cacc9` 等宽 + agent 名 600 + tag 徽标(讨论 灰底 / 产出 青10%底青字 / 决策 青实底白字,11px 圆角 2)+ 内容 14px `#676d8d`;播放时未到条目透明 0.25,播完全部展示;右上 "决策回放 · 第 x/y 轮"
- [ ] Step 1-4: TDD(buildTimeline 分组/启发式;playheadIndex 边界)→ Step 5: Commit `feat(execute): decision replay page with timeline playback`

### Task B8: [需用户确认] 本地验收 + 部署

- [ ] 本地 dev 对生产后端(`VITE_API_BASE_URL=https://mainapi.yisuitec.com/api/v1 npm run dev`),Playwright 走查:795 或新 round 六屏(委托/围观/工作树/回放/产出/子页返回),截图核对 .pen;console 零 error;老 round 缺省态正常
- [ ] 视觉与 .pen 逐屏对照,偏差修正后复验
- [ ] [需用户确认] 前端 build + OSS sync + bit/ones 双 CDN 刷新;生产二次冒烟
- [ ] 更新 memory `frontend_lifecycle_redesign_2026_07`

---

## 依赖与顺序

A1→A3→A4(diff 链);A2 独立;A5→A6(usage 链);A7 需 A1-A6 全绿。B1 可与 Part A 并行开工(mock 新端点),B2/B3 依赖 B1,B4 依赖 B1,B5/B6/B7 依赖 B4(+B1 API),B6 另需 A4 端点存在(本地联调可 mock)。B8 最后,且生产验证新字段需 A7 先上。
