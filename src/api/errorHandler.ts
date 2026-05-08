/**
 * API Error Handler
 *
 * 根据后端返回的错误码自动适配 toast / modal / redirect / retry 等处理方式
 *
 * Usage:
 *   import { handleApiErrorByCode } from '@/api';
 *   handleApiErrorByCode(error); // 自动根据错误码展示提示
 */

import { message, Modal } from "antd";
import type { AxiosError } from "axios";

// ============ 支持 AntdApp context 注入（解决全局静态 message 在 <App> 下不显示的问题) ============
interface MessageLike {
  error: (content: string) => void;
  warning: (content: string) => void;
  info: (content: string) => void;
  success: (content: string) => void;
  loading: (content: string) => void;
}

interface ModalLike {
  error: (config: { title: string; content: string; okText: string }) => void;
  warning: (config: { title: string; content: string; okText: string }) => void;
  info: (config: { title: string; content: string; okText: string }) => void;
}

let _messageInstance: MessageLike | null = null;
let _modalInstance: ModalLike | null = null;

export function setMessageInstance(instance: MessageLike) {
  _messageInstance = instance;
}

export function setModalInstance(instance: ModalLike) {
  _modalInstance = instance;
}

function getMessage(): MessageLike {
  return _messageInstance || message;
}

function getModal(): ModalLike {
  return _modalInstance || Modal;
}
// =====================================================================

export type ErrorSeverity = "error" | "warning" | "status";
export type ErrorActionType = "toast" | "modal" | "redirect" | "retry" | "none";

export interface ErrorCodeDefinition {
  code: string;
  severity: ErrorSeverity;
  httpStatus: number | null;
  level: string;
  message: string;
  action: ErrorActionType;
  redirectUrl?: string;
  retryDelay?: number; // 秒
  retryable: boolean;
}

export interface ErrorHandleResult {
  handled: boolean;
  action?: ErrorActionType;
  message?: string;
  code?: string;
  redirectUrl?: string;
}

export interface ErrorHandlerOptions {
  /** 是否跳过自动 redirect，让调用方自行处理 */
  skipRedirect?: boolean;
  /** 重试回调函数（当 action 为 retry 时调用） */
  onRetry?: () => void;
  /** 自定义参数替换 */
  params?: Record<string, string | number>;
}

// ==================== 错误码定义 ====================

