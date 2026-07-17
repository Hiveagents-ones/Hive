# 新前端重建计划(表现层全删,逻辑层复用)

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development。任务简报在派工时由控制者生成于 .superpowers/sdd/task-rN-brief.md,本文件是范围与顺序的真源。

**Goal:** 按 `design/lifecycle-redesign.pen` 七屏设计稿重建整个核心流程前端;旧页面表现层全部删除,复用 api/store/hooks 逻辑层。

**Tech Stack:** React 18 + TS + Vite + zustand + CSS Modules(品牌色 #14c9c9/#0da5aa/#212536/#676d8d/#9cacc9/#e32019;Noto Serif SC 标题)。

## Global Constraints
- aliyun 分支直接提交;Conventional Commits 无 AI 署名;每 Bash 显式 cd 绝对路径
- 不用 Tailwind 间距类(unlayered reset 压制,项目已知死代码);间距走 module.css/内联
- 逻辑层复用白名单:src/api/*、chatStreamStore、useChatStream、useLaunchSequence、useNotifications、auth/AppContext 错误处理、ProjectShell 全部现有代码
- 旧页面在 R7 前保持可编译(新旧共存),R7 一次性删除

## 已核实事实(home-scout)
- 提交链:`conversationApi.createConversation({title})`(api/conversation.ts:69)→ `useChatStream().send(content)`(hooks/useChatStream.ts:22);输入值走 useChatStreamStore.setInputValue
- 案例数据:ExampleProject{id,emoji,title,category,features,estLabel,prefillText,screenshot?,fallbackGradient}(exampleProjects.ts:14-24)
- GuidanceModal 唯一引用 HomeV2.tsx(L3/34-37/142-147),组件目录可整删,无独立测试
- 五步文案源 processTimings.ts;欢迎区样式寄生在 HomePage.css(HomeV2.tsx L5 import)
- 需同步测试:DialogEmptyState.test / ExampleCards.test / exampleData.test / ProcessSteps.test

## 任务序列

### R1 新全局 chrome 与路由骨架
新 `src/layout/AppChrome.tsx`(极简顶栏:ONES 衬线 logo / 我的项目 / 探索 / 创作者平台 / 头像)。App.tsx:新增 `/home-next`(临时路由,R7 时切正式 `/`)、`/projects`、`/explore` 骨架页;/project/:id 已存在。旧路由暂不动。

### R2 新首页(设计稿第 1 屏)
`src/pages/Home/`:Hero(76px 双行衬线标题、"成品"青字、FROM WORDS TO DELIVERY 题注、920px 输入卡+投影、向导入口文案)+ ProcessBand(幽灵数字 01-05 + 信任锚点文案)+ CaseWall(分类 tab + 交付凭证卡:验收分/耗时/返工次数/圆桌轮数 + 用这个开头→/看成品)+ VisionBand(墨蓝反白 + 领域瓷片)。数据:新 `src/pages/Home/cases.ts`(扩展 ExampleProject 字段:score/reworks/roundtableRounds/liveUrl/group)。提交逻辑复用提交链,成功后 navigate(`/project/${projectId}`)。挂 `/home-next`。

### R3 需求向导(设计稿 1b/1c/1d)
`src/pages/Home/wizard/`:三步弹层(选类型/选参考/补细节),纯静态,动态 1~3 步("其他领域"跳过第 2 步,均可跳过),模板拼接初稿,"填入输入框,开始对话"回填不发送。

### R4 Stage2 澄清模块(设计稿第 2 屏)
`src/pages/ProjectShell/stages/clarify/`:三栏——左 chat(新 UI,复用 useChatStream/chatStreamStore;消费 requirement_start/requirement/requirement_end SSE 事件)+ 中设计预览(浏览器框,复用现有设计预览数据源——派工前需调研 design namespace 预览的取数方式)+ 右 RequirementCard(需求项打勾、"还差 N 项"、确认开工按钮→复用 useLaunchSequence)。壳的 clarify 分支从占位链接换成本模块。

### R5 Stage4/5 验收交付模块
`src/pages/ProjectShell/stages/deliver/`:预览 iframe(lifecycle.previewUrl)+ 验收报告摘要(复用 desk 的 artifacts 取数接口——派工前调研)+ 访问链接/下载。壳的 accept/deliver 分支换成本模块(accept 显示报告+返工状态,deliver 加成果链接)。

### R6 我的项目 + 探索页
`/projects`:项目列表(复用 project api,每项带阶段标签,点击进 /project/:id)。`/explore`:案例墙复用 R2 组件 + 社区项目数据接口(复用 community 的取数)。

### R7 大清除与路由切换
`/home-next` 转正为 `/`;删除路由与源码:HomeV2 全目录、HomePage.css、WorkSpace、RoundTableMeeting、Desk、Delivery、WorkTree、OverviewHistory、Community、GuidanceModal、HeaderDock、HeaderSearch、InteractiveGridPattern、TicketCreatePage、DashboardGrid 及其 module 系统;App.tsx 收敛为:/ 、/login、/project/:id、/projects、/explore、/creator*、/pricing、/profileCenter、/oauth。修全部残余 import;删除孤儿测试;全量 vitest+tsc+build。ExecuteStage 抽屉链接从 /round /workTree 改为壳内提示(圆桌详情抽屉留 backlog)。

### R8 视觉验收
mock API + Playwright 逐屏对照设计稿(首页/向导/澄清/执行双态/交付),截图存档;偏差回修。

## 执行规则
每任务:控制者写 brief → 实施(sonnet;纯转录用 haiku)→ review-package → 评审(sonnet)→ 记账本。R4/R5 派工前先派 Explore 查数据源事实。
