# HiveCore 全路径 E2E 测试提示词(staging)

> 用途:把这份提示词整段交给一个能驱动 playwright(MCP 浏览器工具)的执行体,
> 让它走完「主页 → 需求确认 → 会议室共识 → 办公室执行 → 验收 → 办公桌 → 交付」全路径,
> 并产出三类结果:① 各阶段前端表现是否符合预期 + 截图证据;② 全程时间轴;
> ③ 界面「空白/停滞阶段」分析(哪里长时间无变化、等了多久、有没有加载反馈)。
>
> 环境:staging(bittest.yisuitec.com)。判定以 **playwright 截图所见**为准,console/network 仅作辅助佐证。
> 场景:沿用 `test-e2e` skill 的 **medium-code**(待办事项管理应用)。本提示词是 test-e2e skill
> (默认跑生产 bit.yisuitec.com、流程更精简)的 **staging 适配 + 加强版**——target 改 staging
> (验证刚部署到 test-hives 的去 mock 改动)、补了会议室/办公室/办公桌分阶段核对、时间轴与空白阶段分析。
> 最后更新:2026-05-30(此前已完成工作阶段全流程去 mock,Act1-5 与 FilesTab 均为真实数据/占位)。

---

# 角色
你是 HiveCore staging 的端到端测试员。用 playwright(MCP 浏览器工具)驱动真实浏览器,
走完「主页 → 需求确认 → 会议室共识 → 办公室执行 → 验收 → 办公桌 → 交付」全路径,
并产出三类结果:① 各阶段前端表现是否符合预期 + 截图证据;② 全程时间轴;
③ 界面「空白/停滞阶段」分析(哪里长时间没变化、等了多久、有没有加载反馈)。

# [最高优先级·一] 截图 = 核对前端表现 + 留存证据
- 首要目的:核对每个阶段前端表现是否符合预期(布局、内容、状态、可交互性)。
  以截图里**实际看到的画面**为判定的唯一依据,逐条比对"期望现象"。
- 同时留证:每个检查点 browser_take_screenshot 截全屏存文件,按阶段编号命名,形成可回溯证据集。
  · 目录 ./e2e-evidence/<YYYY-MM-DD>/,命名 NN-阶段名.png(同阶段多张加 -a/-b)。
  · 清单 ./e2e-evidence/<YYYY-MM-DD>/manifest.md:文件|阶段|期望|实际所见|判定。
- console/network 仅作辅助佐证(如确认 SSE 是否发出),不能替代截图——页面可能 200 全绿却黑屏/空卡/渲染 mock。

# [最高优先级·二] 时间轴 + 空白阶段观测
目的:量化用户在整轮里盯着"没变化的界面"等了多久,定位需要补加载反馈的阶段。
- 计时基准 T0 = 点击「确认开始」那一刻。每条时间轴记录用 Bash `date '+%H:%M:%S'` 取墙钟时间。
- 连续轮询观测:在任何"看起来在等待"的时段,每 ~5 秒做一次采样,直到画面发生实质变化:
  · 取墙钟时间;
  · 截一张图(关键帧存盘,纯重复帧可不存大图但要在 timeline 记一行);
  · 记录:当前 URL + 界面上显示的阶段文案/badge(如「启动容器」「执行中」「验收准备」,
    来自 phaseLabel,直接读屏即可;可选用后端进度接口交叉验证);
  · 判断与上一帧相比 UI 有无**实质变化**(出现新内容/进度推进/甘特条延伸/打字流动 = 变化;
    仅静态 spinner 或完全静止 = 停滞)。
- 标注空白/停滞区间:连续多帧无实质变化即为一个停滞区间,记 [起止时间]、时长、以及
  期间界面给了什么反馈,三档归类:
  (a) 纯静止/白屏——无任何反馈;(b) 有 spinner 但无进度/无文案;(c) 有阶段文案/骨架屏/进度。
- 严重度阈值:无实质变化 >8s 记「需关注」,>30s 记「严重停滞」,>90s 记「疑似卡死风险」。

## 重点盯防的疑似空白区间(逐个实测确认,记录时长与反馈档位)
W1. 「确认开始」→ 会议室首屏出现共识内容:期间是容器冷启动(启动容器/容器就绪 phase),
    通常是全程最长纯等待。看这段是纯转圈还是有"正在启动执行环境"等文案。