const ERROR_CODES: Record<string, ErrorCodeDefinition> = {
  // === AUTH (01) ===
  "4010001": {
    code: "4010001",
    severity: "error",
    httpStatus: 401,
    level: "INFO",
    message: "登录已过期，请重新登录",
    action: "redirect",
    redirectUrl: "/login",
    retryable: false,
  },
  "4010002": {
    code: "4010002",
    severity: "error",
    httpStatus: 401,
    level: "ERROR",
    message: "登录信息异常，请重新登录",
    action: "redirect",
    redirectUrl: "/login",
    retryable: false,
  },
  "4010003": {
    code: "4010003",
    severity: "error",
    httpStatus: 401,
    level: "INFO",
    message: "登录已过期，请重新登录",
    action: "redirect",
    redirectUrl: "/login",
    retryable: false,
  },
  "4010004": {
    code: "4010004",
    severity: "error",
    httpStatus: 401,
    level: "INFO",
    message: "您的账号已在其他设备登录",
    action: "modal",
    retryable: false,
  },
  "4010005": {
    code: "4010005",
    severity: "error",
    httpStatus: 400,
    level: "WARN",
    message: "账号或密码错误",
    action: "toast",
    retryable: true,
  },
  "4010006": {
    code: "4010006",
    severity: "error",
    httpStatus: 400,
    level: "DEBUG",
    message: "图形验证码错误",
    action: "toast",
    retryable: true,
  },
  "4010007": {
    code: "4010007",
    severity: "error",
    httpStatus: 400,
    level: "DEBUG",
    message: "图形验证码已过期",
    action: "toast",
    retryable: true,
  },
  "4010008": {
    code: "4010008",
    severity: "error",
    httpStatus: 400,
    level: "DEBUG",
    message: "验证码错误",
    action: "toast",
    retryable: true,
  },
  "4010009": {
    code: "4010009",
    severity: "error",
    httpStatus: 400,
    level: "DEBUG",
    message: "验证码已过期",
    action: "toast",
    retryable: true,
  },
  "4010010": {
    code: "4010010",
    severity: "error",
    httpStatus: 403,
    level: "ERROR",
    message: "密码错误次数过多，账号已锁定 15 分钟",
    action: "modal",
    retryable: false,
  },
  "4010011": {
    code: "4010011",
    severity: "error",
    httpStatus: 403,
    level: "ERROR",
    message: "账号已被禁用",
    action: "modal",
    retryable: false,
  },
  "4010012": {
    code: "4010012",
    severity: "error",
    httpStatus: 403,
    level: "WARN",
    message: "账号未激活",
    action: "redirect",
    redirectUrl: "/activate",
    retryable: false,
  },
  "4010013": {
    code: "4010013",
    severity: "error",
    httpStatus: 403,
    level: "WARN",
    message: "当前 IP 访问受限",
    action: "modal",
    retryable: false,
  },
  "4010014": {
    code: "4010014",
    severity: "error",
    httpStatus: 429,
    level: "WARN",
    message: "短信发送过于频繁，请稍后再试",
    action: "retry",
    retryDelay: 60,
    retryable: true,
  },
  "4010015": {
    code: "4010015",
    severity: "error",
    httpStatus: 429,
    level: "WARN",
    message: "今日短信发送次数已达上限",
    action: "modal",
    retryable: false,
  },
  "4010016": {
    code: "4010016",
    severity: "error",
    httpStatus: 400,
    level: "DEBUG",
    message: "密码不符合要求，至少需要6个字符",
    action: "toast",
    retryable: true,
  },
  "4010017": {
    code: "4010017",
    severity: "error",
    httpStatus: 400,
    level: "WARN",
    message: "原密码错误",
    action: "toast",
    retryable: true,
  },

  // === REG (02) ===
  "4020001": {
    code: "4020001",
    severity: "error",
    httpStatus: 409,
    level: "DEBUG",
    message: "该手机号/邮箱已注册",
    action: "toast",
    retryable: false,
  },
  "4020002": {
    code: "4020002",
    severity: "error",
    httpStatus: 400,
    level: "DEBUG",
    message: "密码强度不足",
    action: "toast",
    retryable: true,
  },
  "4020003": {
    code: "4020003",
    severity: "error",
    httpStatus: 400,
    level: "DEBUG",
    message: "注册验证码错误",
    action: "toast",
    retryable: true,
  },
  "4020004": {
    code: "4020004",
    severity: "error",
    httpStatus: 400,
    level: "DEBUG",
    message: "注册验证码已过期",
    action: "toast",
    retryable: true,
  },
  "4020005": {
    code: "4020005",
    severity: "error",
    httpStatus: 400,
    level: "INFO",
    message: "激活链接已过期",
    action: "toast",
    retryable: true,
  },
  "4020006": {
    code: "4020006",
    severity: "error",
    httpStatus: 400,
    level: "WARN",
    message: "激活链接无效",
    action: "modal",
    retryable: false,
  },

  // === PERM (03) ===
  "4030001": {
    code: "4030001",
    severity: "error",
    httpStatus: 403,
    level: "WARN",
    message: "无权限访问该项目",
    action: "redirect",
    redirectUrl: "/projects",
    retryable: false,
  },
  "4030002": {
    code: "4030002",
    severity: "error",
    httpStatus: 403,
    level: "WARN",
    message: "无权限使用该 Agent",
    action: "redirect",
    redirectUrl: "/agents",
    retryable: false,
  },
  "4030003": {
    code: "4030003",
    severity: "error",
    httpStatus: 403,
    level: "WARN",
    message: "无权限执行该操作",
    action: "toast",
    retryable: false,
  },

  // === FILE (04) ===
  "4040001": {
    code: "4040001",
    severity: "error",
    httpStatus: 400,
    level: "INFO",
    message: "单文件不能超过{limit}，当前套餐：{tier}",
    action: "modal",
    retryable: false,
  },
  "4040002": {
    code: "4040002",
    severity: "error",
    httpStatus: 400,
    level: "WARN",
    message: "不支持该文件类型",
    action: "toast",
    retryable: false,
  },
  "4040003": {
    code: "4040003",
    severity: "error",
    httpStatus: 422,
    level: "WARN",
    message: "存储空间已满，已用 {used}/{total}",
    action: "modal",
    retryable: false,
  },
  "4040004": {
    code: "4040004",
    severity: "error",
    httpStatus: 400,
    level: "DEBUG",
    message: "文件名包含非法字符",
    action: "toast",
    retryable: true,
  },
  "4040005": {
    code: "4040005",
    severity: "error",
    httpStatus: 409,
    level: "DEBUG",
    message: "文件 {filename} 已存在",
    action: "modal",
    retryable: true,
  },
  "5040001": {
    code: "5040001",
    severity: "error",
    httpStatus: 502,
    level: "ERROR",
    message: "文件上传失败",
    action: "retry",
    retryable: true,
  },
  "5040002": {
    code: "5040002",
    severity: "error",
    httpStatus: 502,
    level: "DEBUG",
    message: "上传过程中网络中断",
    action: "retry",
    retryable: true,
  },
  "5040003": {
    code: "5040003",
    severity: "error",
    httpStatus: 502,
    level: "ERROR",
    message: "文件服务异常，请重试",
    action: "retry",
    retryable: true,
  },

  // === PROJ (05) ===
  "4050001": {
    code: "4050001",
    severity: "error",
    httpStatus: 422,
    level: "WARN",
    message: "项目数量已达上限（{current}/{max}），当前套餐：{tier}",
    action: "modal",
    retryable: false,
  },
  "4050002": {
    code: "4050002",
    severity: "error",
    httpStatus: 422,
    level: "WARN",
    message: "并行项目数已达上限（{current}/{max}），当前套餐：{tier}",
    action: "modal",
    retryable: false,
  },
  "4050003": {
    code: "4050003",
    severity: "error",
    httpStatus: 422,
    level: "WARN",
    message: "积分不足，当前余额：{balance}",
    action: "modal",
    retryable: false,
  },
  "4050004": {
    code: "4050004",
    severity: "error",
    httpStatus: 409,
    level: "DEBUG",
    message: "项目名称 {name} 已存在",
    action: "toast",
    retryable: true,
  },
  "4050005": {
    code: "4050005",
    severity: "error",
    httpStatus: 400,
    level: "DEBUG",
    message: "项目描述过长，最多 {max_length} 个字符",
    action: "toast",
    retryable: true,
  },

  // === TEAM (06) ===
  "4060001": {
    code: "4060001",
    severity: "warning",
    httpStatus: 422,
    level: "INFO",
    message: "未找到匹配的 Agent",
    action: "toast",
    retryable: false,
  },
  "4060002": {
    code: "4060002",
    severity: "error",
    httpStatus: 409,
    level: "DEBUG",
    message: "Agent 名称已存在",
    action: "toast",
    retryable: true,
  },
  "4060003": {
    code: "4060003",
    severity: "error",
    httpStatus: 422,
    level: "WARN",
    message: "Agent 数量已达上限",
    action: "modal",
    retryable: false,
  },
  "5060001": {
    code: "5060001",
    severity: "error",
    httpStatus: 500,
    level: "ERROR",
    message: "团队组建超时",
    action: "retry",
    retryable: true,
  },

  // === EXEC (07) ===
  "2070001": {
    code: "2070001",
    severity: "status",
    httpStatus: null,
    level: "INFO",
    message: "任务已取消",
    action: "none",
    retryable: false,
  },
  "2070002": {
    code: "2070002",
    severity: "status",
    httpStatus: null,
    level: "INFO",
    message: "任务排队中",
    action: "none",
    retryable: false,
  },
  "4070001": {
    code: "4070001",
    severity: "error",
    httpStatus: 404,
    level: "WARN",
    message: "依赖资源缺失",
    action: "toast",
    retryable: false,
  },
  "4070002": {
    code: "4070002",
    severity: "warning",
    httpStatus: 422,
    level: "INFO",
    message: "任务等待用户补充信息",
    action: "modal",
    retryable: false,
  },
  "4070003": {
    code: "4070003",
    severity: "error",
    httpStatus: 400,
    level: "INFO",
    message: "当前状态（{current_status}）不允许此操作",
    action: "toast",
    retryable: false,
  },
  "4070004": {
    code: "4070004",
    severity: "error",
    httpStatus: 404,
    level: "WARN",
    message: "产物不存在或不可用",
    action: "toast",
    retryable: false,
  },
  "4070005": {
    code: "4070005",
    severity: "error",
    httpStatus: 413,
    level: "INFO",
    message: "产物过大，无法直接下载",
    action: "toast",
    retryable: false,
  },
  "5070001": {
    code: "5070001",
    severity: "error",
    httpStatus: 503,
    level: "ERROR",
    message: "任务执行超时",
    action: "retry",
    retryable: true,
  },
  "5070002": {
    code: "5070002",
    severity: "error",
    httpStatus: 500,
    level: "ERROR",
    message: "任务执行失败",
    action: "retry",
    retryable: true,
  },
  "5070003": {
    code: "5070003",
    severity: "error",
    httpStatus: 502,
    level: "ERROR",
    message: "AI 服务暂时不可用",
    action: "retry",
    retryable: true,
  },
  "5070004": {
    code: "5070004",
    severity: "error",
    httpStatus: 429,
    level: "WARN",
    message: "AI 服务繁忙，请稍后再试",
    action: "retry",
    retryDelay: 60,
    retryable: true,
  },
  "5070005": {
    code: "5070005",
    severity: "error",
    httpStatus: 503,
    level: "ERROR",
    message: "计算资源不足",
    action: "retry",
    retryable: true,
  },
  "5070006": {
    code: "5070006",
    severity: "error",
    httpStatus: 502,
    level: "ERROR",
    message: "工具服务连接异常",
    action: "retry",
    retryable: true,
  },
  "5070007": {
    code: "5070007",
    severity: "error",
    httpStatus: 503,
    level: "FATAL",
    message: "任务队列服务不可用",
    action: "none",
    retryable: false,
  },

  // === DLVR (08) ===
  "2080001": {
    code: "2080001",
    severity: "status",
    httpStatus: 202,
    level: "INFO",
    message: "文件打包中，请稍候",
    action: "retry",
    retryDelay: 10,
    retryable: true,
  },
  "4080001": {
    code: "4080001",
    severity: "error",
    httpStatus: 404,
    level: "WARN",
    message: "交付文件已删除或已过期",
    action: "toast",
    retryable: false,
  },
  "4080002": {
    code: "4080002",
    severity: "error",
    httpStatus: 403,
    level: "INFO",
    message: "下载链接已过期",
    action: "retry",
    retryable: true,
  },

  // === PAY (09) ===
  "4090001": {
    code: "4090001",
    severity: "error",
    httpStatus: 400,
    level: "ERROR",
    message: "支付金额异常",
    action: "modal",
    retryable: false,
  },
  "4090002": {
    code: "4090002",
    severity: "error",
    httpStatus: 409,
    level: "WARN",
    message: "该订单已支付，请勿重复支付",
    action: "modal",
    retryable: false,
  },
  "4090003": {
    code: "4090003",
    severity: "error",
    httpStatus: 500,
    level: "ERROR",
    message: "退款失败",
    action: "toast",
    retryable: true,
  },
  "4090004": {
    code: "4090004",
    severity: "error",
    httpStatus: 400,
    level: "WARN",
    message: "优惠券/积分抵扣异常",
    action: "toast",
    retryable: true,
  },
  "4090005": {
    code: "4090005",
    severity: "error",
    httpStatus: 400,
    level: "INFO",
    message: "该支付方式暂不可用",
    action: "toast",
    retryable: false,
  },
  "4090006": {
    code: "4090006",
    severity: "error",
    httpStatus: 404,
    level: "INFO",
    message: "订单不存在",
    action: "toast",
    retryable: false,
  },
  "5090001": {
    code: "5090001",
    severity: "error",
    httpStatus: 502,
    level: "ERROR",
    message: "支付渠道异常",
    action: "retry",
    retryable: true,
  },
  "5090002": {
    code: "5090002",
    severity: "error",
    httpStatus: 502,
    level: "WARN",
    message: "支付超时",
    action: "retry",
    retryable: true,
  },

  // === SYS (99) ===
  "4990001": {
    code: "4990001",
    severity: "error",
    httpStatus: 429,
    level: "WARN",
    message: "请求过于频繁，请稍后再试",
    action: "retry",
    retryDelay: 60,
    retryable: true,
  },
  "4990002": {
    code: "4990002",
    severity: "error",
    httpStatus: 413,
    level: "INFO",
    message: "请求体过大",
    action: "toast",
    retryable: false,
  },
  "4990003": {
    code: "4990003",
    severity: "error",
    httpStatus: 404,
    level: "INFO",
    message: "资源不存在",
    action: "toast",
    retryable: false,
  },
  "4990004": {
    code: "4990004",
    severity: "error",
    httpStatus: 400,
    level: "DEBUG",
    message: "缺少必填参数：{field}",
    action: "toast",
    retryable: true,
  },
  "4990005": {
    code: "4990005",
    severity: "error",
    httpStatus: 400,
    level: "DEBUG",
    message: "参数格式错误：{detail}",
    action: "toast",
    retryable: true,
  },
  "4990006": {
    code: "4990006",
    severity: "error",
    httpStatus: 400,
    level: "WARN",
    message: "租户上下文无效",
    action: "toast",
    retryable: false,
  },
  "5990001": {
    code: "5990001",
    severity: "error",
    httpStatus: 503,
    level: "WARN",
    message: "服务维护中，请稍后访问",
    action: "modal",
    retryable: true,
  },
  "5990002": {
    code: "5990002",
    severity: "error",
    httpStatus: 500,
    level: "FATAL",
    message: "数据库连接异常",
    action: "none",
    retryable: false,
  },
  "5990003": {
    code: "5990003",
    severity: "error",
    httpStatus: 500,
    level: "FATAL",
    message: "Redis 连接异常",
    action: "none",
    retryable: false,
  },
  "5990004": {
    code: "5990004",
    severity: "error",
    httpStatus: 502,
    level: "WARN",
    message: "短信服务故障",
    action: "none",
    retryable: true,
  },
};

