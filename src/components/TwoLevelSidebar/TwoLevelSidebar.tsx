import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Drawer,
  List,
  Button,
  Input,
  Popover,
  Menu,
  Progress,
  message,
  Modal,
  Avatar,
} from "antd";
import type { InputRef } from "antd";
import { PricingModal } from "../../components";
import {
  EllipsisOutlined,
  SearchOutlined,
  LeftOutlined,
  EditOutlined,
  DeleteOutlined,
  PushpinOutlined,
  FormOutlined,
  CloseOutlined,
  EnterOutlined,
  UserOutlined,
  CreditCardOutlined,
  SettingOutlined,
  QuestionCircleOutlined,
  BarChartOutlined,
  AppstoreOutlined,
  WalletOutlined,
  LogoutOutlined,
} from "@ant-design/icons";
import { useNavigate, useLocation } from "react-router-dom";
import logoDay from "../../assets/logo-day.png";
import logoNight from "../../assets/logo-night.png";
import { RainbowButton } from "@/components";
import { conversationApi, projectApi } from "../../api";
import { useChatStreamStore } from "../../pages/HomeV2/store/chatStreamStore";
import type { ConversationListItem, ProjectListItem } from "../../api/types";
import "./TwoLevelSidebar.css";

// 侧边栏展示的对话项（由 conversation + project 聚合而来）
export type DisplayStatus =
  | "对话中"
  | "组建中"
  | "工作中"
  | "已完成"
  | "已取消";

export interface ConversationItem {
  id: string; // conversation id
  title: string;
  status: DisplayStatus;
  progress: number;
  isPinned: boolean;
  createdAt: string;
  // 关联的 project 信息（如果有）
  projectId: number | null;
  projectPhase: string | null;
}

/**
 * Derive display status from project data.
 */
function deriveStatus(project: ProjectListItem | undefined): DisplayStatus {
  if (!project) return "对话中";
  if (project.status === "cancelled") return "已取消";
  if (project.status === "completed") return "已完成";
  switch (project.phase) {
    case "conversation":
      return "对话中";
    case "team_building":
      return "组建中";
    case "working":
      return "工作中";
    case "delivery":
      return "已完成";
    default:
      return "对话中";
  }
}

const STATUS_COLOR_MAP: Record<DisplayStatus, string> = {
  对话中: "#722ed1",
  组建中: "#faad14",
  工作中: "#1890ff",
  已完成: "#52c41a",
  已取消: "#FF5158",
};