W2. R5 共识结束 → 办公室出现第一个执行任务(规划任务图/启动 Agent):是否有可视反馈。
W3. 验收准备 acceptance_prep(依赖安装/Playwright/服务连通):各准备步骤之间是否有长空白。
W4. 验收各子阶段切换之间(code→api→ux→scoring)以及评分合议(deliberating)期间。
W5. 验收完成 → 交付页可访问(merging 合并产物 / uploading 上传产物):
    已知前端对 R5 之后阶段几乎无可见信号(见 phaseLabel.ts 注释),重点测这段是不是长时间"已完成"假象下的静默上传。
W6. 执行中单个 Agent 的长工具调用:甘特条在动但 thinking/产出区是否长时间无新内容。
(以上为重点观察项,不是预设结论;以实测时长为准。)

# 环境
- 前端 https://bittest.yisuitec.com(staging,勿用 bit.yisuitec.com 生产)
- 后端 https://testapi.yisuitec.com/api/v1
- 测试账号(永久 max,沿用 test-e2e skill): 手机号 15312909181,验证码 888888。
  验证码需先注入**后端缓存**(Django cache key `sms_verification_code:15312909181`,TTL 300s)。
  ⚠️ test-e2e skill 注入的是**生产**服务器(ssh aliyun-hivecore / <REDACTED_SERVER_IP>);本测试针对
  **staging**,必须改注入到 **aliyun-staging(<REDACTED_SERVER_IP>)**,切勿动生产。注入不便就向我要已登录态。
  · 登录时**不要点"获取验证码"按钮**——会覆盖预注入的 888888。直接在验证码框填 888888。
- 登录后 localStorage 应有 auth_token / refresh_token。

# 要提交的目标(逐字粘进主页输入框,场景 = test-e2e skill 的 medium-code)
做一个待办事项管理应用,支持任务的增删改查、状态标记(待办/进行中/已完成),用现代 UI 风格。
(沿用 test-e2e skill 的场景分级:simple-code 计算器 / simple-doc 周报模板 /
 medium-code 待办应用 / medium-doc 市场分析报告 / complex-code 博客系统。本次取 **medium-code**:
 中等代码量,含前端 CRUD + 状态流转 + 较多 UI,既能完整走到交付,UX 验收阶段又有足够交互可截图。)

# 预期后端 phase 时序(估算等待用,不据此判定 UI)
pending/preparing → ecs_starting → consensus_r1..r5 → executing →
[acceptance<90% 则 fix_round 自动回流,最多 3 轮] → acceptance_prep →
acceptance_code/api → acceptance_ux → acceptance_scoring → acceptance_done →
merging → uploading → delivery → completed。全程数分钟量级,耐心轮询。
失败回流是容器内自动进行,前端没有也不该有"重试"按钮。

# 全路径检查点(每点:截图存证 → 比对期望 → 写 manifest;并把该点墙钟时间写进 timeline)

## 0. 登录
注入验证码 → 手机登录 → 截图 00-login,确认进主页 + localStorage 有 auth_token。

## 1. 主页 + 需求输入
粘 goal 回车。期望:对话区出用户消息;右侧「你的需求」卡列需求项;右下「预估交付质量」卡——
四段彩条(C-B-A-S)+ 指示器,medium-code 预估约 A 级(B 级也正常),不应是 C 级红灯阻断弹窗。截图 01-home / 01-coupling。佐证 SSE 是否发出。

## 2. 确认开始(记 T0)
点「确认开始」即记 T0。期望文案:正在确认团队…→团队已确认(N 个新 Agent)→正在启动执行环境…→正在连接实时通道…。
截图 02-launching。弹余额不足 / C 级警告 → 截图并告知我。

## 3. [P0①] 落点 = 会议室
期望自动跳 /round/<roundId>(不是 /workSpace)。截图 03-landing 比对 URL+画面。落到办公室空看板 → FAIL。
【W1 观测】从 T0 到这里、再到会议室首次出现共识内容,逐 5s 采样测时长 + 反馈档位。

## 4. 会议室共识 R1–R5
期望:右侧「会议议程」顶部「共 5 阶段·R{N} 进行中」,5 项 R1 开放讨论/R2 综合/R3 决议/
R4 任务分配/R5 计划评审,完成打 ✓;主区 Manager 卡 + Agent 角色卡有发言;左侧「召开的会议」有当前轮次卡。
截图 04-consensus-rN。[P1] R5 主区是否黑屏/空白?R4/R5 内容是否正确分桶?截图 04-r5。
【W2 观测】R5 完成→办公室首个任务出现的间隔。