// ==================== 工具函数 ====================

/**
 * 格式化错误消息，替换模板中的占位符
 * @example formatErrorMessage("单文件不能超过{limit}", { limit: "10MB" }) => "单文件不能超过10MB"
 */
export function formatErrorMessage(
  template: string,
  params?: Record<string, string | number>,
): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, key) => {
    return params[key] !== undefined ? String(params[key]) : match;
  });
}

/**
 * 根据错误码获取错误定义
 */
export function getErrorDefinition(
  code: string,
): ErrorCodeDefinition | undefined {
  return ERROR_CODES[code];
}

/**
 * 获取所有错误码定义（用于调试或错误码列表页）
 */
export function getAllErrorDefinitions(): ErrorCodeDefinition[] {
  return Object.values(ERROR_CODES);
}

/**
 * 从 AxiosError 中提取错误码和参数
 *
 * 支持多种后端返回格式：
 *   { error_code: "4010001", params: { limit: "10MB" } }
 *   { code: "4010001", params: { ... } }
 *   { errorCode: "4010001", params: { ... } }
 */
export function extractErrorCodeFromAxios(error: AxiosError | unknown): {
  code: string | null;
  params?: Record<string, string | number>;
  rawMessage?: string;
} {
  if (!error || typeof error !== "object") {
    return { code: null };
  }

  const axiosError = error as {
    response?: {
      status: number;
      data?: Record<string, unknown>;
    };
  };

  const data = axiosError.response?.data;
  if (!data || typeof data !== "object") {
    return { code: null };
  }

  const rawCode = data.error_code ?? data.code ?? data.errorCode ?? null;
  const code = rawCode !== null ? String(rawCode) : null;

  const params = data.params as Record<string, string | number> | undefined;
  const rawMessage =
    (data.detail as string) ||
    (data.message as string) ||
    (data.error as string) ||
    undefined;

  return { code, params, rawMessage };
}