export const TwoLevelSidebar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  // 当前在 V2 主页时,所有 "对话中" 跳转保持在 V2(/v2);否则跳 V1(/)
  const homePath = location.pathname.startsWith("/v2") ? "/v2" : "/";

  const [drawerVisible, setDrawerVisible] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [isDark, setIsDark] = useState(false);
  const defaultLogo = isDark ? logoNight : logoDay;
  // 搜索弹窗状态
  const [searchModalVisible, setSearchModalVisible] = useState(false);
  const searchInputRef = useRef<InputRef>(null);
  const [popoverVisible, setPopoverVisible] = useState<string | null>(null);
  // 对话列表状态
  const [conversationList, setConversationList] = useState<ConversationItem[]>(
    [],
  );
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const pageRef = useRef(1);
  const projectMapRef = useRef<Map<number, ProjectListItem>>(new Map());
  const convToProjectMapRef = useRef<Map<number, ProjectListItem>>(new Map());
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // 用户中心菜单状态
  const [userMenuVisible, setUserMenuVisible] = useState(false);
  const [upgradeModalVisible, setUpgradeModalVisible] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(() => !!localStorage.getItem("auth_token"));

  // 监听 localStorage 变化，登录后同步更新
  useEffect(() => {
    const handleStorage = () => {
      setIsLoggedIn(!!localStorage.getItem("auth_token"));
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  // 模拟用户数据
  const userInfo = {
    username: "用户的用户名123123",
    avatar:
      "https://zos.alipayobjects.com/rmsportal/jkjgkEfvpUPVyRjUImniVslZfWPnJuuZ.png",
    plan: "免费版",
    quotaUsed: 761,
    quotaTotal: 3000,
    quotaRemaining: 2239,
    planExpireDate: "2026/9/23",
  };

  // 将 conversation + project 数据聚合为 ConversationItem
  const toConversationItem = useCallback(
    (conv: ConversationListItem): ConversationItem => {
      const project =
        (conv.project ? projectMapRef.current.get(conv.project) : undefined) ??
        convToProjectMapRef.current.get(conv.id);

      return {
        id: String(conv.id),
        title: project?.name || conv.title || `对话 #${conv.id}`,
        status: deriveStatus(project),
        progress: project?.progress ?? 0,
        isPinned: conv.isPinned ?? false,
        createdAt: conv.createdAt,
        projectId: project?.id ?? null,
        projectPhase: project?.phase ?? null,
      };
    },
    [],
  );

  // 加载一页对话数据
  const fetchPage = useCallback(
    async (page: number, reset = false) => {
      if (loading) return;
      setLoading(true);
      try {
        // 首页时同步加载 projects 建立索引
        if (page === 1) {
          const [paginated, projects] = await Promise.all([
            conversationApi.getConversationsPaginated(1),
            projectApi.getProjects(),
          ]);

          projectMapRef.current = new Map(projects.map((p) => [p.id, p]));
          convToProjectMapRef.current = new Map(
            projects
              .filter((p) => p.mainConversation)
              .map((p) => [p.mainConversation!, p]),
          );

          const items = paginated.results.map(toConversationItem);
          setConversationList(items);
          setHasMore(paginated.next !== null);
          pageRef.current = 1;
        } else {
          const paginated =
            await conversationApi.getConversationsPaginated(page);
          const items = paginated.results.map(toConversationItem);
          setConversationList((prev) => (reset ? items : [...prev, ...items]));
          setHasMore(paginated.next !== null);
          pageRef.current = page;
        }
      } catch (err) {
        console.error("Failed to fetch conversations:", err);
      } finally {
        setLoading(false);
      }
    },
    [loading, toConversationItem],
  );

  // 加载更多
  const loadMore = useCallback(() => {
    if (hasMore && !loading) {
      fetchPage(pageRef.current + 1);
    }
  }, [hasMore, loading, fetchPage]);

  // 滚动到底部时触发加载
  const handleScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      const el = e.currentTarget;
      if (el.scrollHeight - el.scrollTop - el.clientHeight < 100) {
        loadMore();
      }
    },
    [loadMore],
  );

  // 编辑状态（记录当前正在重命名的项）
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const inputRef = useRef<InputRef>(null);

  useEffect(() => {
    const updateTheme = () => {
      setIsDark(document.documentElement.classList.contains("theme-dark"));
    };
    updateTheme();
  }, []);

  // 打开抽屉时加载第一页，并同步登录状态
  useEffect(() => {
    if (drawerVisible) {
      setIsLoggedIn(!!localStorage.getItem("auth_token"));
      fetchPage(1, true);
    }
  }, [drawerVisible]); // eslint-disable-line react-hooks/exhaustive-deps

  // 编辑时自动聚焦输入框
  useEffect(() => {
    if (editingId && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingId]);

  // 搜索弹窗打开时自动聚焦
  useEffect(() => {
    if (searchModalVisible && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [searchModalVisible]);

  //  用户中心菜单点击事件处理
  const handleUserMenuClick = (key: string) => {
    setUserMenuVisible(false); // 关闭菜单
    setDrawerVisible(false); // 关闭侧边栏

    // 跳转到个人中心并定位到对应模块
    navigate("/ProfileCenter", { state: { activeTab: key } });
  };

  // 后端已按 -is_pinned, -pinned_at, -created_at 排序，前端只做搜索过滤
  const filteredList = conversationList.filter((item) =>
    item.title.toLowerCase().includes(searchValue.toLowerCase()),
  );

  // 搜索弹窗过滤列表
  const searchFilteredList = conversationList.filter((item) =>
    item.title.toLowerCase().includes(searchValue.toLowerCase()),
  );

  // 根据对话项状态导航到对应页面
  const navigateToItem = useCallback(
    (item: ConversationItem) => {
      const convId = Number(item.id);
      switch (item.status) {
        case "对话中":
          // 回到首页继续对话,跟随当前 V1/V2 入口
          if (item.projectId) {
            navigate(`${homePath}?projectId=${item.projectId}`);
          } else {
            navigate(homePath, { state: { conversationId: convId } });
          }
          break;
        case "组建中":
          // 团队组建已并入需求页 in-stream 团队 tab，回到首页继续
          if (item.projectId) {
            navigate(`/?projectId=${item.projectId}`);
          } else {
            navigate("/", { state: { conversationId: convId } });
          }
          break;
        case "工作中":
        case "已完成":
        case "已取消":
          // 跳转到监控页
          if (item.projectId) {
            navigate(`/workSpace/project/${item.projectId}`);
          }
          break;
      }
    },
    [navigate, homePath],
  );

  // 打开抽屉
  const handleDrawerOpen = () => {
    setDrawerVisible(true);
  };

  // 新对话
  const handleNewChat = () => {
    setDrawerVisible(false);
    setSelectedId(null);
    setEditingId(null);
    setPopoverVisible(null);
    setSearchValue("");
    // 直接清空 store，不依赖 location.state 触发的 useEffect
    useChatStreamStore.getState().reset();
    navigate(homePath, { replace: true, state: { newChat: true, _t: Date.now() } });
  };

  // 打开搜索弹窗
  const handleHistoryPage = () => {
    setSearchModalVisible(true);
    setSearchValue("");
    setDrawerVisible(false);
    setPopoverVisible(null); // 关闭所有Popover
  };

  // 关闭搜索弹窗
  const handleCloseSearchModal = () => {
    setSearchModalVisible(false);
    setSearchValue("");
  };

  //重命名处理
  const handleRename = (item: ConversationItem) => {
    setEditingId(item.id);
    setEditValue(item.title);
    setPopoverVisible(null); // 点击重命名时，关闭Popover弹框
  };

  //保存重命名（失焦/回车触发）
  const handleSaveRename = async () => {
    if (!editingId || !editValue.trim()) {
      setEditingId(null);
      return;
    }

    try {
      const target = conversationList.find((i) => i.id === editingId);
      if (target?.projectId) {
        await projectApi.updateProject(target.projectId, {
          name: editValue.trim(),
        });
        const cached = projectMapRef.current.get(target.projectId);
        if (cached) {
          projectMapRef.current.set(target.projectId, {
            ...cached,
            name: editValue.trim(),
          });
        }
      } else {
        await conversationApi.updateConversation(Number(editingId), {
          title: editValue.trim(),
        });
      }
      setConversationList((prev) =>
        prev.map((item) =>
          item.id === editingId ? { ...item, title: editValue.trim() } : item,
        ),
      );
      message.success("名称已保存");
    } catch {
      message.error("重命名失败");
    }
    setEditingId(null);
  };

  // 置顶处理（调用后端 API，然后重新加载第一页保证排序正确）
  const handlePin = async (item: ConversationItem) => {
    setPopoverVisible(null);
    try {
      await conversationApi.togglePin(Number(item.id));
      message.success(item.isPinned ? "已取消置顶" : "已置顶");
      // 重新加载以获取正确排序
      fetchPage(1, true);
    } catch {
      message.error("操作失败");
    }
  };

  useEffect(() => {
    // 监听打开侧边栏的自定义事件
    const handleOpenSidebar = () => {
      setDrawerVisible(true);
    };

    window.addEventListener("openSidebarDrawer", handleOpenSidebar);

    return () => {
      window.removeEventListener("openSidebarDrawer", handleOpenSidebar);
    };
  }, []);

  // 操作菜单（绑定点击事件）
  const actionMenu = (item: ConversationItem) => (
    <Menu
      onClick={async ({ key, domEvent }) => {
        domEvent.stopPropagation();
        if (key === "rename") handleRename(item);
        if (key === "pin") handlePin(item);
        if (key === "delete") {
          try {
            if (item.projectId) {
              await projectApi.deleteProject(item.projectId);
            } else {
              await conversationApi.deleteConversation(Number(item.id));
            }
            setConversationList((prev) => prev.filter((i) => i.id !== item.id));
            message.success("已删除");
          } catch {
            message.error("删除失败");
          }
          setPopoverVisible(null);
        }
      }}
      items={[
        {
          key: "rename",
          icon: <EditOutlined />,
          label: <span>重命名</span>,
        },
        {
          key: "pin",
          icon: <PushpinOutlined />,
          label: <span>{item.isPinned ? "取消置顶" : "置顶该项目"}</span>,
        },
        {
          key: "delete",
          icon: <DeleteOutlined style={{ color: "#ff4d4f" }} />,
          label: <span style={{ color: "#ff4d4f" }}>删除</span>,
        },
      ]}
    />
  );

  // 列表项右侧三点按钮
  const renderAction = (item: ConversationItem) => (
    <Popover
      content={actionMenu(item)}
      trigger="click"
      placement="bottomLeft"
      overlayClassName="dark-menu-popover"
      arrow={false}
      open={popoverVisible === item.id}
      onOpenChange={(visible) => {
        if (visible) {
          setPopoverVisible(item.id);
        } else {
          setPopoverVisible(null);
        }
      }}
    >
      <Button
        type="text"
        shape="circle"
        size="small"
        onClick={(e) => e.stopPropagation()}
      >
        <EllipsisOutlined
          style={{
            fontSize: "20px",
            color: STATUS_COLOR_MAP[item.status],
          }}
        />
      </Button>
    </Popover>
  );

  // 根据 phase 推导阶段进度
  const getPhaseProgress = (item: ConversationItem): number => {
    if (!item.projectId) return 0;
    if (item.progress > 0) return item.progress;
    switch (item.projectPhase) {
      case "conversation":
        return 10;
      case "team_building":
        return 30;
      case "working":
        return 60;
      case "delivery":
        return 100;
      default:
        return 0;
    }
  };

  // 详情卡片组件
  const DetailCard = ({ item }: { item: ConversationItem }) => {
    const handleCardClick = () => {
      setSelectedId(item.id);
      handleCloseSearchModal();
      setDrawerVisible(false);
      navigateToItem(item);
    };
    const statusColor = STATUS_COLOR_MAP[item.status];
    const phaseProgress = getPhaseProgress(item);
    return (
      <div
        style={{
          color: "#333",
          fontSize: "11px",
        }}
        onClick={handleCardClick}
      >
        {item.projectId && (
          <div
            style={{ display: "flex", alignItems: "center", marginTop: "4px" }}
          >
            <Progress
              percent={phaseProgress}
              showInfo={false}
              strokeColor={statusColor}
              trailColor="var(--color-brand-primary-lightest)"
              style={{ flex: 1, marginRight: "8px" }}
            />
            <span style={{ color: "var(--color-text-heading)" }}>
              {phaseProgress}%
            </span>
          </div>
        )}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            marginBottom: "8px",
            color: "var(--color-text-heading)",
          }}
        >
          <span>
            状态:
            <span style={{ fontWeight: "bold", color: statusColor }}>
              {" "}
              {item.status}
            </span>
          </span>
        </div>
      </div>
    );
  };

  // 列表项渲染
  const renderListItem = (item: ConversationItem) => {
    const isEditing = editingId === item.id;

    const handleListItemClick = () => {
      if (isEditing) return;
      setSelectedId(item.id);
      setDrawerVisible(false);
      navigateToItem(item);
    };

    return (
      <div
        key={item.id}
        className="render-list"
        style={{ cursor: isEditing ? "default" : "pointer" }}
        onClick={handleListItemClick}
        onMouseEnter={(e) => {
          const el = e.currentTarget;
          el.classList.add("hovered");
          const wrapper = el.querySelector(
            ".detail-card-wrapper",
          ) as HTMLElement;
          if (!wrapper) return;
          const scrollH = wrapper.scrollHeight;
          const current = wrapper.offsetHeight;
          wrapper.style.maxHeight = `${current}px`;
          void wrapper.offsetHeight;
          wrapper.style.maxHeight = `${scrollH}px`;
        }}
        onMouseLeave={(e) => {
          const el = e.currentTarget;
          el.classList.remove("hovered");
          const wrapper = el.querySelector(
            ".detail-card-wrapper",
          ) as HTMLElement;
          if (!wrapper) return;
          const current = wrapper.offsetHeight;
          wrapper.style.maxHeight = `${current}px`;
          void wrapper.offsetHeight;
          wrapper.style.maxHeight = "0";
        }}
      >
        <div className="render-item">
          <List.Item actions={[renderAction(item)]}>
            {isEditing ? (
              <Input
                ref={inputRef}
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                onBlur={handleSaveRename}
                onPressEnter={handleSaveRename}
                style={{
                  width: "100%",
                  border: "none",
                  background: "none",
                  borderBottom: "1px solid #b6b5b5",
                  borderRadius: "0",
                  color: "var(--color-text-heading)",
                }}
              />
            ) : (
              <div
                style={{
                  color: "var(--color-text-heading)",
                  display: "-webkit-box",
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  lineHeight: "1.4",
                  wordBreak: "break-all",
                }}
              >
                {item.isPinned && (
                  <PushpinOutlined
                    style={{ fontSize: "12px", color: "#1890ff" }}
                  />
                )}
                {item.title}
              </div>
            )}
          </List.Item>
        </div>

        <div className="detail-card-wrapper">
          <DetailCard item={item} />
        </div>
      </div>
    );
  };

  // 搜索弹窗列表项点击事件，实现按状态跳转
  const renderSearchListItem = (item: ConversationItem) => {
    const isSelected = selectedId === item.id;

    const handleItemClick = () => {
      setSelectedId(item.id);
      handleCloseSearchModal();
      navigateToItem(item);
    };

    return (
      <List.Item
        key={item.id}
        style={{
          padding: "8px 16px",
          cursor: "pointer",
          backgroundColor: isSelected
            ? "var(--color-text-disabled)"
            : "transparent",
          borderRadius: "12px",
          marginBottom: "4px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          border: "none",
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLElement).style.backgroundColor =
            "var(--color-text-disabled)";
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLElement).style.backgroundColor = isSelected
            ? "var(--color-text-disabled)"
            : "transparent";
        }}
        onClick={handleItemClick}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div
            style={{
              width: "15px",
              height: "15px",
              borderRadius: "50%",
              border: "2px solid var(--color-text-heading)",
            }}
          />
          <span
            style={{ fontSize: "15px", color: "var(--color-text-heading)" }}
          >
            {item.title}
          </span>
        </div>
        {isSelected && (
          <EnterOutlined
            style={{ fontSize: "18px", color: "var(--color-text-heading)" }}
          />
        )}
      </List.Item>
    );
  };

  // ✅ 用户中心菜单组件
  const UserCenterMenu = () => (
    <div style={{ width: 240, padding: "8px 0" }}>
      <div
        style={{ fontSize: "14px", color: "#A1A1A1", padding: "0 16px 8px" }}
      >
        用户中心
      </div>
      <Menu
        mode="inline"
        onClick={({ key }) => handleUserMenuClick(key)}
        style={{ border: "none" }}
        items={[
          {
            key: "personalInfo",
            icon: (
              <UserOutlined
                style={{ color: "var(--color-brand-primary-active)" }}
              />
            ),
            label: "个人信息",
          },
          {
            key: "accountBilling",
            icon: (
              <CreditCardOutlined
                style={{ color: "var(--color-brand-primary-active)" }}
              />
            ),
            label: "账户与账单",
          },
          {
            key: "settings",
            icon: (
              <SettingOutlined
                style={{ color: "var(--color-brand-primary-active)" }}
              />
            ),
            label: "偏好设置",
          },
          {
            key: "helpCenter",
            icon: (
              <QuestionCircleOutlined
                style={{ color: "var(--color-brand-primary-active)" }}
              />
            ),
            label: "帮助中心",
          },
        ]}
      />

      <div
        style={{ fontSize: "14px", color: "#A1A1A1", padding: "12px 16px 8px" }}
      >
        创作者中心
      </div>
      <Menu
        mode="inline"
        onClick={({ key }) => handleUserMenuClick(key)}
        style={{ border: "none" }}
        items={[
          {
            key: "creatorData",
            icon: (
              <BarChartOutlined
                style={{ color: "var(--color-brand-primary-active)" }}
              />
            ),
            label: "数据概览",
          },
          {
            key: "creatorSkill",
            icon: (
              <AppstoreOutlined
                style={{ color: "var(--color-brand-primary-active)" }}
              />
            ),
            label: "我的skill",
          },
          {
            key: "creatorEarnings",
            icon: (
              <WalletOutlined
                style={{ color: "var(--color-brand-primary-active)" }}
              />
            ),
            label: "收益管理",
          },
        ]}
      />

      {/* 升级卡片 */}
      <div style={{ padding: "16px" }}>
        <div
          style={{
            background:
              "color-mix(in srgb, var(--color-brand-primary-lighter) 30%, transparent)",
            borderRadius: "12px",
            padding: "12px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div>
              <div
                style={{
                  color: "#7FABAB",
                  fontWeight: "bold",
                  fontSize: "18px",
                }}
              >
                COH03
              </div>
              <div style={{ fontSize: "12px", color: "#888" }}>
                {userInfo.planExpireDate} 到期
              </div>
            </div>
            <RainbowButton
              style={{
                boxShadow: "0 0 10px rgba(58, 193, 179, 0.3)",
                fontSize: "13px",
                height: "32px",
              }}
              onClick={() => setUpgradeModalVisible(true)}
            >
              升级
            </RainbowButton>
          </div>
          <div style={{ marginTop: "12px" }}>
            <Progress
              percent={(userInfo.quotaUsed / userInfo.quotaTotal) * 100}
              showInfo={false}
              strokeColor="#3ac1b3"
              trailColor="var(--v-creator-platform-bot-bubble-bg-color);"
            />
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "12px",
                color: "#888",
                marginTop: "4px",
              }}
            >
              <span
                style={{
                  color: "var(--color-brand-primary-active) !important",
                }}
              >
                {userInfo.quotaUsed} / {userInfo.quotaTotal}
              </span>
              <span>剩余 {userInfo.quotaRemaining}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 退出登录 */}
      <div className="divider" />
      <div style={{ padding: "0 16px" }}>
        <Button
          type="text"
          icon={<LogoutOutlined />}
          style={{ color: "#6F6F6F" }}
          onClick={() => {
            setUserMenuVisible(false);
            setIsLoggedIn(false);
            localStorage.clear();
            sessionStorage.clear();
            navigate("/login");
            message.success("已退出登录");
          }}
        >
          退出登录
        </Button>
      </div>
    </div>
  );

  return (
    <div className="conversation-drawer">
      {upgradeModalVisible && (
        <PricingModal handleShowModal={() => setUpgradeModalVisible(false)} />
      )}
      <Button
        className="conversation-button"
        type="text"
        shape="default"
        size="large"
        icon={<LeftOutlined style={{ color: "#33363F", fontSize: "16px" }} />}
        onClick={handleDrawerOpen}
      />
      {/* 左侧抽屉 */}
      <Drawer
        title={
          <div className="drawer-title">
            <img
              src={defaultLogo}
              alt="Logo"
              style={{
                width: 35,
                height: 35,
                cursor: "pointer",
                marginRight: 8,
              }}
            />
            <span>Ones</span>
          </div>
        }
        placement="left"
        open={drawerVisible}
        closable={false}
        onClose={() => {
          setDrawerVisible(false);
          setSelectedId(null);
          setEditingId(null);
          setPopoverVisible(null);
        }}
        width={300}
        styles={{
          mask: {
            backgroundColor: "rgba(255, 255, 255, 0.2)",
            backdropFilter: "blur(8px)",
            WebkitBackdropFilter: "blur(8px)",
          },
          body: {
            overflow: "hidden",
            padding: "24px",
            height: "100%",
            display: "flex",
            flexDirection: "column",
          },
        }}
        style={{
          backgroundColor: "var( --color-brand-primary-lightest) ",
          color: "var(--color-text-heading)",
          overflow: "hidden",
        }}
      >
        <div
          ref={listRef}
          style={{
            height: "100%",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          {/* 顶部功能栏（固定） */}
          <div
            style={{
              flexShrink: 0,
              display: "flex",
              flexDirection: "column",
              gap: 12,
              marginBottom: 0,
            }}
          >
            <div onClick={handleNewChat} style={{ cursor: "pointer" }}>
              <FormOutlined style={{ fontSize: "16px" }} />
              <span style={{ fontSize: "15px", marginLeft: "10px" }}>
                新的对话
              </span>
            </div>
            <div onClick={handleHistoryPage} style={{ cursor: "pointer" }}>
              <SearchOutlined style={{ fontSize: "18px" }} />
              <span style={{ fontSize: "15px", marginLeft: "10px" }}>
                查找对话记录
              </span>
            </div>
            <div className="divider" />
          </div>

          <div
            style={{
              flexShrink: 0,
              fontSize: "15px",
              color: "#A1A1A1",
              padding: "5px 12px",
            }}
          >
            你的对话
          </div>

          {/* 对话列表（可滚动，滚动到底加载更多） */}
          <div
            ref={scrollContainerRef}
            onScroll={handleScroll}
            style={{
              flex: 1,
              overflowY: "auto",
              overflowX: "hidden",
              paddingRight: "4px",
            }}
          >
            <List
              loading={loading}
              dataSource={filteredList}
              renderItem={(item) => renderListItem(item)}
              locale={{ emptyText: "暂无对话" }}
              style={{
                padding: 0,
                margin: 0,
                transition: "all 0.2s ease",
              }}
            />
          </div>

          {/* 底部用户模块 */}
          {isLoggedIn && (
            <div
              style={{
                flexShrink: 0,
                paddingTop: "16px",
              }}
            >
              <div className="divider" />
              <Popover
                content={<UserCenterMenu />}
                trigger="click"
                placement="topRight"
                open={userMenuVisible}
                onOpenChange={setUserMenuVisible}
                overlayClassName="dark-menu-popover"
                arrow={false}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    cursor: "pointer",
                    padding: "8px",
                  }}
                >
                  <Avatar src={userInfo.avatar} size={40} />
                  <div>
                    <div
                      style={{
                        color: "var(--color-text-heading)",
                      }}
                    >
                      {userInfo.username}
                    </div>
                    <div style={{ fontSize: "12px", color: "#A1A1A1" }}>
                      {userInfo.plan}
                    </div>
                  </div>
                </div>
              </Popover>
            </div>
          )}
        </div>
      </Drawer>

      {/* 搜索弹窗（屏幕正中间） */}
      <Modal
        open={searchModalVisible}
        onCancel={handleCloseSearchModal}
        footer={null}
        centered
        width={850}
        style={{ borderRadius: "20px", padding: "10px", height: "80%" }}
        closeIcon={
          <CloseOutlined
            style={{
              fontSize: "24px",
              color: "var(--color-text-heading)",
              padding: "8px",
            }}
          />
        }
      >
        {/* 搜索框 */}
        <div style={{ marginBottom: "24px", marginRight: "30px" }}>
          <Input
            ref={searchInputRef}
            placeholder="Search chats.."
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            prefix={
              <SearchOutlined
                style={{ fontSize: "24px", color: "var(--color-text-heading)" }}
              />
            }
            style={{
              fontSize: "24px",
              height: "40px",
              border: "none",
              borderBottom: "1px solid #e0e0e0",
              borderRadius: 0,
              backgroundColor: "transparent",
              color: "var(--color-text-heading)",
            }}
          />
        </div>

        {/* 对话列表 */}
        <div>
          <span
            style={{
              fontSize: "16px",
              color: "var(--color-text-heading)",
              marginBottom: "12px",
              display: "block",
              marginLeft: "13px",
            }}
          >
            Today
          </span>
          <List
            dataSource={searchFilteredList}
            renderItem={renderSearchListItem}
            style={{ padding: 0, margin: 0 }}
          />
        </div>
      </Modal>
    </div>
  );
};

export default TwoLevelSidebar;
