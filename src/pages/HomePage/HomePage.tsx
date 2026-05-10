import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { Plus, Send, Brain, Loader2, MessageSquarePlus } from "lucide-react";
import {
  MagicCard,
  InteractiveHoverButton,
  RainbowButton,
  RequirementsLayout,
  HeaderSearch,
  PricingModal,
  HeaderDock,
  TwoLevelSidebar,
} from "../../components";
import { BorderBeam } from "@/components/ui/border-beam";
import {
  Button,
  Image,
  Card,
  Typography,
  Popover,
  message as antMessage,
  notification,
  Badge,
} from "antd";
import type { UploadFile, UploadProps } from "antd";
import { useAppContext } from "../../contexts/AppContext";
import type { Message, Requirement } from "../../components";
import type { EstimatedRole } from "@/components/RequirementsLayout/RequirementsLayout";
import type { Requirement as ApiRequirement } from "@/api/types";
import type { Deliverable, AnalysisPhase } from "@/api/conversation";
import type { UserProfile } from "@/api";
import { conversationApi, projectApi } from "@/api";
import useLaunchSequence from "@/hooks/useLaunchSequence";
import {
  FilePdfOutlined,
  FileTextOutlined,
  BellOutlined,
} from "@ant-design/icons";
import fiveIcon from "../../assets/five-icon.png";
import GuidanceModal from "@/components/GuidanceModal/GuidanceModal";
import { useUserProfile } from "@/hooks/useUserProfile";
import FileUpload from "@/components/FileUpload/FileUpload";

import "./HomePage.css";
const { Text, Link } = Typography;
const CDN_BASE =
  import.meta.env.VITE_CDN_BASE_URL || "https://d26rgfbarpilag.cloudfront.net";

const REQ_TYPE_MAP: Record<string, "需求" | "交付标准" | "约束" | "偏好"> = {
  requirement: "需求",
  delivery_standard: "交付标准",
  constraint: "约束",
  preference: "偏好",
};
const mapReqType = (t: string) => REQ_TYPE_MAP[t] || "需求";

// 四个按钮对应的对话配置（硬编码）
const CONVERSATION_CONFIG = {
  upload_doc: {
    id: 1,
    label: "上传文档",
    firstMessage:
      "你好，我们公司要组建一次团建，详细资料已上传。请你定制蛋糕名牌，联系旅行社，出具完整规划方案以及真实报价。",
  },
  memory: {
    id: 2,
    label: "读取记忆",
    firstMessage:
      "你好，请参照去年的团建方案帮我出具今年的团建方案。时间改为10月底，地点改为阳澄湖，去吃螃蟹。经费扩增至2.5w。其余需求保持不变。",
  },
  community: {
    id: 3,
    label: "社区论坛",
    firstMessage:
      "你好，请你从社区中查找有关团建方案的信息。我们公司要组建一次团建，去崇明岛。",
  },
  no_data: {
    id: 4,
    label: "无数据来源",
    firstMessage:
      "你好，我是我们公司的行政部门，临近年底，我们需要组建一场年会作为团建。大概有50人参与团建，预算在1.5-w2w左右。基本节目包括前往崇明岛露营烧烤+k歌+户外台球。上海市区出发。晚宴需要定制名牌，定制公司蛋糕。需要你定制蛋糕名牌，联系旅行社，出具完整规划方案以及真实报价。",
  },
} as const;

type ConversationType = keyof typeof CONVERSATION_CONFIG;

// 上传文档模式的假文件列表
const MOCK_FILES: UploadFile[] = [
  {
    uid: "mock-1",
    name: "公司组织架构.pdf",
    status: "done",
    size: 2.5 * 1024 * 1024, // 2.5MB
  },
  {
    uid: "mock-2",
    name: "2024年团建活动预算书.pdf",
    status: "done",
    size: 1.8 * 1024 * 1024, // 1.8MB
  },
  {
    uid: "mock-3",
    name: "员工名单.csv",
    status: "done",
    size: 0.5 * 1024 * 1024, // 0.5MB
  },
  {
    uid: "mock-4",
    name: "往期团建方案汇总.zip",
    status: "done",
    size: 15 * 1024 * 1024, // 15MB
  },
];

// 记忆项类型
interface MemoryItem {
  id: string;
  title: string;
  date: string;
}

// 获取去年同一天的日期字符串
const getLastYearSameDay = (): string => {
  const today = new Date();
  const lastYear = new Date(today);
  lastYear.setFullYear(today.getFullYear() - 1);
  return lastYear.toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
};

// 读取记忆模式的假记忆列表
const MOCK_MEMORIES: MemoryItem[] = [
  {
    id: "memory-1",
    title: "Memory",
    date: getLastYearSameDay(),
  },
];

export interface HomePageProps {
  className?: string;
}

/**
 * HomePage - 首页（欢迎 + 需求整理）
 */