// 防抖控制：同一错误在短时间内只显示一次
let lastErrorCode = "";
let lastErrorMessage = "";
let lastErrorTime = 0;
const ERROR_DEBOUNCE_MS = 2000;

function shouldDebounce(code: string, messageText: string): boolean {
  const now = Date.now();
  if ((code && code === lastErrorCode) || messageText === lastErrorMessage) {
    if (now - lastErrorTime < ERROR_DEBOUNCE_MS) {
      return true;
    }
  }
  lastErrorCode = code;
  lastErrorMessage = messageText;
  lastErrorTime = now;
  return false;
}

// ==================== 核心处理函数 ====================

/**
 * 根据错误定义执行对应的 UI 操作
 * @param def 错误定义
 * @param messageText 格式化后的错误消息
 * @param options 可选配置
 * @returns ErrorHandleResult
 */
function executeErrorAction(
  def: ErrorCodeDefinition,
  messageText: string,
  options?: ErrorHandlerOptions,
): ErrorHandleResult {
  const { skipRedirect, onRetry } = options || {};

  // 防抖检查（none 类型不需要防抖）
  if (def.action !== "none" && shouldDebounce(def.code, messageText)) {
    return {
      handled: true,
      action: def.action,
      message: messageText,
      code: def.code,
    };
  }

  const msg = getMessage();
  const modal = getModal();

  switch (def.action) {
    case "toast": {
      if (def.severity === "warning") {
        msg.warning(messageText);
      } else if (def.severity === "status") {
        msg.info(messageText);
      } else {
        msg.error(messageText);
      }
      return {
        handled: true,
        action: "toast",
        message: messageText,
        code: def.code,
      };
    }

    case "modal": {
      const modalType =
        def.severity === "warning"
          ? "warning"
          : def.severity === "status"
            ? "info"
            : "error";
      modal[modalType]({
        title: "提示",
        content: messageText,
        okText: "知道了",
      });
      return {
        handled: true,
        action: "modal",
        message: messageText,
        code: def.code,
      };
    }

    case "redirect": {
      if (!skipRedirect && def.redirectUrl) {
        // 使用 replace 避免回退到错误页面
        window.location.replace(def.redirectUrl);
      }
      return {
        handled: true,
        action: "redirect",
        message: messageText,
        code: def.code,
        redirectUrl: def.redirectUrl,
      };
    }

    case "retry": {
      const delayText = def.retryDelay ? `${def.retryDelay}秒后` : "";
      const retryMessage = def.retryDelay
        ? `${messageText}，请${delayText}重试`
        : `${messageText}，请重试`;
      message.error(retryMessage);

      if (onRetry) {
        if (def.retryDelay) {
          setTimeout(() => onRetry(), def.retryDelay * 1000);
        } else {
          onRetry();
        }
      }
      return {
        handled: true,
        action: "retry",
        message: retryMessage,
        code: def.code,
      };
    }

    case "none":
    default: {
      // 不显示任何 UI，静默处理
      return {
        handled: true,
        action: "none",
        message: messageText,
        code: def.code,
      };
    }
  }
}

