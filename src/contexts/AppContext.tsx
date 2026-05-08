import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  type ReactNode,
} from "react";
import { App as AntdApp } from "antd";
import type { ProjectListItem } from "@/api";
import type { ApiError } from "@/api/types";
import {
  handleApiErrorByCode,
  setMessageInstance,
  setModalInstance,
} from "@/api/errorHandler";
import { Modal } from "antd";

// 全局事件：触发登录弹窗
export const AUTH_REQUIRED_EVENT = "auth:required";

// eslint-disable-next-line react-refresh/only-export-components
export function emitAuthRequired() {
  window.dispatchEvent(new CustomEvent(AUTH_REQUIRED_EVENT));
}

interface AppContextValue {
  headerHidden: boolean;
  setHeaderHidden: (hidden: boolean) => void;

  // 项目全局数据
  project: ProjectListItem | null;
  setProject: (project: ProjectListItem) => void;

  // 登录弹窗状态
  showLoginModal: boolean;
  setShowLoginModal: (show: boolean) => void;

  // 新增：项目创建错误状态
  projectError: string | null;
  setProjectError: (error: string | null) => void;

  // HTTP错误处理
  handleApiError: (error: unknown, customMessage?: string) => void;
  showError: (msg: string) => void;
  showSuccess: (msg: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

// 错误防抖：同一错误在短时间内只显示一次
let lastErrorMessage = "";
let lastErrorTime = 0;
const ERROR_DEBOUNCE_MS = 2000;

export function AppProvider({ children }: { children: ReactNode }) {
  const { message } = AntdApp.useApp();
  // 将 App context 的 message/Modal 实例注入 errorHandler，确保 toast/modal 能正常显示
  setMessageInstance(message);
  setModalInstance(Modal);
  const [headerHidden, setHeaderHiddenState] = useState(false);
  const [project, setProjectState] = useState<ProjectListItem | null>(null);
  const [showLoginModal, setShowLoginModalState] = useState(false);
  const [projectError, setProjectErrorState] = useState<string | null>(null);

  const setHeaderHidden = useCallback((hidden: boolean) => {
    setHeaderHiddenState(hidden);
  }, []);
  const setProject = useCallback((project: ProjectListItem | null) => {
    setProjectState(project);
  }, []);
  const setShowLoginModal = useCallback((show: boolean) => {
    setShowLoginModalState(show);
  }, []);
  const setProjectError = useCallback((error: string | null) => {
    setProjectErrorState(error);
  }, []);

  // 显示错误消息（带防抖）
  const showError = useCallback(
    (msg: string) => {
      const now = Date.now();
      if (msg === lastErrorMessage && now - lastErrorTime < ERROR_DEBOUNCE_MS) {
        return; // 防抖：相同错误2秒内不重复显示
      }
      lastErrorMessage = msg;
      lastErrorTime = now;
      message.error(msg);
    },
    [message],
  );

  // 显示成功消息
  const showSuccess = useCallback(
    (msg: string) => {
      message.success(msg);
    },
    [message],
  );

  // 统一处理API错误（优先按业务错误码处理）
  const handleApiError = useCallback(
    (error: unknown, customMessage?: string) => {
      if (!error || typeof error !== "object") {
        showError(customMessage || "请求失败，请重试");
        return;
      }

      // 1. 先尝试按业务错误码处理
      const codeResult = handleApiErrorByCode(error);
      if (codeResult.handled) {
        return;
      }

      // 2. 未匹配到业务错误码，按 HTTP 状态码兜底处理
      const axiosError = error as {
        response?: {
          status: number;
          data?: ApiError;
        };
        request?: unknown;
        message?: string;
      };

      if (axiosError.response) {
        const status = axiosError.response.status;
        const errorData = axiosError.response.data;
        const serverMessage = errorData?.detail || errorData?.message || "";

        switch (status) {
          case 400:
            showError(
              serverMessage || customMessage || "请求参数错误，请检查输入",
            );
            break;
          case 401:
            // 401由axios拦截器统一处理，这里不重复提示
            break;
          case 403:
            showError(serverMessage || customMessage || "没有权限执行此操作");
            break;
          case 404:
            showError(serverMessage || customMessage || "请求的资源不存在");
            break;
          case 500:
          case 502:
          case 503:
          case 504:
            showError(
              serverMessage || customMessage || "服务器内部错误，请稍后重试",
            );
            break;
          default:
            showError(serverMessage || customMessage || `请求失败 `);
        }
      } else if (axiosError.request) {
        showError(customMessage || "网络连接失败，请检查网络后重试");
      } else {
        showError(customMessage || "请求发送失败，请重试");
      }
    },
    [showError, message],
  );

  // 监听 401 事件，显示登录弹窗
  useEffect(() => {
    const handleAuthRequired = () => {
      setShowLoginModalState(true);
    };
    window.addEventListener(AUTH_REQUIRED_EVENT, handleAuthRequired);
    return () => {
      window.removeEventListener(AUTH_REQUIRED_EVENT, handleAuthRequired);
    };
  }, []);

  const value: AppContextValue = {
    headerHidden,
    setHeaderHidden,
    project,
    setProject,
    showLoginModal,
    setShowLoginModal,
    projectError,
    setProjectError,
    handleApiError,
    showError,
    showSuccess,
  };
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAppContext() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useAppContext must be used within AppProvider");
  }
  return context;
}
