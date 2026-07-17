# HomeV2 首屏空状态改造设计（步骤条 + 示例卡片 + 预计时间）

日期：2026-07-08
状态：待审阅
视觉定稿：`.superpowers/brainstorm/24540-1783511272/content/homepage-middle-zone-v4.html`（yiju 根目录，B v4 方案）

## 1. 背景与目标

当前 `/` 渲染 `HomeV2`，空状态只有「你好 / 今天需要我帮你做点什么吗？」+ 空输入框（`src/pages/HomeV2/modules/dialog/DialogEmptyState.tsx:47-65`）。新用户面临两个断点：

1. **流程认知缺失**：不知道提交后会发生什么（曾导致用户误以为已在执行而关闭页面，P776/P777）。
2. **白纸问题**：不知道第一句话该写什么。

本次改造在欢迎语和输入框之间加入五步流程条（含预计时间），在输入框下方加入带截图的跨品类示例卡片，并将欢迎语升级为价值主张。定位口径保持通用（不只是网站），用示例品类的多样性传达广度。

不改变：聊天框仍是唯一主行动；不新增画廊页面；不做结构化收单向导。

## 2. 改动范围

**改**：
- `src/pages/HomeV2/modules/dialog/DialogEmptyState.tsx` — 重构空状态布局
- 同目录新增 `ProcessSteps.tsx`、`ExampleCards.tsx`、`exampleProjects.ts`、`processTimings.ts`

**不改**：
- `DashboardGrid.tsx` 布局与模块 manifest
- 有会话后的 `Dialog.tsx`
- `GuidanceModal`（其持久化缺陷记为独立后续项，见 §10）

## 3. 首屏结构（自上而下）

1. 标题「你好」（沿用现有样式）
2. 副标题（价值主张）：**「说出你的需求，AI 团队从需求到交付帮你做完」**
3. 总耗时徽章：**「⏱ 一般项目从说出需求到上线，约 2~4 小时」**（胶囊样式，indigo 系）
4. **ProcessSteps 五步条**，每步 = 56px 圆角方块 icon + 步骤名 + 一行注释 + 耗时胶囊：

| 步骤 | 注释 | 耗时 |
|------|------|------|
| 💬 说出需求 | 一句话描述 | 1 分钟 |
| 🎯 明确需求 | AI 帮你补全细节 | 5-10 分钟 |
| 🤖 团队工作 | 多智能体协作 | 1~3 小时 |
| ✅ 自动验收 | 不达标自动返工 | 含在工作中 |
| 🚀 交付上线 | 可直接访问 | 即时 |

   icon 用 lucide-react（视觉稿中的 emoji 为示意；实现时选对应 lucide 图标，与 shadcn 风格一致）。
5. 输入框（现有 MagicCard + RainbowButton，仅改 placeholder 为「描述你想做的项目，越具体越好…」）
6. 引导小字：「— 试试这些，点击即可开始 —」
7. **ExampleCards 四卡**（150px 宽，截图 + 品类标签左下 + 耗时角标右下 + 标题 + 功能点小字，hover 浮起）：

| 卡片 | 品类 | 功能点 | 耗时角标 |
|------|------|--------|----------|
| ☕ 咖啡店官网 | 网站 | 菜单 · 预约 · 门店地图 | ~2h |
| 📦 库存管理系统 | 管理系统 | 入库出库 · 库存预警 | ~3h |
| 📊 销售数据看板 | 数据看板 | 图表 · 筛选 · 导出 | ~3h |
| 🛠 报价计算器 | 小工具 | 参数输入 · 实时报价 | ~1.5h |

   四个示例品类不同但**均为 Web 形态交付**（刻意选在收敛数据最稳的区间，不在首屏主动引导 APK 等历史收敛不稳的品类）。

## 4. 数据模型

`exampleProjects.ts` 导出静态数组：

