<p align="center">
  <img src="src/assets/logo-day.png" alt="HiveCore Logo" width="200" />
</p>

<h1 align="center">HiveCore Frontend</h1>

<p align="center">
  <strong>注重交付质量的低门槛多智能体协作平台</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19.2.0-61DAFB?style=flat-square&logo=react" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-7.2-646CFF?style=flat-square&logo=vite" alt="Vite" />
  <img src="https://img.shields.io/badge/Ant%20Design-5.29-0170FE?style=flat-square&logo=antdesign" alt="Ant Design" />
  <img src="https://img.shields.io/badge/Tailwind%20CSS-4.1-06B6D4?style=flat-square&logo=tailwindcss" alt="Tailwind CSS" />
</p>

---

## 📖 项目简介

HiveCore Frontend 是一个现代化的多智能体协作平台前端应用，提供完整的 **需求输入 → 团队组建 → 执行监控 → 交付成果** 工作流。平台通过智能 Agent 推荐和实时协作监控，帮助用户高效完成复杂项目。

### 核心亮点

- 🤖 **智能 Agent 推荐** - 基于需求自动推荐最佳 Agent 组合
- 📊 **实时执行监控** - SSE 推送执行进度，可视化 Agent 协作状态
- 🎨 **现代化 UI** - Ant Design + Tailwind CSS，支持深色/浅色主题
- 🔐 **多方式认证** - 手机号、邮箱、OAuth (微信/QQ/GitHub/Google/Apple)
- 📱 **响应式设计** - 适配桌面和移动端设备

---

## ✨ 功能特性

### 工作流程

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   首页      │ ──▶ │  团队组建    │ ──▶ │  执行监控    │ ──▶ │  交付成果    │
│  需求输入   │     │  Agent配置   │     │  实时进度    │     │  文件下载    │
└─────────────┘     └─────────────┘     └─────────────┘     └─────────────┘
```

### 主要功能模块

| 模块 | 功能描述 |
|------|----------|
| **首页** | 自然语言需求输入、文档上传、需求澄清问答、完整性评估 |
| **登录/注册** | 手机号验证、邮箱验证、OAuth 第三方登录、二维码认证 |
| **团队组建** | Agent 智能推荐、秘塔 Agent 创建、团队配置、成本预估 |
| **执行监控** | 实时进度推送、Agent 状态可视化、需求验收跟踪 |
| **交付中心** | 工作成果展示、文件分组下载、协作历史回顾 |
| **个人中心** | 用户信息编辑、项目历史、使用统计、任务管理 |
| **社区** | 社区项目展示、Agent 推荐、最佳实践分享 |

---

## 🛠️ 技术栈

### 核心框架

| 技术 | 版本 | 用途 |
|------|------|------|
| [React](https://react.dev/) | 19.2.0 | UI 框架（函数式组件 + Hooks） |
| [TypeScript](https://www.typescriptlang.org/) | 5.9.3 | 类型安全 |
| [Vite](https://vite.dev/) | 7.2.4 | 构建工具（极速 HMR） |
| [React Router](https://reactrouter.com/) | 7.10.0 | 路由管理 |

### UI 与样式

| 技术 | 版本 | 用途 |
|------|------|------|
| [Ant Design](https://ant.design/) | 5.29.1 | 企业级 UI 组件库 |
| [Tailwind CSS](https://tailwindcss.com/) | 4.1.18 | 原子化 CSS 框架 |
| [Framer Motion](https://www.framer.com/motion/) | 12.27.0 | 动画效果 |
| [Lucide React](https://lucide.dev/) | 0.554.0 | 图标库 |

### 数据可视化

| 技术 | 版本 | 用途 |
|------|------|------|
| [ECharts](https://echarts.apache.org/) | 6.0.0 | 统计图表 |
| [ReactFlow](https://reactflow.dev/) | 11.11.4 | 流程图编辑器 |

### 文件处理

| 技术 | 版本 | 用途 |
|------|------|------|
| [react-pdf](https://react-pdf.org/) | 10.2.0 | PDF 查看器 |
| [react-markdown](https://github.com/remarkjs/react-markdown) | 10.1.0 | Markdown 渲染 |
| [react-syntax-highlighter](https://github.com/react-syntax-highlighter/react-syntax-highlighter) | 16.1.0 | 代码高亮 |

---

## 🚀 快速开始

### 环境要求


- Node.js >= 18.0.0
- npm >= 9.0.0

### 安装

```bash
# 克隆仓库
git clone https://github.com/your-org/hivecore-frontend.git
cd hivecore-frontend

