import React, { useState, useRef, useEffect } from "react";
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
} from "antd";
import type { InputRef } from "antd";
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
} from "@ant-design/icons";
// 如果用React Router，取消下面注释
import { useNavigate, useLocation } from "react-router-dom";
import logoDay from "../../assets/logo-day.png";
import logoNight from "../../assets/logo-night.png";
import type { Message, Requirement } from "../../components";
import "./TwoLevelSidebar.css";

// 对话项类型
export interface ConversationItem {
  id: string;
  title: string;
  time: string;
  points: number;
  status: "工作中" | "已完成" | "等待中" | "报错";
  progress?: number;
  isPinned?: boolean; // 是否置顶
}

// 状态对应路由映射（可根据你的实际路由修改）
const STATUS_ROUTE_MAP: Record<ConversationItem["status"], string> = {
  工作中: "/monitoring",
  已完成: "/completed",
  等待中: "/pending",
  报错: "/error",
};

export const TwoLevelSidebar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    messages = [],
    requirements = [],
    // conversationId,
  } = (location.state || {}) as {
    messages?: Message[];
    requirements?: Requirement[];
    // conversationId?: number;
  };

  const [drawerVisible, setDrawerVisible] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const hoverTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [isDark, setIsDark] = useState(false);
  const [projectId] = useState<number | null>(null);
  const defaultLogo = isDark ? logoNight : logoDay;
  // 搜索弹窗状态
  const [searchModalVisible, setSearchModalVisible] = useState(false);
  const searchInputRef = useRef<InputRef>(null);
  const [popoverVisible, setPopoverVisible] = useState<string | null>(null);
  // 对话列表状态（用于修改名称、置顶）
  const [conversationList, setConversationList] = useState<ConversationItem[]>([
    {
      id: "1",
      title: "公司主页设计建议",
      time: "5mins",
      points: 12,
      status: "工作中",
      progress: 20,
      isPinned: false,
    },
    {
      id: "2",
      title: "公司主页设计建议",
      time: "5mins",
      points: 12,
      status: "已完成",
      progress: 100,
      isPinned: false,
    },
    {
      id: "3",
      title: "公司主页设计建议",
      time: "5mins",
      points: 12,
      status: "等待中",
      progress: 50,
      isPinned: false,
    },
    {
      id: "4",
      title: "公司主页设计建议",
      time: "5mins",
      points: 12,
      status: "报错",
      progress: 0,
      isPinned: false,
    },
    {
      id: "5",
      title: "俄语单词翻译",
      time: "3mins",
      points: 8,
      status: "已完成",
      progress: 100,
      isPinned: false,
    },
    {
      id: "6",
      title: "免费用户体验优化",
      time: "10mins",
      points: 20,
      status: "工作中",
      progress: 20,
      isPinned: false,
    },
    {
      id: "7",
      title: "PR模版建议",
      time: "7mins",
      points: 15,
      status: "报错",
      progress: 0,
      isPinned: false,
    },
  ]);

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

  // 过滤对话列表（置顶项优先展示）
  const filteredList = conversationList
    .filter((item) =>
      item.title.toLowerCase().includes(searchValue.toLowerCase()),
    )
    .sort((a, b) => (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0)); // 置顶项排前面

  // 搜索弹窗过滤列表
  const searchFilteredList = conversationList.filter((item) =>
    item.title.toLowerCase().includes(searchValue.toLowerCase()),
  );

  // 打开抽屉
  const handleDrawerOpen = () => {
    setDrawerVisible(true);
  };

  // 关闭抽屉
  const handleNewChat = () => {
    setDrawerVisible(false);
    setSelectedId(null);
    setHoveredId(null);
    setEditingId(null);
    setPopoverVisible(null); // 关闭所有Popover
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

  // 处理鼠标进入事件（带延迟防抖动）
  const handleMouseEnter = (id: string) => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
    }

    hoverTimerRef.current = setTimeout(() => {
      setHoveredId(id);
      setSelectedId(id);
    }, 50);
  };

  // 处理鼠标离开事件
  const handleMouseLeave = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
    }
    setHoveredId(null);
    setSelectedId(null);
  };

  //重命名处理
  const handleRename = (item: ConversationItem) => {
    setEditingId(item.id);
    setEditValue(item.title);
    setPopoverVisible(null); // 🔴 关键：点击重命名时，关闭Popover弹框
  };

  //保存重命名（失焦/回车触发）
  const handleSaveRename = () => {
    if (!editingId || !editValue.trim()) {
      setEditingId(null);
      return;
    }

    setConversationList((prev) =>
      prev.map((item) =>
        item.id === editingId ? { ...item, title: editValue.trim() } : item,
      ),
    );
    setEditingId(null);
    message.success("名称已保存");
  };

  // 置顶处理
  const handlePin = (item: ConversationItem) => {
    setConversationList((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, isPinned: !i.isPinned } : i)),
    );
    message.success(item.isPinned ? "已取消置顶" : "已置顶");
    setPopoverVisible(null); // 🔴 点击置顶时，也关闭Popover弹框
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
      onClick={({ key }) => {
        if (key === "rename") handleRename(item);
        if (key === "pin") handlePin(item);
        if (key === "delete") {
          setConversationList((prev) => prev.filter((i) => i.id !== item.id));
          message.success("已删除");
          setPopoverVisible(null); // 🔴 点击删除时，也关闭Popover弹框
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
      //  classNames={{ root: "dark-menu-popover" }}
      overlayClassName="dark-menu-popover"
      arrow={false} // 去掉箭头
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
            color:
              item.status === "工作中"
                ? "#1890ff"
                : item.status === "已完成"
                  ? "#52c41a"
                  : item.status === "等待中"
                    ? "#faad14"
                    : "#FF5158",
          }}
        />
      </Button>
    </Popover>
  );

  // 绿色卡片组件
  const GreenCard = ({ item }: { item: ConversationItem }) => {
    const handleCardClick = () => {
      setSelectedId(item.id);
      // 关闭搜索弹窗
      handleCloseSearchModal();
      //根据状态跳转到对应页面
      const targetRoute = STATUS_ROUTE_MAP[item.status];
      console.log(`跳转到${item.status}对应页面: ${targetRoute}`);
      navigate(`/monitoring/${item.id}`, {
        state: {
          messages,
          requirements,
          projectId,
          executionRoundId: item.id,
        },
      });
    };
    return (
      <div
        style={{
          color: "#333",
          fontSize: "11px",
        }}
        onClick={handleCardClick}
      >
        <div
          style={{ display: "flex", alignItems: "center", marginTop: "4px" }}
        >
          <Progress
            percent={item.progress || 20}
            showInfo={false}
            strokeColor="var(--color-brand-primary)"
            trailColor="var(--color-brand-primary-lightest)"
            style={{ flex: 1, marginRight: "8px" }}
          />
          <span style={{ color: "var(--color-text-heading)" }}>
            {item.progress || 20}%
          </span>
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            marginBottom: "8px",
            color: "var(--color-text-heading)",
          }}
        >
          <span style={{ fontWeight: "bold" }}>用时: {item.time}</span>
          <span style={{ fontWeight: "bold" }}>已用积分: {item.points}</span>
          <span>
            状态:
            <span
              style={{
                fontWeight: "bold",
                color:
                  item.status === "工作中"
                    ? "#1890ff"
                    : item.status === "已完成"
                      ? "#52c41a"
                      : item.status === "等待中"
                        ? "#faad14"
                        : "#FF5158",
              }}
            >
              {item.status}
            </span>
          </span>
        </div>
      </div>
    );
  };

  // 列表项渲染（新增编辑状态判断）
  const renderListItem = (item: ConversationItem) => {
    const isHovered = hoveredId === item.id;
    const isSelected = selectedId === item.id;
    const isEditing = editingId === item.id;

    return (
      <div
        key={item.id}
        className="render-list"
        style={{
          backgroundColor: isHovered
            ? "color-mix(in srgb, var(--color-brand-primary-lighter) 30%, transparent)"
            : "transparent",
        }}
        onMouseLeave={handleMouseLeave}
      >
        <div
          onMouseEnter={() => handleMouseEnter(item.id)}
          className="render-item"
        >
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
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                {item.title}
              </div>
            )}
          </List.Item>
        </div>

        {/* 悬浮时展开的卡片 */}
        {isSelected && <GreenCard item={item} />}
      </div>
    );
  };

  // 搜索弹窗列表项点击事件，实现按状态跳转
  const renderSearchListItem = (item: ConversationItem) => {
    const isSelected = selectedId === item.id;

    // 点击列表项的处理函数
    const handleItemClick = () => {
      setSelectedId(item.id);
      // 关闭搜索弹窗
      handleCloseSearchModal();
      //根据状态跳转到对应页面
      const targetRoute = STATUS_ROUTE_MAP[item.status];
      console.log(`跳转到${item.status}对应页面: ${targetRoute}`);
      navigate(`/monitoring/${item.id}`, {
        state: {
          messages,
          requirements,
          projectId,
          executionRoundId: item.id,
        },
      });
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
              width: "16px",
              height: "16px",
              borderRadius: "50%",
              border: "2px solid var(--color-text-heading)",
            }}
          />
          <span
            style={{ fontSize: "16px", color: "var(--color-text-heading)" }}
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

  return (
    <div className="conversation-drawer">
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
          setHoveredId(null);
          setEditingId(null);
          setPopoverVisible(null); // 关闭所有Popover
        }}
        width={300}
        style={{
          backgroundColor:
            " color-mix(in srgb, var( --color-brand-primary-lightest) 85%, transparent) ",
          color: "var(--color-text-heading)",
          overflow: "hidden",
        }}
      >
        <div
          ref={listRef}
          style={{
            height: "100%",
            overflow: "hidden",
          }}
        >
          {/* 顶部功能栏 */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 16,
              marginBottom: 24,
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
            style={{ fontSize: "15px", color: "#A1A1A1", padding: "5px 12px" }}
          >
            你的对话
          </div>

          {/* 对话列表 */}
          <div
            style={{
              height: "calc(100vh - 240px)",
              overflowY: "auto",
              overflowX: "hidden",
              paddingRight: "4px",
            }}
          >
            <List
              dataSource={filteredList}
              renderItem={(item) => renderListItem(item)}
              style={{
                padding: 0,
                margin: 0,
                transition: "all 0.2s ease",
              }}
            />
          </div>
        </div>
      </Drawer>

      {/* 搜索弹窗（屏幕正中间） */}
      <Modal
        open={searchModalVisible}
        onCancel={handleCloseSearchModal}
        footer={null}
        centered
        width={620}
        style={{ borderRadius: "20px" }}
        styles={{ body: { padding: "32px", borderRadius: "20px" } }}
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
        <div style={{ marginBottom: "24px" }}>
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
