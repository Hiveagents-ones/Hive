# 执行阶段(团队开工)重设计 Design Spec

日期:2026-07-18
设计稿:`frontend/design/lifecycle-redesign.pen`(用户已定稿)——`bJxLS` 默认委托态 / `hAyzH` 展开围观态 / `Q7uSk` 工作树 / `EddmG` 组件·动态条 / 完整日志(决策回放)/ 产出文件
上游 spec:`2026-07-17-project-lifecycle-redesign-design.md`(单壳五阶段;本 spec 只重做 Stage3 execute)

## 目标

- **A 围观做厚**:展开态能看到圆桌辩论、agent 动态、工作树/文件产出、决策回放
- **B 信任安心**:默认态与信任头持续传递"进度可信、在认真干、不达标自动返工"
- **D 视觉重排**:按定稿设计稿还原,信息层级重排

原则不变:事中默认隐藏(委托态),可选展开(围观态)。

## 屏幕与数据映射

### 1. 默认委托态(`bJxLS`)
居中安心 hero:阶段 pill(当前阶段人话文案)+ 大标题"AI 团队工作中" + 进度条 + ETA + 自愈承诺文案 + 最新动态一行(pulse)+ "看看团队在干嘛" 入口。

数据:`ExecutionProgress.progressPercent` / 阶段映射 `phaseToText`(已实现,milestones.ts)/ `etaSeconds`(lifecycle 接口)/ 进度种子回填(已实现)。**零新数据**。

### 2. 展开围观态(`hAyzH`)
- **信任头**:标题 + "第 N 轮 · 已完成 x/y 项需求" + ETA + 阶段进度轨(五段:共识/规划/开发/验收/收尾,当前段高亮,由 `phaseToText` 同源的前缀分桶驱动)
- **圆桌辩论卡**:最近 2-3 条 `AgentCollaboration`(挂载回填 + `collaboration_message` 实时追加),"旁听全程 →" 进完整日志
- **团队动态 feed**:`EddmG` 动态条组件(头像色点 + agent 名 + 描述 + 右侧产物 chip + 相对时间);实时事件 + 进度种子(已实现)+ 挂载回填最近 N 条(数据源:agent 事件无历史,回填用 artifacts 最近产出 + 圆桌最近消息合成)
- **per-agent ¥ 成本徽标**(动态条右侧,数据见"一并修复";另在信任头显示整轮总成本)
- **底部三卡**:工作树 / 完整日志 / 产出文件(路由入口)

数据:`AgentCollaboration`(有 model + inner_round_number,需新增列表端点或复用现有)/ `TeamMember.status` / artifacts 列表 / `ExecutionRound.total_cost_usd`(注意:值为 ¥)。

### 3. 工作树(`Q7uSk`,路由 `/project/:id/worktree` 或抽屉)
左:agent 花名册(状态点 + 名字 + 当前任务);中:文件变更列表(路径 + 新增/修改徽标 + +/- 行数);下:选中文件的绿红行级 diff。

数据:artifacts + **新增 git diff 字段**(见后端改动)+ patch 文件(OSS)。

### 4. 完整日志 / 决策回放
按 `inner_round_number` 分轮的时间线;每条:时间 + agent + 标签(讨论/产出/决策)+ 内容;顶部播放条 = 纯前端按 `created_at` 时间轴回放(可调倍速)。

数据:`AgentCollaboration` 全量列表 + 新增 `tag` 字段(见"一并修复");老数据前端启发式兜底。

### 5. 产出文件
左目录树(按 `file_path` 前缀构建)+ 右文件列表(名称/路径/新增-修改徽标/大小/相对时间/下载)+ 下载全部 + "在工作树查看改动"。

数据:artifacts 列表(已有 `file_path/size_bytes/created_at/download_url`)+ 新增 change_type 字段。

## 后端/容器改动(方案 B:容器 git 上报)

容器内已是真实 git 工作流(bare repo origin + agent commit/push,executor.py:1784-1912)。diff 在**容器内**计算,平台并发零影响。

1. **deploy 仓(sidecar)**:artifact 上报处附带 `git diff --numstat` 结果 → 每文件 `change_type`(added/modified/deleted)+ `additions` + `deletions`;commit 时 `git show` patch 上传 OSS(deliveries 路径)。bundle 热更新发版。
2. **backend**:`ExecutionArtifact` 加 3 字段(`change_type` CharField、`additions`/`deletions` IntegerField,默认空/0)+ 迁移;artifact 回调接收新字段;artifacts 列表序列化透出;`AgentCollaboration` 列表复用现有 `/agent-collaborations/` ViewSet(api/views.py:1753,支持 project 过滤;如缺 inner_round_number 过滤则补 filterset);单文件 patch 读取端点(OSS 代理或 difflib 兜底)。
3. **兜底**:容器未上报 diff 字段(老 round / 上报失败)→ 前端不显示徽标与 +/- ,其余功能不受影响。

## 一并修复(同一次 bundle 发版顺路做,不分期)

- **per-agent ¥ 成本徽标**:修复 v163 A2A usage 归属 sub-bug——sidecar usage 上报带上真实 `agent_no`/`agent_name`(当前全是 "ClaudeCode (chunk)"、tokens=0),backend `UsageRecord` 字段已齐,ingest 在 observability/views.py:129 无需改表。围观态按设计稿显示 per-agent 成本;聚合兜底:归属仍缺失的记录归入"团队共用"。
- **圆桌标签落库**:`AgentCollaboration` 加 `tag` CharField(discussion/output/decision,默认 discussion)+ 迁移;pubsub 写入点透传;老数据无标签时前端启发式兜底(内容含"决策/决定/采用/锁定"→决策)。

## 前端结构

```
src/pages/ProjectShell/stages/execute/
├── ExecuteStage.tsx          # 双态壳(重写视觉,保留已实现的订阅+种子回填逻辑)
├── TrustHeader.tsx           # 信任头 + 阶段进度轨
├── RoundtableCard.tsx        # 圆桌卡(回填+实时)
├── ActivityFeed.tsx + ActivityRow.tsx   # 动态 feed(EddmG 还原)
├── milestones.ts             # 已有,阶段分桶复用
└── (新路由/抽屉) WorktreePage / DecisionReplayPage / ArtifactsPage
```

路由:三个子页挂 `/project/:projectId/(worktree|replay|files)`,共享 ProjectShell 顶栏,左上"← 团队围观"返回。

## 测试

- 前端:各组件渲染测试(空态/回填态/实时追加)、phaseToText 已有用例、回放时间轴纯函数测试
- 后端:迁移 + 回调新字段接收测试、artifacts 序列化含新字段、collab 列表端点测试
- 容器:numstat 解析纯函数测试(deploy 仓)

## 验收

- 中途进入围观态不空白(回填);默认态 30s 内可感知进度变化
- 工作树/产出文件对新 round 显示真实 git 徽标与行数;老 round 优雅缺省
- 生产 Playwright 冒烟:六屏全部可达、无 console error