# 安装依赖
npm install
```

### 配置

复制环境变量模板并修改：

```bash
cp .env.example .env
```

```env
# .env
VITE_API_BASE_URL=http://localhost:8000/api/v1
```

### 启动开发服务器

```bash
npm run dev
```

访问 http://localhost:5173

### 构建生产版本

```bash
npm run build
```

构建产物输出到 `dist/` 目录。

### 其他命令

```bash
# 代码检查
npm run lint

# 预览生产构建
npm run preview
```

---

## 📁 项目结构

```
frontend/
├── public/                     # 静态资源
├── src/
│   ├── api/                    # API 服务层
│   │   ├── client.ts           # Axios 实例与拦截器
│   │   ├── auth.ts             # 认证 API
│   │   ├── project.ts          # 项目管理 API
│   │   ├── execution.ts        # 执行与 SSE 推送
│   │   ├── agent.ts            # Agent 管理 API
│   │   ├── conversation.ts     # 对话消息 API
│   │   ├── file.ts             # 文件上传下载
│   │   └── types.ts            # API 类型定义
│   │
│   ├── assets/                 # 静态资源（Logo、图标、背景）
│   │
│   ├── components/             # 可复用组件
│   │   ├── Header/             # 页头组件
│   │   ├── HeaderDock/         # 顶部 Dock 菜单
│   │   ├── ProjectMonitoring/  # 项目执行监控
│   │   ├── StartProject/       # 团队配置表格
│   │   ├── TeamFormTree/       # 团队组建流程图
│   │   ├── PokeChat/           # 精灵球对话框
│   │   ├── FilePreviewDialog/  # 文件预览
│   │   ├── MagicCard/          # 魔法卡片
│   │   └── ...                 # 更多组件
│   │
│   ├── contexts/               # React Context
│   │   └── AppContext.tsx      # 全局状态（header、登录、项目）
│   │
│   ├── hooks/                  # 自定义 Hooks
│   │   ├── useDarkMode.ts      # 深色模式
│   │   ├── useExecutionStream.ts # SSE 执行流
│   │   └── useProjectObservability.ts
│   │
│   ├── pages/                  # 业务页面
│   │   ├── HomePage/           # 首页（需求输入）
│   │   ├── StartUsingPage/     # 登录注册
│   │   ├── TeamBuildingPage/   # 团队组建
│   │   ├── MonitoringPage/     # 执行监控
│   │   ├── Delivery/           # 交付成果
│   │   ├── OverviewHistory/    # 个人中心
│   │   └── CommunityPage/      # 社区
│   │
│   ├── styles/                 # 全局样式
│   ├── type/                   # TypeScript 类型定义
│   ├── utils/                  # 工具函数
│   │
│   ├── App.tsx                 # 根组件（路由配置）
│   └── main.tsx                # 应用入口
│
├── .env.example                # 环境变量模板
├── vite.config.ts              # Vite 配置
├── tsconfig.json               # TypeScript 配置
├── tailwind.config.js          # Tailwind 配置
└── package.json                # 依赖配置
```

---

## 🔗 API 集成

### 请求配置

API 客户端基于 Axios，支持：

- 自动添加 Authorization Token
- 请求/响应驼峰与蛇形自动转换
- 401 错误自动弹出登录弹窗
- 请求超时处理（默认 60s）

```typescript
// 使用示例
import { projectApi, executionApi } from '@/api';

// 获取项目列表
const projects = await projectApi.getProjects();

// 启动执行
const result = await executionApi.startExecution(requirement);
```

### SSE 实时推送

执行进度通过 SSE (Server-Sent Events) 实时推送：

```typescript
import { executionApi } from '@/api';

executionApi.subscribeToExecution(executionRoundId, {
  onData: (event) => {
    console.log('进度更新:', event);
  },
  onError: (error) => {
    console.error('连接错误:', error);
  },
  onComplete: () => {
    console.log('执行完成');
  }
});
```

---

## 🎨 主题系统

支持深色和浅色两种主题，自动跟随系统设置或手动切换：

```typescript
import { useDarkMode } from '@/hooks/useDarkMode';