/**
 * 根据错误码自动处理 API 错误
 *
 * @param error AxiosError 或其他错误对象
 * @param options 可选配置
 * @returns ErrorHandleResult - handled 为 true 表示已按业务错误码处理
 *
 * @example
 *   // 在 axios catch 中使用
 *   apiClient.get('/projects').catch(error => {
 *     const result = handleApiErrorByCode(error);
 *     if (!result.handled) {
 *       // 未被业务错误码处理，可执行兜底逻辑
 *     }
 *   });
 */
export function handleApiErrorByCode(
  error: AxiosError | unknown,
  options?: ErrorHandlerOptions,
): ErrorHandleResult {
  const { code, params, rawMessage } = extractErrorCodeFromAxios(error);

  if (!code) {
    return { handled: false };
  }

  const def = getErrorDefinition(code);
  if (!def) {
    // 错误码未定义，尝试用原始消息提示
    if (rawMessage) {
      message.error(rawMessage);
      return { handled: true, message: rawMessage, code };
    }
    return { handled: false, code };
  }

  // 合并参数：options.params 优先级高于后端返回的 params
  const mergedParams = { ...params, ...options?.params };
  const messageText = formatErrorMessage(def.message, mergedParams);

  return executeErrorAction(def, messageText, options);
}

/**
 * 判断错误是否可重试
 */
export function isRetryableError(error: AxiosError | unknown): boolean {
  const { code } = extractErrorCodeFromAxios(error);
  if (!code) return false;
  const def = getErrorDefinition(code);
  return def?.retryable ?? false;
}

/**
 * 获取错误码对应的建议延迟重试时间（秒）
 */
export function getRetryDelay(error: AxiosError | unknown): number | undefined {
  const { code } = extractErrorCodeFromAxios(error);
  if (!code) return undefined;
  const def = getErrorDefinition(code);
  return def?.retryDelay;
}

/**
 * 获取错误码对应的消息文本（不触发 UI）
 */
export function getErrorMessage(
  error: AxiosError | unknown,
  customParams?: Record<string, string | number>,
): string | null {
  const { code, params } = extractErrorCodeFromAxios(error);
  if (!code) return null;
  const def = getErrorDefinition(code);
  if (!def) return null;
  const mergedParams = { ...params, ...customParams };
  return formatErrorMessage(def.message, mergedParams);
}