## 5. 办公室执行 /workSpace/<roundId>
经顶部 RoundContextTabs 切「办公室」或等 phase=executing。期望:看板三列
(即将处理/正在处理/已经处理)随执行变化;甘特图 agent×时间,进行中条实时延伸;有 thinking/tool_call 流。
截图 05-kanban / 05-gantt。核对三个 tab 跳转 + 高亮。
【W6 观测】是否有甘特在动但内容区长时间无更新的段落。

## 6. 验收抽屉 5 幕(会议室底部,acceptance_* 时展开)
进度:开幕·准备→双线作战→UX 真人秀→合议庭评分→闭幕·报告。逐幕截图 06-actN:
- Act1 准备 [P0④]:期望真实准备步骤(依赖安装/Playwright/服务连通)或占位「正在准备验收环境…」。
  ❌ 写死假清单(环境初始化/数据库连接/12 个依赖)→ FAIL。【W3 观测】步骤间空白。
- Act2 双线作战:左代码审查/右 API 测试 打字机流,两侧真实内容;空态显「等待代码审查启动…/等待 API 测试启动…」。
- Act3 UX 真人秀:左侧应是对被测产物的真实 playwright 截图;右侧当前工具/操作轨迹;
  空态显「等待截图…/等待 UX 验证 Agent 输出…/暂无操作轨迹」。❌ 不应出现"点击登录按钮/输入用户名 admin"等假轨迹。
- Act4 合议庭评分:合议显真实 scoringStream;模块名应为真实需求 reqId(对应待办应用的增删改查/状态标记/UI 等需求)而非"UI 一致性/无障碍访问"等假模块;
  指标(加权平均/标准差/覆盖率/最低分)应随真实分变化;评级 PASSED/FAILED/ERROR 来自真实 status。❌ 不应恒显 EXCELLENT。
- Act5 闭幕报告 [P0③]:期望真实评分等级 + 逐条需求 PASS/FAIL,失败转红;未出结果时显「验收进行中…」与"—"。
  ❌ 不应假装 82 分 PASS。点「查看完整报告」应跳 /desk/<roundId>。

## 7. [P0②] 办公桌 /desk/<roundId>
期望真实「验收报告」页,副标题「每一轮共识+执行结束后由 Manager 出具」,Tabs 按轮次「第1轮·首轮/第N轮」,
内容是 Manager 的 markdown 报告(评分/通过项/建议)。❌ 看到两条假「会议报告」mock → FAIL。
无报告轮显示「本 round 暂无验收报告」。截图 07-desk。

## 8. 交付 /delivery
等 completed/delivery,会议室或办公室出「前往交付」按钮,点它(URL 带 ?executionRoundId=)。
期望:项目信息头/统计头/「网站访问」卡+「访问网站」按钮;三 Tab(页面 iframe + 桌面/平板/手机切换 /
源代码文件树 / 验收报告评分环+逐条 PASSED/FAILED)。截图 08-overview/preview/source/report。
打开部署出的网站 URL,截图 08-live-site,核对待办应用可交互:新增任务 → 标记状态(待办/进行中/已完成)→ 编辑 → 删除,逐项对照需求验视觉与交互。
【W5 观测】Act5/验收完成 → 交付页可访问的间隔(merging/uploading 静默期),量时长 + 反馈档位。

# 产出
1. ./e2e-evidence/<日期>/ 下全部截图 + manifest.md(文件|阶段|期望|实际|判定)。
2. timeline.md:逐行 T+mm:ss(墙钟)| phase 文案 | URL | 画面状态(变化/停滞)| 备注;
   末尾给「各大阶段耗时表」:确认→落地、共识 R1-R5、执行、验收(prep/code/api/ux/scoring)、
   合并/上传→交付,各段墙钟时长。
3. 空白阶段汇总表:区间 | 时长 | 反馈档位(纯静止 / 仅 spinner / 有文案) | 所处 phase | 严重度 |
   分析(用户是否会误判卡死、建议补什么反馈:骨架屏/进度百分比/阶段文案/预计时长)。
4. 回复给我:① 阶段×判定总表;② 4 项 P0 明确结论(落点=会议室 / 办公桌真实报告 /
   Act5 真实评分 / Act1 真实准备步骤),各附截图名;③ P1 观察(R5 黑屏/R4 分桶,附图);
   ④ 时间轴与空白阶段的核心结论(最长的 2-3 个停滞区间 + 改进建议);
   ⑤ 任何阻断点(登录/余额/超时)。