function MyComponent() {
  const { isDarkMode, toggleDarkMode } = useDarkMode();

  return (
    <button onClick={toggleDarkMode}>
      当前主题: {isDarkMode ? '深色' : '浅色'}
    </button>
  );
}
```

Logo 会根据主题自动切换：

| 主题 | Logo |
|------|------|
| 浅色模式 | `logo-day.png` |
| 深色模式 | `logo-night.png` |

---

## 📦 部署

### AWS S3 + CloudFront

```bash
# 构建
npm run build

# 同步到 S3
aws s3 sync dist/ s3://bit.yisuitec.com/ --exclude "*.map"

# 刷新 CDN 缓存
aws cloudfront create-invalidation --distribution-id E1WKPQ3AKL69XP --paths "/*"
```

### 环境变量

| 变量 | 说明 | 示例 |
|------|------|------|
| `VITE_API_BASE_URL` | 后端 API 地址 | `https://mainapi.yisuitec.com/api/v1` |

---

## 🔌 路由结构

| 路由 | 页面 | 说明 |
|------|------|------|
| `/` | HomePage | 首页，需求输入 |
| `/login` | StartUsingPage | 登录/注册 |
| `/team` | TeamBuildingPage | 团队组建 |
| `/monitoring` | MonitoringPage | 执行监控 |
| `/monitoring/:projectId` | MonitoringPage | 指定项目监控 |
| `/delivery` | Delivery | 交付成果 |
| `/overviewHistory` | OverviewHistory | 个人中心 |
| `/community` | CommunityPage | 社区 |
| `/communityProject` | CommunityProject | 社区项目详情 |
| `/oauth/callback/:provider` | OAuthCallbackPage | OAuth 回调 |

---

## 🧩 核心组件

### ProjectMonitoring

项目执行监控组件，显示需求列表、验收状态和 Agent 工作状态。

```tsx
import ProjectMonitoring from '@/components/ProjectMonitoring';

<ProjectMonitoring
  projectId={projectId}
  requirements={requirements}
  onAcceptanceChange={handleChange}
/>
```

### TeamFormTree

基于 ReactFlow 的团队组建流程图，支持节点拖拽和连接。

```tsx
import TeamFormTree from '@/components/TeamFormTree';

<TeamFormTree
  agents={selectedAgents}
  onTeamChange={handleTeamChange}
/>
```

### PokeChat

可拖拽的精灵球对话框组件。

```tsx
import PokeChat from '@/components/PokeChat';

<PokeChat
  visible={visible}
  messages={messages}
  onClose={() => setVisible(false)}
/>
```

---

## 📊 数据可视化

### ECharts 集成

用于个人中心的统计图表展示：

- 任务分布饼图
- 使用趋势柱状图
- 项目统计数据

### ReactFlow 集成

用于团队组建的流程图展示：

- Agent 节点可视化
- 协作关系连线
- 拖拽编辑支持

---

## 🔒 认证方式

| 方式 | 说明 |
|------|------|
| 📱 手机号 | 手机号 + 短信验证码 |
| 📧 邮箱 | 邮箱 + 邮件验证码 |
| 🔗 微信 | OAuth 2.0 授权 |
| 🔗 QQ | OAuth 2.0 授权 |
| 🔗 GitHub | OAuth 2.0 授权 |
| 🔗 Google | OAuth 2.0 授权 |
| 🔗 Apple | OAuth 2.0 授权 |

---

## 🧪 测试

项目使用 Playwright 进行 E2E 测试：

```bash
# 运行测试
npx playwright test

# 带 UI 运行
npx playwright test --ui
```

---

## 📄 许可证

本项目为私有项目，保留所有权利。

---

## 🤝 贡献

1. Fork 本仓库
2. 创建特性分支 (`git checkout -b feat/amazing-feature`)
3. 提交更改 (`git commit -m 'feat: add amazing feature'`)
4. 推送到分支 (`git push origin feat/amazing-feature`)
5. 创建 Pull Request

### 提交规范

使用 [Conventional Commits](https://www.conventionalcommits.org/) 规范：

- `feat`: 新功能
- `fix`: Bug 修复
- `docs`: 文档更新
- `style`: 代码格式
- `refactor`: 重构
- `test`: 测试
- `chore`: 其他

---

<p align="center">
  <sub>Built with ❤️ by HiveCore Team</sub>
</p>