```ts
interface ExampleProject {
  id: string;
  emoji: string;          // 标题前缀
  title: string;          // 咖啡店官网
  category: string;       // 网站 / 管理系统 / 数据看板 / 小工具
  features: string;       // "菜单 · 预约 · 门店地图"
  estLabel: string;       // "~2h"
  prefillText: string;    // 50-80 字完整需求描述，可直接发送质量
  screenshot?: string;    // 图片 URL；缺省时用 fallbackGradient
  fallbackGradient: string; // CSS 渐变，截图未就绪时的占位
}
```

prefillText 示例（咖啡店）：「做一个咖啡店官网，包含首页品牌介绍、菜单展示（分咖啡/甜点两类，含图片和价格）、在线预约座位表单、门店地址和地图。风格温暖简洁，适配手机端。」

`processTimings.ts` 集中管理所有时间文案常量，文件头部注明：

```
// TODO(校准): 上线前用真实 round 数据的 P80 分位替换以下占位值。
// 口径保守：宁可报长做短，不可报短做长。
```

## 5. 交互行为

- **点击示例卡片**：将 `prefillText` 写入输入框并聚焦光标至末尾。**不自动发送**。再点另一张卡直接覆盖（输入框已有用户手动编辑过的内容时，覆盖前不弹确认——文案短，误覆盖代价低，保持轻快）。
- 点击卡片不触发任何网络请求、不创建会话（会话仍由发送时 `onSendMessage` 创建，`modules/dialog/index.tsx:46-59` 逻辑不动）。
- 步骤条纯展示，无点击行为（阶段点亮/实时进度为后续项，见 §10）。

## 6. 截图资产

- （2026-07-08 已完成）截图取自**已有真实交付项目**的验收阶段 UX validation artifacts（OSS）：咖啡店官网/门店管理后台 = 项目 729、天气查询 = 项目 680、金融分析报告站 = 项目 744。不新跑生产 round。存放：`frontend/public/examples/*.webp`（随 OSS sync 部署）。
- 示例卡文案改写自这些项目的真实 requirement_text（用户口吻、50-80 字），保证"点击示例=提交已验证可收敛的需求形态"。
- `screenshot` 缺省时仍渲染 `fallbackGradient` + 品类标签作为兜底。

## 7. 响应式与暗色模式

- 桌面：五步条单行；示例卡单行四张。
- 窄屏（< 768px）：五步条保持单行、允许横向滚动（隐藏滚动条样式）；示例卡 2×2 网格。
- 暗色模式：全部使用现有 CSS 变量体系（`src/styles/variables.css` + `useDarkMode`），indigo 色值在暗色下取对应变量，截图占位渐变两种模式通用。

## 8. 测试

- 组件单测：`ProcessSteps` 渲染五步与时间文案；`ExampleCards` 渲染四卡、点击后回调收到正确 `prefillText`、无截图时渲染渐变占位。
- `npm run lint` 与 `npx tsc --noEmit` 通过。
- 上线前用 test-e2e skill 对生产首页跑一遍（登录前可见性 + 点卡预填 + 发送链路不回归）。

## 9. 部署

常规前端流程：`npm run build` → `aliyun oss sync dist/ oss://pro-hive/` → **bit.yisuitec.com 与 ones.yisuitec.com 两个 CDN 都刷新**（否则旧 index.html 命中旧 bundle）。

## 10. 明确不在本期（后续项）

1. 步骤条会话中点亮当前阶段（静态说明 → 活进度指示器）。
2. Coupling Estimator 接入：用户输入需求后实时替换个性化预计时间。
3. GuidanceModal 持久化修复（现仅靠路由 state 一次性触发，关掉永不再现）。
4. 时间常量的真实数据校准（上线前必须完成，但属数据任务非代码任务）。
5. 首页与 `/community` 社区案例的打通。

## 11. 风险

- **时间承诺风险**：占位时间若低于真实分布会造成预期违背，§4 的校准 TODO 是上线闸门。
- **示例质量风险**：prefillText 若引导出收敛差的项目会适得其反，四条文案需按已验证收敛良好的需求模式撰写（323 类难度）。
