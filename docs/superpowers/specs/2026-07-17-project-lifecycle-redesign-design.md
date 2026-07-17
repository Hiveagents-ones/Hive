# 项目生命周期视图大改版 — 设计文档

日期:2026-07-17
状态:待评审

## 背景与问题

用户反馈"不知道产品能干什么",拆解为三类困惑:

1. **不知道定位**:不清楚能做哪类项目、边界在哪
2. **不知道怎么开口**:不知道需求该怎么描述
3. **提交后不知道干嘛**:面对 workSpace / round / desk / workTree 多个入口,不知道看哪、等多久、下一步做什么

根源:现有信息架构按内部系统结构组织(每个后端模块一个前端页面),是工程师视角;用户视角只有一件事——"我要做个东西,现在做到哪了"。

产品当前无存量用户,**不需要考虑迁移兼容**:旧路由直接删除,无 redirect,无灰度开关。

## 核心理念

信息架构从"以功能页面为中心"改为"以项目生命周期为中心"。用户全程只面对一个对象:自己的项目,视图随生命周期五阶段变形:

```
阶段1 构想 → 阶段2 澄清 → 阶段3 执行 → 阶段4 验收 → 阶段5 交付
```

## 1. 路由与外壳

```
/                → 首页(能力画廊 + 输入框,阶段1)
/project/:id     → ProjectShell 项目视图外壳(阶段2~5)
/explore         → 探索(社区 + 案例墙合并)
/creator...      → 创作者平台(现有路由保留)
```

**删除的路由**(组件迁入阶段模块后源文件删除):`/workSpace/*`、`/round/:roundId`、`/desk/:roundId`、`/work`、`/workTree`、`/overviewHistory`、`/delivery`、`/community`(并入 /explore)。

**ProjectShell 职责**(保持薄):

- 挂载时调用聚合接口 `GET /api/projects/:id/lifecycle` 一次,获取 `{stage, conversation_id, round_id, delivery_url, progress}`(字段以实际 model 为准,实施时逐一核对定义)
- 渲染常驻顶部 **LifecycleBar**(五阶段进度条)
- 按 `stage` 通过 `React.lazy` + Suspense 按需加载阶段模块 —— 任一时刻只挂载一个阶段模块
- 持有 SSE 订阅(复用现有 realtime 单例),订阅生命周期与壳同长,阶段切换不重连;收到阶段变更事件驱动模块切换

## 2. 阶段模块

### Stage1 构想(首页 `/`,不在壳内)

- 上半:输入框 + "不知道怎么描述?"向导入口(三步:选类型 → 选参考案例 → 填空补充「给谁用/有什么内容」,产出结构化需求初稿填入输入框,不自动发送)
- 下半:**案例墙** —— `exampleProjects.ts` 扩展为按类型分组(官网 / 管理后台 / 数据应用 / 报告站),每类 3-5 个真实交付案例,带截图、耗时标签、"看成品"链接;复用现有 ExampleCards 卡片组件
- **删除 GuidanceModal**(关掉即失效的弹窗引导无效);DialogEmptyState 被替代部分一并删除
- 发出第一条消息 → 后端创建 conversation + project(现有逻辑不变) → 跳转 `/project/:id`

### Stage2 澄清

- 左侧:现有 chat 组件基本原样迁入
- 右侧新组件 **RequirementCard**:消费现有 SSE 需求流事件(`requirement_start` / `requirement` / `requirement_end`),把 AA 澄清出的需求项实时打勾;底部为提交执行按钮,需求项集齐前置灰并显示"还差 N 项"
- 纯前端消费现有事件,后端不改

### Stage3 执行(合并 workSpace + workTree + round)

- 主区 **TeamFeed**:摘要级团队动态流("后端 Agent 完成了 API 设计""QA 开始验收"),由壳内的事件 → 里程碑映射表对现有 SSE 事件做前端聚合;信息不够人话再考虑后端补聚合层
- 顶部显著提示:"预计 X 小时,可关闭页面,完成后通知你"
- 抽屉(点开才挂载):圆桌详情(RoundTableMeeting 迁入)、workTree、完整日志
- 现有 workSpace 核心面板迁为本模块子组件
- 设计约束:主视图信息密度刻意压低,只回答三个问题 —— 现在在哪、AI 在干嘛、我要不要做什么;禁止原始事件直灌

### Stage4/5 验收 + 交付(合并 desk + delivery)

- 成果预览 iframe + 验收报告摘要(desk 组件迁入) + 访问链接与操作区(delivery 迁入)
- 不达标自动返工时,LifecycleBar 回退到执行态并展示原因条

## 3. 数据流

- **唯一新增后端接口**:`lifecycle` 聚合(DRF 一个 view,从 Project / Conversation / Round 现有模型拼装)
- 阶段推进靠 SSE:壳监听现有事件(执行开始 / round 完成 / 验收结果),映射到 stage 状态机;SSE 断线时 fallback 轮询 lifecycle 接口
- 前端状态:壳层一个 `ProjectLifecycleStore`(与现有 store 方案一致);阶段模块只读壳层 store + 各自局部状态,模块间不横向依赖

## 4. 导航收敛

侧边栏三项:

1. **我的项目** —— 项目列表,每项带阶段标签(替代 overviewHistory)
2. **探索** —— 社区 + 案例墙合并
3. **创作者平台** —— Skills 等高级功能归位,不删功能

TwoLevelSidebar 相应简化。

## 5. 实施顺序(纯开发顺序,按 PR 可评审拆分)

1. ProjectShell 壳 + Stage3 执行模块(直击"提交后不知道干嘛")
2. Stage1 首页改版(案例墙 + 向导,删 GuidanceModal)
3. Stage2 RequirementCard
4. Stage4/5 合并 + 导航收敛 + 删除全部旧路由与旧页面文件

## 6. 错误处理

- lifecycle 接口失败:壳展示重试态,不渲染阶段模块
- SSE 断线:自动重连(现有双看门狗机制)+ 轮询兜底
- 阶段事件与接口状态冲突:以 lifecycle 接口为准(重新拉取校正)

## 7. 测试

- 每个阶段模块独立单测(现有 DialogEmptyState.test 等模式延续)
- 壳的 stage 状态机单测:各 SSE 事件 → 阶段迁移
- RequirementCard 对需求流事件序列的消费测试
- E2E:test-e2e skill 覆盖 首页开口 → 澄清 → 提交 → 执行 → 交付 全链路

## 8. 明确不做

- 不做灰度 / feature flag(项目惯例,直接换实现)
- 不做旧路由 redirect(无存量用户)
- TeamFeed 后端聚合层(先前端映射,不够再说)
