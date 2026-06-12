import { useState, useMemo } from "react";
import { Input, Badge, Avatar as AvataAnt, Popover } from "antd";
import {
  SearchOutlined,
  BellOutlined,
  ClockCircleOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { Header } from "../Header";
import { AnimatedThemeToggler } from "../AnimatedThemeToggler";
import { Avatar } from "../Avatar";
import { RainbowButton } from "../RainbowButton";
import { NotificationPanel } from "../NotificationPanel";
import { useNavigate } from "react-router-dom";
import { authApi } from "@/api";

// Lightweight local types — V1 RequirementsLayout module has been removed.
type Message = { id: string; role: string; content: string; createdAt: number };
type Requirement = { id: string; content: string; type: string; isImplicit: boolean };
import LoginPage from "@/pages/LoginPage/LoginPage";
import "./HeaderSearch.css";
import { useUserProfile } from "@/hooks/useUserProfile";
import { useNotifications } from "@/hooks/useNotifications";

export type HeaderSearchProps = Record<string, never>;
export function HeaderSearch(_props: HeaderSearchProps) {
  const navigate = useNavigate();
  const userInfo = useUserProfile();
  const {
    notifications,
    unreadCount,
    loading: notifLoading,
    markAsRead,
    markAllAsRead,
    deleteNotification,
  } = useNotifications();
  const [searchText, setSearchText] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const { messages = [], requirements = [] } = {} as {
    messages?: Message[];
    requirements?: Requirement[];
  };

  // Login state and modal
  const [localLoggedIn, setLocalLoggedIn] = useState(() => authApi.isAuthenticated());
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  // 全局 401 弹窗的新用户登录路径走 navigate 不刷新页面（老用户走
  // window.location.reload，见 App.tsx handleLoginSuccess），本地
  // localLoggedIn 会停留在未登录。登录成功后 updateProfile 必派发
  // user:update（useUserProfile 已监听 → userInfo 更新触发重渲染），
  // 派生时叠加 userInfo + token 校验即可覆盖该路径。
  const isLoggedIn = localLoggedIn || (!!userInfo && authApi.isAuthenticated());

  const avatarSrc = useMemo<string | undefined>(
    () => (userInfo?.avatar || undefined),
    [userInfo],
  );
  const avatarFallback = useMemo(
    () => (userInfo?.nickname || userInfo?.username || "U"),
    [userInfo],
  );

  const isMonitoringPage = location.pathname.startsWith("/workSpace");

  const onSearch = (value: string) => {
    console.log("搜索内容:", value);
  };

  const onToHistory = () => {
    navigate("/overviewHistory", {
      state: { messages, requirements },
    });
  };

  const onToHome = () => {
    navigate("/");
  };
  return (
    <>
      <div className="header-wrapper">
        <Header
          onLogoClick={onToHome}
          hidden={isMonitoringPage}
          right={
            <>
              <Input
                placeholder="输入搜索的内容"
                allowClear
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                onPressEnter={() => onSearch(searchText)}
                className="app-search"
                suffix={
                  <SearchOutlined
                    style={{ fontSize: "25px", color: "#d9d9d9" }}
                  />
                }
              />
              <ClockCircleOutlined
                style={{ fontSize: "25px", color: "var(--color-icon-primary)" }}
                onClick={onToHistory}
              />
              <AnimatedThemeToggler />

              <Popover
                content={
                  <NotificationPanel
                    notifications={notifications}
                    unreadCount={unreadCount}
                    loading={notifLoading}
                    onMarkAsRead={markAsRead}
                    onMarkAllAsRead={markAllAsRead}
                    onDelete={deleteNotification}
                    onClose={() => setNotifOpen(false)}
                  />
                }
                trigger="click"
                open={notifOpen}
                onOpenChange={setNotifOpen}
                placement="bottomRight"
                arrow={false}
              >
                <Badge count={unreadCount} size="small" offset={[-4, 4]}>
                  <AvataAnt
                    size={43}
                    icon={<BellOutlined />}
                    style={{ cursor: "pointer" }}
                  />
                </Badge>
              </Popover>

              {isLoggedIn ? (
                <Avatar
                  src={avatarSrc}
                  fallback={avatarFallback}
                  onClick={() => console.log("Avatar clicked")}
                />
              ) : (
                <RainbowButton
                  onClick={() => setLoginModalOpen(true)}
                  className="header-login-btn"
                >
                  <UserOutlined style={{ marginRight: 6 }} />
                  登录
                </RainbowButton>
              )}
            </>
          }
        />
      </div>

      <LoginPage
        open={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
        onLoginSuccess={(isNewUser) => {
          setLoginModalOpen(false);
          setLocalLoggedIn(true);
          if (isNewUser) {
            navigate("/", { state: { is_new_user: true } });
          }
        }}
      />
    </>
  );
}

export default HeaderSearch;