export function HomePage({ className }: HomePageProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const projectIdFromUrl = searchParams.get("projectId");
  const is_new_user = location.state?.is_new_user || false;
  const userInfoParmas = useUserProfile();
  const { setHeaderHidden } = useAppContext();
  const { handleApiError } = useAppContext();
  const [_messageApi, contextHolderMessage] = antMessage.useMessage();
  const [showRequirements, setShowRequirements] = useState(false);
  const [requirementsVisible, setRequirementsVisible] = useState(false);
  const [isWelcomeFading, setIsWelcomeFading] = useState(false);

  const [api, contextHolder] = notification.useNotification();
  const [inputValue, setInputValue] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [requirements, setRequirements] = useState<Requirement[]>([]);
  const [deliverables, setDeliverables] = useState<Deliverable[]>([]);
  // P-E: in-stream team estimator state
  const [estimatedRoles, setEstimatedRoles] = useState<EstimatedRole[]>([]);
  const [isTeamEstimating, setIsTeamEstimating] = useState(false);
  const [teamEstimateError, setTeamEstimateError] = useState<string>("");
  // Project ID resolved from URL or after createConversation (for launch sequence)
  const [projectId, setProjectId] = useState<number | null>(
    projectIdFromUrl ? Number(projectIdFromUrl) : null,
  );
  const [showModal, setShowModal] = useState(false);
  const [_loading, setLoading] = useState(false);
  // 当前对话 ID（实时对话模式）
  const [conversationId, setConversationId] = useState<number | null>(null);
  // 发送消息中状态
  const [isSending, setIsSending] = useState(false);
  // 正在流式传输的需求索引
  const [streamingRequirementIndex, setStreamingRequirementIndex] = useState<
    number | null
  >(null);
  // 当前分析阶段（loading 指示器）
  const [analysisPhase, setAnalysisPhase] = useState<AnalysisPhase | null>(
    null,
  );
  // 存储正在流式传输的需求的原始 JSON 内容
  // const streamingRequirementJsonRef = useRef<Map<number, string>>(new Map());
  const mainContentRef = useRef<HTMLElement>(null);
  const inputContainerRef = useRef<HTMLDivElement>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState("");
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  // 判断是否有文件正在上传
  const isUploading = fileList.some((file) => file.status === "uploading");
  // 当前选中的对话类型（点击按钮后设置）
  const [_selectedConversationType, setSelectedConversationType] =
    useState<ConversationType | null>(null);
  void _selectedConversationType; // Reserved for future use
  // 控制输入框内容淡入淡出动画
  const [isContentFading, setIsContentFading] = useState(false);
  // 是否显示 Agent Group（用于动画控制）
  const [showAgentGroup, setShowAgentGroup] = useState(false);
  // Agent Group 淡出动画状态
  const [isGroupFading, setIsGroupFading] = useState(false);
  // 记忆列表状态（读取记忆模式时显示）
  const [memoryList, setMemoryList] = useState<MemoryItem[]>([]);

  const [showBackToBottom, setShowBackToBottom] = useState(false);
  const [lastScrollTop, setLastScrollTop] = useState(0);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const [isAutoScrolling, setIsAutoScrolling] = useState(false);
  const autoScrollTimerRef = useRef<NodeJS.Timeout | null>(null);
  // 用户昵称
  // const [userNickname, setUserNickname] = useState<string | null>(null);
  // 用户信息状态
  const [userInfo, setUserInfo] = useState<UserProfile | null>(null);
  // 设计预览相关状态
  const [designSessionId, setDesignSessionId] = useState<string | null>(null);
  const [designEpgzUrl, setDesignEpgzUrl] = useState<string | null>(null);
  const [showDesignPreview, setShowDesignPreview] = useState(false);
  const [designPhase, setDesignPhase] =
    useState<import("@/api/design").DesignPhase>("idle");
  const isDesignGenerating = designPhase === "generating";
  const [designAction, setDesignAction] = useState<"create" | "modify">(
    "create",
  );
  const [uploadFileButton] = useState(false);
  // 用于强制 DesignStreamViewer 重新挂载的 key
  const [designViewerKey, setDesignViewerKey] = useState(0);
  // 追踪 design_session_ready 是否已收到，防止 onDesignDone 闭包中重复设置
  const designSessionReadyRef = useRef(false);
  // 用户在原型上选中的元素（toggle 选中/取消）
  const [selectedElements, setSelectedElements] = useState<
    Map<string, import("@/api/design").DesignElement>
  >(new Map());
  const selectedElementIds = useMemo(
    () => new Set(selectedElements.keys()),
    [selectedElements],
  );
  const [showGuidance, setShowGuidance] = useState(is_new_user);
  const [isShowFileUpload, setIsShowFileUpload] = useState<boolean>(false);

  // P-E: launch sequence hook (signature finalized in Task 11)
  const launchSequence = useLaunchSequence({ navigate });

  // 设计生成控制回调
  const handleDesignBackground = useCallback(async () => {
    if (!designSessionId) return;
    try {
      const { setDesignBackground } = await import("@/api/design");
      await setDesignBackground(designSessionId);
      setDesignPhase("background");
    } catch (err) {
      console.error("[design] Failed to set background:", err);
    }
  }, [designSessionId]);

  const handleDesignStop = useCallback(async () => {
    if (!designSessionId) return;
    try {
      const { stopDesignGeneration } = await import("@/api/design");
      await stopDesignGeneration(designSessionId);
      setDesignPhase("stopped");
    } catch (err) {
      console.error("[design] Failed to stop:", err);
    }
  }, [designSessionId]);

  // 处理关闭引导弹窗
  const handleCloseGuidance = () => {
    setShowGuidance(false);
  };

  // 处理开始使用
  const handleStartUsing = () => {
    setShowGuidance(false);
  };

  //文件管理器
  // 关闭文件管理器
  const handleCloseFileManager = () => {
    setIsShowFileUpload(false);
  };

  //打开文件管理器
  const handleOpenFileManager = () => {
    setIsShowFileUpload(true);
  };

  // 监听消息容器的滚动事件
  useEffect(() => {
    const checkForMessagesContainer = () => {
      // 直接通过类名查找元素
      const messagesContainer = document.querySelector(
        ".requirements-layout__messages",
      );
      if (messagesContainer) {
        // console.log("Found messages container via querySelector");

        const handleScroll = () => {
          // 如果是自动滚动，忽略这次事件
          if (isAutoScrolling) {
            // console.log("忽略自动滚动事件");
            return;
          }

          const scrollTop = messagesContainer.scrollTop;
          const scrollHeight = messagesContainer.scrollHeight;
          const clientHeight = messagesContainer.clientHeight;
          const isAtBottom =
            Math.abs(scrollHeight - scrollTop - clientHeight) < 100;

          // 只有当用户手动向上滚动并且不在底部时才显示按钮
          if (scrollTop > lastScrollTop + 5 && !isAtBottom) {
            // console.log("用户向上滚动，显示按钮");
            setShowBackToBottom(true);
          } else if (isAtBottom) {
            // console.log("到达底部，隐藏按钮");
            setShowBackToBottom(false);
          }

          setLastScrollTop(scrollTop);
        };

        messagesContainer.addEventListener("scroll", handleScroll);

        // 初始检查
        setTimeout(handleScroll, 100);

        return () => {
          console.log("Removing scroll listener");
          messagesContainer.removeEventListener("scroll", handleScroll);
        };
      }
    };

    // 延迟检查，确保 DOM 已加载
    const timer = setTimeout(checkForMessagesContainer, 300);

    return () => {
      clearTimeout(timer);
      if (autoScrollTimerRef.current) {
        clearTimeout(autoScrollTimerRef.current);
      }
    };
  }, [lastScrollTop, showRequirements, isAutoScrolling]); // 添加 isAutoScrolling 依赖

  // 滚动到底部的函数
  const scrollToBottom = useCallback(() => {
    if (messagesContainerRef.current) {
      setIsAutoScrolling(true);
      messagesContainerRef.current.scrollTo({
        top: messagesContainerRef.current.scrollHeight,
        behavior: "smooth",
      });
      setShowBackToBottom(false);

      // 设置一个标记，表示正在进行自动滚动
      // 500ms后重置标记（滚动动画通常需要300-400ms）
      if (autoScrollTimerRef.current) {
        clearTimeout(autoScrollTimerRef.current);
      }
      autoScrollTimerRef.current = setTimeout(() => {
        setIsAutoScrolling(false);
      }, 500);
    }
  }, []);

  const getContent = () => {
    return (
      <div>
        <div className="agent-content">
          <img
            style={{ height: "50px", width: "50px" }}
            src={`${CDN_BASE}/avatars/Frame_1.png`}
            // className="avatar__image"
          />{" "}
          <span
            style={{
              height: "45px",
              width: "90px",
              lineHeight: "45px",
              backgroundColor: "var(--color-brand-primary-lightest)",
              textAlign: "center",
              borderRadius: "10px",
              color: "var(--color-brand-primary-dark)",
            }}
          >
            @作者id
          </span>
        </div>
        <p className="agent-content-one">该智能体团队能完成哪些任务？</p>
        <p className="title-home">
          团建策划智能体团队是一支由多个专业 AI Agent
          组成的协作团队，能够从用户的一句话需求出发，自动完成团建活动的整体策划与执行支持。它可以通过对话澄清活动目标与约束条件，拆解任务并分配给不同职能的智能体，协同完成主题创意、活动流程设计、文案输出、物料设计、供应商匹配、报价核算与下单生产等工作；在关键节点主动与用户确认方案与费用，并最终交付完整的团建策划方案以及线下寄送的活动物料，实现从“想法”到“落地执行”的一站式团建策划体验。
        </p>
        <div>
          <p className="home-review">预览:</p>
          <div style={{ textAlign: "center" }}>
            <Image
              preview={true}
              width={344}
              height={221}
              src="https://zos.alipayobjects.com/rmsportal/jkjgkEfvpUPVyRjUImniVslZfWPnJuuZ.png"
            />
            <p className="Image-review">更多内容 →</p>
            {/* <PDFViewer /> */}
          </div>
        </div>
      </div>
    );
  };

  // 定义文件类型与图标映射
  const fileIconMap: Record<string, React.ReactNode> = {
    pdf: (
      <FilePdfOutlined
        style={{ color: "#d9363e", height: "40px", fontSize: "40px" }}
      />
    ),
    csv: (
      <FileTextOutlined
        style={{ color: "#00b42a", height: "40px", fontSize: "40px" }}
      />
    ),
    zip: (
      <FileTextOutlined
        style={{ color: "#86909c", height: "40px", fontSize: "40px" }}
      />
    ),
    // 可扩展其他文件类型
  };
  // 监听路由传参，同步到组件状态
  // 注意：只在有路由传参数据时更新状态，避免覆盖用户在首页直接发送消息后的状态
  useEffect(() => {
    const routeMessages = location.state?.messages || [];

    const routeRequirements = location.state?.requirements || [];
    const status = location.state?.status || [];
    if (status === "Request failed with status code 403") {
      openNotification();
    }
    if (routeMessages.length > 0) {
      setShowRequirements(true);
      setMessages(routeMessages);
    }
    if (routeRequirements.length > 0) {
      setRequirements(routeRequirements);
    }
  }, [location.state, setMessages, setRequirements]); // 依赖路由传参，确保参数变化时重新执行

  // 从 URL ?projectId= 加载已有对话（历史页面返回）
  useEffect(() => {
    if (!projectIdFromUrl) return;
    let cancelled = false;
    (async () => {
      try {
        const proj = await projectApi.getProject(Number(projectIdFromUrl));
        if (cancelled || !proj.mainConversation) return;
        setProjectId(proj.id);
        const conv = await conversationApi.getConversation(
          proj.mainConversation,
        );
        if (cancelled) return;

        // 恢复对话消息
        const restoredMessages: Message[] = (conv.messages || []).map(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (m: any) => ({
            id: String(m.id),
            type: m.role === "user" ? "user" : "assistant",
            content: m.content || "",
          }),
        );
        // 恢复需求
        const restoredReqs: Requirement[] = (conv.requirements || []).map(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (r: any) => ({
            id: String(r.id),
            content: r.content,
            type: r.type || "需求",
            deliveryStandards: r.deliveryStandards || [],
          }),
        );

        setMessages(restoredMessages);
        setConversationId(conv.id);
        if (restoredReqs.length > 0) {
          setRequirements(restoredReqs);
        }
        if (restoredMessages.length > 0) {
          setShowRequirements(true);
        }
      } catch (err) {
        console.error("Failed to load project conversation:", err);
        handleApiError(err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectIdFromUrl]);
  // 当显示需求时，先隐藏header，等渐隐完成后再显示需求内容
  useEffect(() => {
    if (showRequirements) {
      // 先隐藏header
      setHeaderHidden(true);
      // 等header渐隐完成后（300ms），再显示需求内容
      const timer = setTimeout(() => {
        setRequirementsVisible(true);
      }, 300);
      return () => clearTimeout(timer);
    } else {
      setRequirementsVisible(false);
      setHeaderHidden(false);
    }
  }, [showRequirements, setHeaderHidden]);

  const openNotification = () => {
    // messageApi.warning(
    //   "项目数到达上限，请管理项目。为避免影响您的正常使用，建议您及时充值或升级套餐",
    // );
    // return;
    api.open({
      message: (
        <div style={{ color: "var( --color-text-heading)" }}>
          项目数到达上限
        </div>
      ),
      description: (
        <div>
          <div style={{ color: "var( --color-text-heading)" }}>
            您的积分余额不足10，为避免影响您的正常使用，建议您及时充值或升级套餐。
          </div>
          <Button
            className="notification-button"
            onClick={() => setShowModal(true)}
          >
            前往充值
          </Button>
        </div>
      ),
      icon: (
        <div style={{ marginTop: "30px" }}>
          <Badge dot={true}>
            <BellOutlined
              style={{ fontSize: "22px", color: "var( --color-text-heading)" }}
            />
          </Badge>
        </div>
      ),
      onClick: () => {
        // 点击消息  跳转对应界面。
        console.log("Notification Clicked!");
      },
      style: {
        backgroundColor: "var(--color-brand-secondary-lightest)",
      },
    });
  };
  const handleChange: UploadProps["onChange"] = ({ fileList: newFileList }) =>
    setFileList(newFileList);

  // 组件卸载时恢复header
  useEffect(() => {
    return () => setHeaderHidden(false);
  }, [setHeaderHidden]);

  // 加载用户信息
  useEffect(() => {
    setUserInfo(userInfoParmas);
  }, [userInfoParmas]);

  // 监听输入框容器高度变化，动态更新 CSS 变量
  useEffect(() => {
    const inputContainer = inputContainerRef.current;
    const mainContent = mainContentRef.current;
    if (!inputContainer || !mainContent) return;

    const updateHeight = () => {
      const height = inputContainer.offsetHeight + 24; // 加上底部间距
      mainContent.style.setProperty("--input-container-height", `${height}px`);
    };

    // 初始化
    updateHeight();

    // 监听高度变化
    const resizeObserver = new ResizeObserver(updateHeight);
    resizeObserver.observe(inputContainer);

    return () => resizeObserver.disconnect();
  }, []);

  // 按钮点击处理：填充输入框并记录对话类型（带动画）
  const handleButtonClick = useCallback(
    (type: ConversationType) => {
      const config = CONVERSATION_CONFIG[type];
      const willShowGroup = type === "community";
      const currentShowGroup = showAgentGroup;
      // 根据模式决定是否显示假文件
      const newFileList = type === "upload_doc" ? MOCK_FILES : [];
      // 根据模式决定是否显示记忆列表
      const newMemoryList = type === "memory" ? MOCK_MEMORIES : [];

      // 如果 group 显示状态会变化，执行动画
      if (willShowGroup !== currentShowGroup) {
        // 1. 先淡出内容和 group（如果有）
        setIsContentFading(true);
        if (currentShowGroup) {
          setIsGroupFading(true);
        }

        // 2. 等淡出完成后，更新状态（触发宽度变化）
        setTimeout(() => {
          setInputValue(config.firstMessage);
          setSelectedConversationType(type);
          setShowAgentGroup(willShowGroup);
          setIsGroupFading(false);
          // 更新文件列表：上传文档模式显示假文件，其他模式清除
          setFileList(newFileList);
          // 更新记忆列表：读取记忆模式显示记忆卡片，其他模式清除
          setMemoryList(newMemoryList);

          // 3. 等宽度变化完成后，淡入内容
          setTimeout(() => {
            setIsContentFading(false);
          }, 400); // 等待宽度变化动画
        }, 200); // 等待淡出动画
      } else {
        // group 状态不变，直接更新
        setInputValue(config.firstMessage);
        setSelectedConversationType(type);
        // 更新文件列表：上传文档模式显示假文件，其他模式清除
        setFileList(newFileList);
        // 更新记忆列表：读取记忆模式显示记忆卡片，其他模式清除
        setMemoryList(newMemoryList);
      }
    },
    [showAgentGroup],
  );

  // 流式响应内容引用（用于实时更新）
  const streamingContentRef = useRef<string>("");

  // 实时清理流式内容，过滤掉 JSON 和内部标记
  const cleanStreamingContent = (content: string): string => {
    let cleaned = content;
    // 移除内部标记标题
    cleaned = cleaned.replace(/#{1,3}\s*第[一二]部分[：:]\s*对话内容\s*/g, "");
    cleaned = cleaned.replace(
      /#{1,3}\s*第[一二]部分[：:]\s*需求\s*JSON[\s\S]*/gi,
      "",
    );
    cleaned = cleaned.replace(/#{1,3}\s*对话内容\s*\n?/g, "");
    cleaned = cleaned.replace(/#{1,3}\s*需求\s*JSON[\s\S]*/gi, "");
    // 移除 JSON 代码块（包括不完整的）
    cleaned = cleaned.replace(/```json[\s\S]*?```/g, "");
    cleaned = cleaned.replace(/```json[\s\S]*/g, ""); // 不完整的 JSON 块
    cleaned = cleaned.replace(/```\s*\{[\s\S]*?```/g, "");
    cleaned = cleaned.replace(/```\s*\{[\s\S]*/g, ""); // 不完整的代码块
    return cleaned.trim();
  };

  // 点击原型元素 toggle 选中/取消
  const handleElementClick = useCallback(
    (element: import("@/api/design").DesignElement) => {
      setSelectedElements((prev) => {
        const next = new Map(prev);
        if (next.has(element.id)) {
          next.delete(element.id);
        } else {
          next.set(element.id, element);
        }
        return next;
      });
    },
    [],
  );

  const handleSendMessage = useCallback(async () => {
    if (!inputValue.trim() || isSending) return;

    // If design is generating or in background, signal stop via API.
    // The running task will check for pending modifications and resume
    // in-place — no need to set designPhase to 'stopped' here.
    if (
      designSessionId &&
      (designPhase === "generating" || designPhase === "background")
    ) {
      try {
        const { stopDesignGeneration } = await import("@/api/design");
        await stopDesignGeneration(designSessionId);
      } catch (e) {
        console.warn("[design] stop signal failed, backend will handle:", e);
      }
    }

    const messageContent = inputValue.trim();

    setIsSending(true);
    setAnalysisPhase("preparing");
    streamingContentRef.current = "";

    if (messages.length === 0) {
      setIsWelcomeFading(true);
      setTimeout(() => {
        setShowRequirements(true);
      }, 300);
    }

    const tempUserMessage: Message = {
      id: `temp-user-${Date.now()}`,
      type: "user",
      content: messageContent,
    };

    const tempAssistantMessage: Message = {
      id: `temp-assistant-${Date.now()}`,
      type: "assistant",
      content: "",
    };

    // Collect file IDs from successfully uploaded files before clearing
    const uploadedFileIds: number[] = fileList
      .filter((file) => file.status === "done" && file.response?.fileId)
      .map((file) => file.response.fileId as number);

    // Capture selected elements before clearing
    const currentSelectedElements = Array.from(selectedElements.values()).map(
      (el) => ({
        id: el.id,
        type: el.type,
        pageId: el.pageId,
        text: el.text || el.name || "",
        x: el.x,
        y: el.y,
        w: el.w || 0,
        h: el.h || 0,
        fill: el.fill || "",
      }),
    );

    setMessages((prev) => [...prev, tempUserMessage, tempAssistantMessage]);
    setInputValue("");
    setFileList([]);
    setSelectedElements(new Map());
    setMemoryList([]);
    setSelectedConversationType(null);

    setLoading(true);

    // 增量模式：不再清空需求数组，保留已有需求
    let chatDoneReceived = false;

    try {
      let currentConversationId = conversationId;

      if (!currentConversationId) {
        const newConversation = await conversationApi.createConversation({
          title: messageContent.slice(0, 50),
        });
        currentConversationId = newConversation.id;
        setConversationId(currentConversationId);
        // Backend auto-creates a Project for the new conversation
        if (newConversation.project != null) {
          setProjectId(newConversation.project);
        }
      }

      // 使用Map来管理需求，预填充已有需求以支持增量更新
      const requirementMap = new Map<number | string, Requirement>();
      // 预填充已有需求（以 DB ID 为键）
      requirements.forEach((req) => {
        if (/^\d+$/.test(req.id)) {
          requirementMap.set(req.id, { ...req });
        }
      });
      let currentStreamingIndex: number | string | null = null;

      // 解析JSON的辅助函数
      const parseRequirementFromJson = (rawJson: string) => {
        let content = "";
        let type = "requirement";
        const deliveryStandards: string[] = [];

        try {
          // 尝试提取content字段
          const contentMatch = rawJson.match(
            /"content"\s*:\s*"((?:[^"\\]|\\.)*)"?/,
          );
          if (contentMatch && contentMatch[1]) {
            content = contentMatch[1]
              .replace(/\\"/g, '"')
              .replace(/\\n/g, "\n")
              .replace(/\\\\/g, "\\");
          }

          // 尝试提取type字段
          const typeMatch = rawJson.match(/"type"\s*:\s*"([^"]*)"/);
          if (typeMatch) {
            type = typeMatch[1];
          }

          // 尝试提取delivery_standards数组
          const dsMatch = rawJson.match(
            /"delivery_standards"\s*:\s*\[([\s\S]*?)(?:\]|$)/,
          );
          if (dsMatch) {
            const dsContent = dsMatch[1];
            const stringMatches = dsContent.matchAll(/"((?:[^"\\]|\\.)*)"/g);
            for (const match of stringMatches) {
              deliveryStandards.push(
                match[1]
                  .replace(/\\"/g, '"')
                  .replace(/\\n/g, "\n")
                  .replace(/\\\\/g, "\\"),
              );
            }
          }
        } catch (e) {
          console.error("解析JSON失败:", e);
        }

        return { content, type, deliveryStandards };
      };

      // 更新需求列表的辅助函数
      const updateRequirementsFromMap = () => {
        const explicitReqs: Requirement[] = [];
        const implicitReqs: Requirement[] = [];

        // DB ID keys (纯数字字符串，如 "1489") - 已有需求，保持原有顺序
        const dbIdKeys = Array.from(requirementMap.keys()).filter(
          (k): k is string => typeof k === "string" && /^\d+$/.test(k),
        );
        // 数字 key (流式新增的临时 key)
        const numericKeys = Array.from(requirementMap.keys())
          .filter((k): k is number => typeof k === "number")
          .sort((a, b) => a - b);
        // 其他字符串 key (implicit- 或 new- 前缀)
        const otherStringKeys = Array.from(requirementMap.keys()).filter(
          (k): k is string => typeof k === "string" && !/^\d+$/.test(k),
        );

        // 先放已有需求（保持原始顺序）
        for (const k of dbIdKeys) {
          const req = requirementMap.get(k);
          if (req && !req.isImplicit) explicitReqs.push(req);
          else if (req && req.isImplicit) implicitReqs.push(req);
        }
        // 再放流式新增的需求（数字 key）
        for (const k of numericKeys) {
          const req = requirementMap.get(k);
          if (req) explicitReqs.push(req);
        }
        // 最后放隐式/新增字符串 key 需求
        for (const k of otherStringKeys) {
          const req = requirementMap.get(k);
          if (req) implicitReqs.push(req);
        }

        setRequirements([...explicitReqs, ...implicitReqs]);
      };

      // 调用流式 chat API
      await conversationApi.chatStream(
        currentConversationId,
        messageContent,
        {
          onStatus: (data) => {
            setAnalysisPhase(data.phase);
          },

          onToken: (token) => {
            streamingContentRef.current += token;
            const cleanedContent = cleanStreamingContent(
              streamingContentRef.current,
            );
            setMessages((prev) => {
              return prev.map((msg) =>
                msg.id === tempAssistantMessage.id
                  ? { ...msg, content: cleanedContent }
                  : msg,
              );
            });
          },

          onRequirementStart: (data) => {
            const mapKey = data.isImplicit
              ? `implicit-${data.index}`
              : data.index;
            currentStreamingIndex = mapKey;
            setStreamingRequirementIndex(
              typeof mapKey === "number" ? mapKey : data.index,
            );

            // 只创建一次需求对象
            if (!requirementMap.has(mapKey)) {
              const newRequirement: Requirement = {
                id: `req-${Date.now()}-${data.index}${data.isImplicit ? "-implicit" : ""}`,
                content: "",
                type: "需求",
                deliveryStandards: [],
                isStreaming: true,
                rawJson: "",
                isImplicit: data.isImplicit || false,
              };

              requirementMap.set(mapKey, newRequirement);
              updateRequirementsFromMap();
            }
          },

          onRequirementToken: (data) => {
            if (currentStreamingIndex === null) return;

            const existingReq = requirementMap.get(currentStreamingIndex);
            if (!existingReq) return;

            // 更新原始JSON
            const newRawJson = existingReq.rawJson + data.content;

            // 解析当前JSON内容
            const parsed = parseRequirementFromJson(newRawJson);

            // 更新现有需求对象，而不是创建新的
            const updatedRequirement: Requirement = {
              ...existingReq,
              content: parsed.content || existingReq.content,
              type: mapReqType(parsed.type),
              deliveryStandards:
                parsed.deliveryStandards.length > 0
                  ? parsed.deliveryStandards
                  : existingReq.deliveryStandards,
              rawJson: newRawJson,
              isStreaming: true,
            };

            requirementMap.set(currentStreamingIndex, updatedRequirement);
            updateRequirementsFromMap();
          },

          onRequirementEnd: (data) => {
            const mapKey = data.isImplicit
              ? `implicit-${data.index}`
              : data.index;
            const existingReq = requirementMap.get(mapKey);
            if (existingReq) {
              // 只更新状态，不创建新对象
              const finalizedReq: Requirement = {
                ...existingReq,
                isStreaming: false,
              };

              requirementMap.set(mapKey, finalizedReq);
              updateRequirementsFromMap();
            }

            if (currentStreamingIndex === mapKey) {
              currentStreamingIndex = null;
              setStreamingRequirementIndex(null);
            }
          },

          onRequirement: (data) => {
            const dbId = data.requirement.id;

            if (dbId != null) {
              // 增量更新：通过 DB ID 更新已有需求
              const existingKey = dbId.toString();
              const existingReq = requirementMap.get(existingKey);
              requirementMap.set(existingKey, {
                ...(existingReq || {}),
                id: existingKey,
                content: data.requirement.content || "",
                type: mapReqType(data.requirement.type),
                deliveryStandards: data.requirement.deliveryStandards || [],
                isStreaming: false,
                isImplicit: data.isImplicit || false,
                reason: data.requirement.reason || "",
              });
              // 清理对应的流式临时 key
              const streamKey = data.isImplicit
                ? `implicit-${data.index}`
                : data.index;
              if (requirementMap.has(streamKey)) {
                requirementMap.delete(streamKey);
              }
            } else {
              // 新增需求（无 DB ID）
              const mapKey = data.isImplicit
                ? `implicit-${data.index}`
                : data.index;
              const existingReq = requirementMap.get(mapKey);

              if (existingReq) {
                // 更新流式阶段创建的临时需求
                requirementMap.set(mapKey, {
                  ...existingReq,
                  content: data.requirement.content || existingReq.content,
                  type: mapReqType(data.requirement.type),
                  deliveryStandards:
                    data.requirement.deliveryStandards ||
                    existingReq.deliveryStandards,
                  isStreaming: mapKey === currentStreamingIndex,
                  isImplicit: data.isImplicit || false,
                  reason: data.requirement.reason || "",
                });
              } else {
                // 创建新需求
                requirementMap.set(mapKey, {
                  id: `req-${Date.now()}-${data.index}${data.isImplicit ? "-implicit" : ""}`,
                  content: data.requirement.content || "",
                  type: mapReqType(data.requirement.type),
                  deliveryStandards: data.requirement.deliveryStandards || [],
                  isStreaming: mapKey === currentStreamingIndex,
                  isImplicit: data.isImplicit || false,
                  reason: data.requirement.reason || "",
                });
              }
            }

            updateRequirementsFromMap();
          },

          onRequirements: (data) => {
            if (data.requirements && data.requirements.length > 0) {
              // 清空现有需求，重新创建
              requirementMap.clear();

              data.requirements.forEach((req, idx) => {
                const newRequirement: Requirement = {
                  id: `batch-req-${Date.now()}-${idx}`,
                  content: req.content || "",
                  type: mapReqType(req.type),
                  deliveryStandards: req.deliveryStandards || [],
                  isStreaming: idx === currentStreamingIndex,
                };

                requirementMap.set(idx, newRequirement);
              });

              updateRequirementsFromMap();
            }
          },

          // 新架构：功能决策事件 - 前端可预判并准备 UI
          onFeatureDecisions: (data) => {
            console.log("[feature_decisions]", data.decisions);
            // 前端可以根据决策预先准备 UI
            if (data.decisions.generatePrototype) {
              console.log(
                "[feature_decisions] Prototype generation triggered:",
                data.decisions.prototypeAction,
              );
              // 预先显示设计预览 Drawer（加载状态）
              setDesignPhase("generating");
              setShowDesignPreview(true);
            }
          },

          // 设计会话就绪事件（包含 sessionId，在 LLM 生成前发送）
          onDesignSessionReady: (data) => {
            console.log(
              "[design_session_ready] sessionId:",
              data.sessionId,
              "action:",
              data.action,
            );
            if (data.sessionId) {
              designSessionReadyRef.current = true;
              // Only remount viewer when session ID changes (create).
              // For modify, keep existing component so state is preserved.
              setDesignSessionId((prev) => {
                if (prev !== data.sessionId) {
                  setDesignViewerKey((k) => k + 1);
                }
                return data.sessionId!;
              });
            }
          },

          // 设计开始事件
          onDesignStart: (data) => {
            console.log("[design_start]", data);
            setDesignPhase("generating");
            setDesignAction(data.action || "create");
            antMessage.loading({
              content:
                data.action === "modify"
                  ? "正在更新设计..."
                  : "正在生成设计...",
              key: "design_progress",
              duration: 0,
            });
          },

          // 设计操作事件（流式）
          onDesignOperation: (data) => {
            console.log("[design_operation]", data.operation);
            // DesignStreamViewer 会通过 SSE 自动处理
          },

          // 设计完成事件
          onDesignDone: (data) => {
            console.log("[design_done] full data:", JSON.stringify(data));
            setDesignPhase("completed");
            setDesignAction("create");
            antMessage.success({
              content: "设计已完成",
              key: "design_progress",
              duration: 3,
            });
            // Fallback: 如果 design_session_ready 未到达，在 done 中设置
            if (data.sessionId && !designSessionReadyRef.current) {
              console.log(
                "[design_done] Fallback: Setting designSessionId to:",
                data.sessionId,
              );
              setDesignSessionId(data.sessionId);
              setDesignViewerKey((prev) => prev + 1);
            }
            designSessionReadyRef.current = false;
            if (data.epgzUrl) {
              setDesignEpgzUrl(data.epgzUrl);
            }
            // 确保设计预览可见
            setShowDesignPreview(true);
          },

          // 设计错误事件
          onDesignError: (data) => {
            console.error("[design_error]", data.error);
            setDesignPhase("idle");
            setDesignAction("create");
            antMessage.error(`设计生成失败: ${data.error}`);
          },

          // 设计续接事件（running task received pending modification）
          onDesignResuming: (data) => {
            console.log(
              "[design_resuming] sessionId:",
              data.sessionId,
              "action:",
              data.action,
            );
            setDesignPhase("generating");
            setDesignAction(data.action as "create" | "modify");
            antMessage.loading({
              content: "正在应用修改指令...",
              key: "design_progress",
              duration: 0,
            });
          },

          // P-E: in-stream team estimator
          onTeamEstimateStart: () => {
            setIsTeamEstimating(true);
            setEstimatedRoles([]);
            setTeamEstimateError("");
          },
          onRoleEstimate: (data) => {
            const r = data.role || { name: "", brief: "", assignedRequirementIds: [] };
            setEstimatedRoles((prev) => [
              ...prev,
              {
                name: r.name ?? "",
                brief: r.brief ?? "",
                assignedRequirementIds: r.assignedRequirementIds ?? [],
              },
            ]);
          },
          onTeamEstimateEnd: (data) => {
            setIsTeamEstimating(false);
            if (data.error) setTeamEstimateError(String(data.error));
          },
          onProjectAttached: ({ projectId: newId }) => {
            // chat_stream_task lazily created a Project after LLM signaled
            // design intent — sync the id to local state so
            // handleConfirmRequirements can launch.
            setProjectId(newId);
          },

          onDone: (data) => {
            chatDoneReceived = true;
            // 转换消息格式
            const userMsg: Message = {
              id: data.userMessage.id.toString(),
              type: "user",
              content: data.userMessage.content,
            };
            const assistantMsg: Message = {
              id: data.assistantMessage.id.toString(),
              type: "assistant",
              content: data.assistantMessage.content,
            };

            // 更新消息列表
            setMessages((prev) => {
              const filtered = prev.filter(
                (m) =>
                  m.id !== tempUserMessage.id &&
                  m.id !== tempAssistantMessage.id,
              );
              return [...filtered, userMsg, assistantMsg];
            });

            // 处理最终需求 - 增量合并模式
            const createdRequirements = data.requirementsCreated || [];
            const updatedRequirements = data.requirementsUpdated || [];

            // 格式化需求的辅助函数（将 API 返回的类型转换为组件使用的类型）
            const formatRequirement = (req: ApiRequirement): Requirement => ({
              id: req.id.toString(),
              content: req.content,
              type: mapReqType(req.type),
              deliveryStandards: Array.isArray(req.deliveryStandards)
                ? req.deliveryStandards.map((ds) =>
                    typeof ds === "string" ? ds : ds.content,
                  )
                : [],
              isStreaming: false,
              isImplicit: req.isImplicit || false,
              reason: req.reason || "",
            });

            if (
              createdRequirements.length > 0 ||
              updatedRequirements.length > 0
            ) {
              // 增量合并：保留所有已有需求，覆盖更新的，追加新增的
              setRequirements((prev) => {
                const reqMap = new Map<string, Requirement>();

                // 保留所有已有需求（包括之前轮次的）
                prev.forEach((req) => {
                  if (req.content && /^\d+$/.test(req.id)) {
                    reqMap.set(req.id, { ...req, isStreaming: false });
                  }
                });

                // 覆盖更新的需求
                updatedRequirements.forEach((req) => {
                  const formatted = formatRequirement(req);
                  reqMap.set(formatted.id, formatted);
                });
                // 追加新增的需求
                createdRequirements.forEach((req) => {
                  const formatted = formatRequirement(req);
                  reqMap.set(formatted.id, formatted);
                });

                return Array.from(reqMap.values()).sort(
                  (a, b) => parseInt(a.id) - parseInt(b.id),
                );
              });
            } else {
              // 增量模式：LLM 输出空数组表示不需要改动，保留所有已有需求
              // 只需要标记流式状态结束
              setRequirements((prev) =>
                prev.map((req) => ({ ...req, isStreaming: false })),
              );
            }

            // 更新预计交付物
            if (data.deliverables && data.deliverables.length > 0) {
              setDeliverables(data.deliverables);
            }

            setLoading(false);
            setIsSending(false);
            setAnalysisPhase(null);
          },

          onError: (error) => {
            console.error("Stream error:", error);
            antMessage.error("发送消息失败，请稍后重试");
            setAnalysisPhase(null);

            setMessages((prev) => {
              return prev.map((msg) =>
                msg.id === tempAssistantMessage.id
                  ? {
                      ...msg,
                      content: "抱歉，发送消息时出现错误，请稍后重试。",
                    }
                  : msg,
              );
            });

            // 标记所有需求为完成
            requirementMap.forEach((req, key) => {
              requirementMap.set(key, { ...req, isStreaming: false });
            });
            updateRequirementsFromMap();

            setLoading(false);
            setIsSending(false);
          },
        },
        uploadedFileIds.length > 0 ? uploadedFileIds : undefined,
        currentSelectedElements.length > 0
          ? currentSelectedElements
          : undefined,
      );
    } catch (err) {
      console.error("Failed to send message:", err);

      // If the done event was already received, the core chat data is intact.
      // Don't overwrite the successfully received messages.
      if (!chatDoneReceived) {
        handleApiError(err);

        setMessages((prev) => {
          return prev.map((msg) =>
            msg.id.startsWith("temp-assistant-")
              ? { ...msg, content: "抱歉，发送消息时出现错误，请稍后重试。" }
              : msg,
          );
        });
      }

      setLoading(false);
      setIsSending(false);
    }
  }, [
    inputValue,
    isSending,
    messages.length,
    conversationId,
    fileList,
    selectedElements,
  ]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSendMessage();
      }
    },
    [handleSendMessage],
  );

  const handleConfirmRequirements = useCallback(async () => {
    if (!conversationId || !projectId) {
      antMessage.error("conversation 或 project 缺失,无法启动");
      return;
    }
    // launchSequence runs confirmTeam + startExecution, then navigation
    // happens inside the sequence (see useLaunchSequence Phase D).
    await launchSequence.run({
      projectId,
      conversationId,
      requirementText: messages.map((m) => m.content).join("\n"),
      slotCards: [], // no longer used; kept for shape compat with old hook
    });
  }, [conversationId, projectId, messages, launchSequence]);

  // 新建对话
  const handleNewConversation = useCallback(() => {
    // 重置所有对话相关状态
    setConversationId(null);
    setMessages([]);
    setRequirements([]);
    setDeliverables([]);
    setInputValue("");
    setShowRequirements(false);
    setRequirementsVisible(false);
    setIsSending(false);
    setIsWelcomeFading(false);
    setFileList([]);
    setMemoryList([]);
    setSelectedConversationType(null);
    setShowAgentGroup(false);
  }, []);

  //删除上传的文件
  const handleRemove = (file: UploadFile) => {
    setFileList(fileList.filter((item) => item.uid !== file.uid));
  };
  // 自定义文件列表项渲染
  const renderFileItem = (file: UploadFile) => {
    // 获取文件后缀名
    const fileType = file.name?.split(".").pop()?.toLowerCase() || "";
    // 匹配对应图标，无匹配则用默认文本图标
    const fileIcon = fileIconMap[fileType] || (
      <FileTextOutlined style={{ fontSize: "40px" }} />
    );

    return (
      <div className="file-item">
        <div className="file-icon">{fileIcon}</div>
        <div className="file-info">
          <div className="file-name">{file.name}</div>
          <div className="file-status">
            {file.status === "uploading" ? (
              <span className="uploading-text">
                {file.percent ? `${Math.round(file.percent)}%` : "上传中..."}
              </span>
            ) : file.status === "error" ? (
              <span className="error-text">上传失败，请重试</span>
            ) : (
              <div className="file-size">
                {file.size && `${(file.size / 1024 / 1024).toFixed(1)}MB`}
              </div>
            )}
          </div>
        </div>

        <div className="file-close" onClick={() => handleRemove(file)}>
          ×
        </div>
      </div>
    );
  };
  return (
    <main
      ref={mainContentRef}
      className={`home-page ${
        showRequirements ? "home-page--full-height" : ""
      } ${className || ""}`}
    >
      {isShowFileUpload && <FileUpload onClose={handleCloseFileManager} />}
      {contextHolderMessage}
      {contextHolder}
      {showModal && (
        <PricingModal handleShowModal={() => setShowModal(false)} />
      )}
      {showGuidance && (
        <GuidanceModal
          onClose={handleCloseGuidance}
          onStart={handleStartUsing}
        />
      )}

      {/* Welcome Message */}
      {!showRequirements && (
        <>
          <HeaderSearch />
          <div
            className={`welcome-message ${
              isWelcomeFading ? "welcome-message--fading" : ""
            }`}
          >
            <h1 className="welcome-message__greeting">
              {userInfo?.nickname ? `你好，${userInfo.nickname}` : "你好"}
            </h1>
            <p className="welcome-message__subtitle">
              今天需要我帮你做点什么吗？
            </p>
          </div>
        </>
      )}

      <TwoLevelSidebar
      // onCreateNewConversation={handleCreateNew}
      // onSearch={handleSearch}
      // onJumpToHistory={handleJumpToHistory}
      // onRenameConversation={handleRename}
      // onDeleteConversation={handleDelete}
      // onPinConversation={handlePin}
      />
      {/* Requirements Layout - 等header渐隐后再渐现 */}
      {showRequirements && (
        <>
          <HeaderDock />
          <div
            className={`requirements-container ${
              requirementsVisible ? "requirements-container--visible" : ""
            }`}
          >
            <RequirementsLayout
              messages={messages}
              requirements={requirements}
              deliverables={deliverables}
              streamingRequirementIndex={streamingRequirementIndex}
              externalMessagesRef={messagesContainerRef}
              // V2 Props - 原型预览和内嵌输入框
              showPrototypePreview={
                showDesignPreview ||
                isDesignGenerating ||
                estimatedRoles.length > 0 ||
                isTeamEstimating
              }
              estimatedRoles={estimatedRoles}
              isTeamEstimating={isTeamEstimating}
              teamEstimateError={teamEstimateError}
              designSessionId={designSessionId}
              isDesignGenerating={isDesignGenerating}
              designPhase={designPhase}
              onDesignBackground={handleDesignBackground}
              onDesignStop={handleDesignStop}
              designEpgzUrl={designEpgzUrl}
              designViewerKey={designViewerKey}
              designAction={designAction}
              inputValue={inputValue}
              onInputChange={setInputValue}
              onSendMessage={handleSendMessage}
              isSending={isSending}
              analysisPhase={analysisPhase}
              fileList={fileList}
              onFileChange={handleChange}
              onNewConversation={handleNewConversation}
              isUploading={isUploading}
              // 元素选择 props
              selectedElementIds={selectedElementIds}
              onElementClick={handleElementClick}
              // 新增返回底部按钮 props
              showBackToBottom={showBackToBottom}
              onBackToBottom={scrollToBottom}
            />
            {showRequirements && requirements.length > 0 && (
              <div
                className={`confirm-button-container ${
                  requirementsVisible ? "confirm-button-container--visible" : ""
                }`}
              >
                <InteractiveHoverButton
                  onClick={handleConfirmRequirements}
                  disabled={isSending}
                >
                  {isSending ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    "需求确认"
                  )}
                </InteractiveHoverButton>
              </div>
            )}
          </div>
        </>
      )}

      {/* Input Area - 需求模式下隐藏（输入框内嵌到对话面板），欢迎页显示 */}
      {!showRequirements && (
        <div ref={inputContainerRef} className="input-container">
          {/* 隐藏四个快捷按钮 */}
          {uploadFileButton && !showRequirements && (
            <div style={{ margin: "15px 60px" }}>
              <Button
                className="HomePage-button"
                onClick={() => handleButtonClick("upload_doc")}
              >
                上传文档
              </Button>
              <Button
                className="HomePage-button"
                onClick={() => handleButtonClick("memory")}
              >
                读取记忆
              </Button>
              <Button
                className="HomePage-button"
                onClick={() => handleButtonClick("community")}
              >
                社区论坛
              </Button>
              <Button
                className="HomePage-button"
                onClick={() => handleButtonClick("no_data")}
              >
                无数据来源
              </Button>
            </div>
          )}

          {previewImage && (
            <Image
              wrapperStyle={{ display: "none" }}
              preview={{
                visible: previewOpen,
                onVisibleChange: (visible) => setPreviewOpen(visible),
                afterOpenChange: (visible) => !visible && setPreviewImage(""),
              }}
              src={previewImage}
            />
          )}
          <div className="input-flex-container">
            <MagicCard
              className={`input-card ${
                !showAgentGroup ? "input-card--expanded" : ""
              } ${
                fileList.length > 0 || memoryList.length > 0
                  ? "input-card--has-files"
                  : ""
              }`}
              gradientSize={300}
              gradientColor="#37D4CF"
              gradientOpacity={0.15}
              gradientFrom="#14C9C9"
              gradientTo="#5EDFD6"
            >
              <div
                className={`input-card__content ${
                  isContentFading ? "input-card__content--fading" : ""
                }`}
              >
                {fileList.length > 0 && (
                  <>
                    <div className="file-list-container">
                      {fileList.map((file) => (
                        <div
                          key={file.uid}
                          className={`file-card ${
                            file.status === "error" ? "error-card" : ""
                          }`}
                        >
                          {renderFileItem(file)}
                        </div>
                      ))}
                    </div>
                    <div className="transverse-line"></div>
                  </>
                )}

                {memoryList.length > 0 && (
                  <>
                    <div className="file-list-container">
                      {memoryList.map((memory) => (
                        <div key={memory.id} className="memory-card">
                          <BorderBeam
                            size={60}
                            duration={4}
                            colorFrom="#14C9C9"
                            colorTo="#9c40ff"
                            borderWidth={2}
                          />
                          <div className="memory-item">
                            <div className="memory-icon">
                              <Brain size={40} strokeWidth={1.5} />
                            </div>
                            <div className="memory-info">
                              <div className="memory-title">{memory.title}</div>
                              <div className="memory-date">{memory.date}</div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="transverse-line"></div>
                  </>
                )}

                <textarea
                  className="input-card__input"
                  placeholder="请输入内容..."
                  rows={1}
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={handleKeyDown}
                />

                <div className="input-card__actions">
                  <button
                    className="input-card__add-btn"
                    onClick={handleOpenFileManager}
                  >
                    <Plus size={20} />
                  </button>
                  {/* <Upload
                    customRequest={customUploadRequest}
                    listType="picture"
                    fileList={fileList}
                    onPreview={handlePreview}
                    onChange={handleChange}
                    showUploadList={false}
                    multiple
                  >
                    <div>
                      <button className="input-card__add-btn">
                        <Plus size={20} />
                      </button>
                    </div>
                  </Upload> */}
                  <button
                    className="input-card__add-btn"
                    onClick={handleNewConversation}
                    title="新建对话"
                  >
                    <MessageSquarePlus size={20} />
                  </button>
                  <div className="input-card__dots">
                    <span className="dot" />
                    <span className="dot" />
                    <span className="dot" />
                  </div>
                  <RainbowButton
                    className="input-card__submit-btn"
                    onClick={handleSendMessage}
                    disabled={isSending || isUploading}
                  >
                    {isSending || isUploading ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                      </>
                    ) : (
                      <>
                        send
                        <Send size={16} />
                      </>
                    )}
                  </RainbowButton>
                </div>
              </div>
            </MagicCard>

            {/* Agent Group 卡片 - 仅在选择"社区论坛"时显示 */}
            {showAgentGroup && (
              <MagicCard
                className={`agent-input-card ${
                  isGroupFading ? "agent-input-card--fading" : ""
                }`}
                gradientColor="#37D4CF"
                gradientOpacity={0.15}
                gradientFrom="#14C9C9"
                gradientTo="#5EDFD6"
              >
                <Card className="agent-group-card">
                  <div className="icon-group">
                    <img src={fiveIcon} className="agent-icon" />
                  </div>

                  <Text className="group-name">Agent Group name</Text>
                  <Popover
                    placement="leftTop"
                    title={
                      <div
                        style={{
                          marginLeft: "20px",
                          color: "var(--color-brand-primary-dark)",
                          fontSize: "26px",
                          textAlign: "center",
                        }}
                      >
                        团建策划智能体团队
                      </div>
                    }
                    content={getContent()}
                    overlayInnerStyle={{
                      padding: "20px 0 0 0",
                      backgroundColor: "var(--color-bg-card)",
                    }}
                    trigger="click"
                    styles={{
                      root: {
                        width: "754px",
                        height: "657px",
                      },
                    }}
                  >
                    <Link className="learn-more" href="#">
                      Learn More →
                    </Link>
                  </Popover>
                </Card>
              </MagicCard>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

export default HomePage;
