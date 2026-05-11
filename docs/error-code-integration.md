# 前端错误码适配指南

## 1. 变更概述

后端已上线统一错误码体系。所有 API 错误响应格式从：

```json
{"error": "No project linked"}
```

变为：

```json
{
  "code": 4990003,
  "params": {},
  "message": "资源不存在",
  "error": "资源不存在"
}
```

> `error` 字段是临时兼容层，值等于 `message`。前端适配完成后后端将移除此字段。

## 2. 响应格式

### 错误响应

```typescript
interface ErrorResponse {
  code: number;       // 7位错误码，如 4010001
  params: Record<string, string>;  // 动态参数
  message: string;    // 用户可见提示（当前为中文，后续按 Accept-Language 返回）
  error: string;      // 兼容字段，等于 message（将废弃）
}
```

### 成功响应

不变，仍为 `{ data: ... }` 或 DRF 序列化器输出。

## 3. 错误码查询 API

```
GET /api/v1/error-codes/              → 全部错误码定义
GET /api/v1/error-codes/?module=AUTH  → 按模块过滤
GET /api/v1/error-codes/4010001/      → 单条定义
```

响应带 `Cache-Control: public, max-age=3600`，建议前端启动时拉取一次缓存到内存。

单条定义结构：

```json
{
  "module": "AUTH",
  "type": "error",
  "http_status": 401,
  "level": "INFO",
  "retryable": false,
  "alert": false,
  "deprecated": false,
  "params": [],
  "i18n": {
    "zh": {
      "message": "登录已过期，请重新登录",
      "resolution": "跳转登录页重新登录"
    },
    "en": {
      "message": "Session expired, please log in again",
      "resolution": "Redirect to login page"
    }
  },
  "ui_hint": {
    "action": "redirect",
    "redirect_to": "/login",
    "retry_after": null
  }
}
```

## 4. 编码规则

```
T  MM  NNNN
│  │   └── 序号
│  └────── 模块码
└───────── 4=客户端问题  5=服务端问题  2=业务状态（非错误）
```

| 模块码 | 缩写 | 含义 |
|--------|------|------|
| 01 | AUTH | 认证与登录 |
| 02 | REG | 注册与激活 |
| 03 | PERM | 权限与访问控制 |
| 04 | FILE | 文件与存储 |
| 05 | PROJ | 项目管理 |
| 06 | TEAM | 团队与 Agent |
| 07 | EXEC | 任务执行 |
| 08 | DLVR | 交付与下载 |
| 09 | PAY | 支付与计费 |
| 99 | SYS | 系统级 |

## 5. 前端适配要点

### 5.1 全局错误拦截

当前 `AppContext.tsx` 读取 `detail || message`：

```typescript
// 现在（兼容期内可继续工作）
const serverMessage = errorData?.detail || errorData?.message || "";
```

建议改为：

```typescript
const code = errorData?.code as number | undefined;
const message = errorData?.message as string || "";
const params = errorData?.params as Record<string, string> || {};
```

### 5.2 ui_hint 行为分发

从错误码缓存中查找 `ui_hint`，根据 `action` 执行对应行为：

| action | 前端行为 |
|--------|---------|
| `toast` | 显示 toast 提示 |
| `modal` | 弹出模态框（升级套餐、联系客服等） |
| `redirect` | 跳转到 `redirect_to` 指定路径 |
| `retry` | 显示重试按钮，`retry_after` 秒后可点击 |
| `none` | 静默处理，不展示 |

### 5.3 i18n 消息渲染

后端返回的 `message` 是已渲染的中文兜底。如需前端控制语言：

1. 请求时设置 `Accept-Language: en` 头
2. 或从缓存的错误码定义中取 `i18n[lang].message`，用 `params` 做模板插值：

```typescript
function renderMessage(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key) => params[key] ?? `{${key}}`);
}

// 例：renderMessage("单文件不能超过{limit}，当前套餐：{tier}", {limit: "10MB", tier: "免费版"})
// → "单文件不能超过10MB，当前套餐：免费版"
```

### 5.4 特殊场景

**useLaunchSequence.ts** 当前读取 `response.data.error`：

```typescript
// 现在（兼容期内可继续工作）
const backendMsg = axiosErr.response?.data?.error || "";
```

建议改为读取 `code` 做精确判断：

```typescript
const code = axiosErr.response?.data?.code;
if (code === 4050002) {
  // 并行项目超限
} else if (code === 4050003) {
  // 积分不足
}
```

### 5.5 retryable 判断

```typescript
// 是否显示重试按钮
const errorDef = errorCodeCache.get(code);
if (errorDef?.retryable) {
  showRetryButton();
}
```

## 6. 常用错误码速查

| 错误码 | 场景 | action |
|--------|------|--------|
| `4010001` | Token 过期 | redirect → /login |
| `4010005` | 账号或密码错误 | toast |
| `4010010` | 连续密码错误锁定 | modal |
| `4030001` | 无权限访问项目 | redirect → /projects |
| `4040001` | 单文件超限 | modal（params: tier, limit） |
| `4040003` | 存储容量超限 | modal（params: used, total） |
| `4050001` | 项目数量超限 | modal（params: tier, current, max） |
| `4050002` | 并行项目超限 | modal（params: tier, current, max） |
| `4050003` | 积分不足 | modal（params: balance） |
| `4990003` | 通用资源不存在 | toast |
| `4990004` | 缺少必填参数 | toast（params: field） |
| `5070003` | AI 服务不可用 | retry |
| `5040003` | 文件服务异常 | retry |

## 7. 适配完成后

通知后端移除兼容层（`_exception_handler.py` 中的 `error` 字段）。
