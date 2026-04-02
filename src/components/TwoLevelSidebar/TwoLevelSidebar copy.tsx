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
  RollbackOutlined,
} from "@ant-design/icons";
import logoDay from "../../assets/logo-day.png";
import logoNight from "../../assets/logo-night.png";
import "./TwoLevelSidebar.css";

// 对话项类型（新增isPinned字段用于置顶标记）
export interface ConversationItem {
  id: string;
  title: string;
  time: string;
  points: number;
  status: "工作中" | "已完成" | "等待中" | "报错";
  progress?: number;
  isPinned?: boolean; // 新增：是否置顶
}

export const TwoLevelSidebar: React.FC = () => {
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const hoverTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [isDark, setIsDark] = useState(false);
  const defaultLogo = isDark ? logoNight : logoDay;

  // 新增：搜索弹窗状态
  const [searchModalVisible, setSearchModalVisible] = useState(false);
  const searchInputRef = useRef<InputRef>(null);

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
  };

  // 打开搜索弹窗
  const handleHistoryPage = () => {
    setSearchModalVisible(true);
    setSearchValue("");
    // setDrawerVisible(false);
  };

  // 关闭搜索弹窗
  const handleCloseSearchModal = () => {
    setSearchModalVisible(false);
    setSearchValue("");
  };

  // 新建对话（弹窗内）
  const handleNewChatInModal = () => {
    handleCloseSearchModal();
    handleNewChat();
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
  };

  // 操作菜单（绑定点击事件）
  const actionMenu = (item: ConversationItem) => (
    <Menu
      onClick={({ key }) => {
        if (key === "rename") handleRename(item);
        if (key === "pin") handlePin(item);
        if (key === "delete") {
          setConversationList((prev) => prev.filter((i) => i.id !== item.id));
          message.success("已删除");
        }
      }}
    >
      <Menu.Item key="rename" icon={<EditOutlined />}>
        重命名
      </Menu.Item>
      <Menu.Item key="pin" icon={<PushpinOutlined />}>
        {item.isPinned ? "取消置顶" : "置顶该项目"}
      </Menu.Item>
      <Menu.Item key="delete" icon={<DeleteOutlined />} danger>
        删除
      </Menu.Item>
    </Menu>
  );

  // 列表项右侧三点按钮
  const renderAction = (item: ConversationItem) => (
    <Popover content={actionMenu(item)} trigger="click" placement="bottomLeft">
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
  const GreenCard = ({ item }: { item: ConversationItem }) => (
    <div
      style={{
        color: "#333",
        fontSize: "11px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", marginTop: "4px" }}>
        <Progress
          percent={item.progress || 20}
          showInfo={false}
          strokeColor="#00c853"
          trailColor="#e5e5e5"
          style={{ flex: 1, marginRight: "8px" }}
        />
        <span>{item.progress || 20}%</span>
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

  // 列表项渲染（新增编辑状态判断）
  const renderListItem = (item: ConversationItem, index: number) => {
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

  // 搜索弹窗列表项渲染
  const renderSearchListItem = (item: ConversationItem) => {
    const isSelected = selectedId === item.id;
    return (
      <List.Item
        key={item.id}
        style={{
          padding: "12px 16px",
          cursor: "pointer",
          backgroundColor: isSelected ? "#f0f0f0" : "transparent",
          borderRadius: "12px",
          marginBottom: "4px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
        onClick={() => {
          setSelectedId(item.id);
          // 这里可添加选中对话的逻辑
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div
            style={{
              width: "16px",
              height: "16px",
              borderRadius: "50%",
              border: "2px solid #666",
            }}
          />
          <span style={{ fontSize: "18px", color: "#333" }}>{item.title}</span>
        </div>
        {isSelected && (
          <RollbackOutlined style={{ fontSize: "18px", color: "#999" }} />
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
            <div onClick={handleNewChat}>
              <FormOutlined style={{ fontSize: "16px" }} />
              <span style={{ fontSize: "15px", marginLeft: "10px" }}>
                新的对话
              </span>
            </div>
            <div onClick={handleHistoryPage}>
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
              renderItem={(item, index) => renderListItem(item, index)}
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
        width={600}
        style={{ borderRadius: "20px" }}
        bodyStyle={{
          padding: "32px",
          borderRadius: "20px",
          backgroundColor: "#f9f9f9",
        }}
        closeIcon={
          <CloseOutlined
            style={{ fontSize: "24px", color: "#999", padding: "8px" }}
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
            prefix={<SearchOutlined style={{ fontSize: "24px", color: "#333" }} />}
            style={{
              fontSize: "24px",
              height: "48px",
              border: "none",
              borderBottom: "1px solid #e0e0e0",
              borderRadius: 0,
              backgroundColor: "transparent",
            }}
          />
        </div>

        {/* 新建对话 */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            padding: "12px 0",
            cursor: "pointer",
            marginBottom: "24px",
          }}
          onClick={handleNewChatInModal}
        >
          <FormOutlined style={{ fontSize: "20px", color: "#333" }} />
          <span style={{ fontSize: "20px", color: "#333", fontWeight: "500" }}>
            New chat
          </span>
        </div>

        {/* 对话列表 */}
        <div>
          <span style={{ fontSize: "16px", color: "#999", marginBottom: "12px", display: "block" }}>
            Today
          </span>
          <List
            dataSource={searchFilteredList}
            renderItem={renderSearchListItem}
            style={{ padding: 0, margin: 0 }}
          />
        </div>
      </Modal>

      <style>
        {`
          @keyframes fadeIn {
            from {
              opacity: 0;
              transform: translateY(-10px);
            }
            to {
              opacity: 1;
              transform: translateY(0);
            }
          }
        `}
      </style>
    </div>
  );
};

export default TwoLevelSidebar;