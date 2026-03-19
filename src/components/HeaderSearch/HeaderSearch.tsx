import { useState, useMemo } from "react";
import { Input, Badge, Avatar as AvataAnt, notification } from "antd";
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
import { useNavigate } from "react-router-dom";
import type { Message, Requirement } from "../RequirementsLayout";
import { authApi } from "@/api";
import LoginPage from "@/pages/LoginPage/LoginPage";
import "./HeaderSearch.css"; // 自定义样式文件
import { useUserProfile } from "@/hooks/useUserProfile";

export type HeaderSearchProps = Record<string, never>;
export function HeaderSearch(_props: HeaderSearchProps) {
  // const { headerHidden } = useAppContext();
  const navigate = useNavigate();
  const userInfo = useUserProfile();
  const [api, contextHolder] = notification.useNotification();
  const [searchText, setSearchText] = useState("");
  const { messages = [], requirements = [] } = {} as {
    messages?: Message[];
    requirements?: Requirement[];
  };

  // 登录状态和弹窗
  const [isLoggedIn, setIsLoggedIn] = useState(() => authApi.isAuthenticated());
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  // 从 userInfo 派生头像信息（避免在 effect 中调用 setState）
  const avatarSrc = useMemo<string | undefined>(
    () => (userInfo?.avatar || undefined),
    [userInfo],
  );
  const avatarFallback = useMemo(
    () => (userInfo?.nickname || userInfo?.username || "U"),
    [userInfo],
  );

  const isMonitoringPage = location.pathname === "/monitoring";
  //消息提示弹框
  const openNotification = () => {
    api.open({
      message: (
        <div style={{ color: "var( --color-text-heading)" }}>
          Notification Title
        </div>
      ),
      description: (
        <div style={{ color: "var( --color-text-heading)" }}>
          This is the content of the notification. This is the content of the
          notification. This is the content of the notification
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
      <div
        // className={`header-wrapper ${
        //   shouldFadeHeader ? "header-wrapper--hidden" : ""
        // }`}
        className="header-wrapper"
      >
        {contextHolder}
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

              <Badge dot={true}>
                <AvataAnt
                  size={43}
                  icon={<BellOutlined />}
                  onClick={openNotification}
                />
              </Badge>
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

      {/* 登录弹窗 - 放在 header-wrapper 外部避免影响布局 */}
      <LoginPage
        open={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
        onLoginSuccess={(isNewUser) => {
          setLoginModalOpen(false);
          setIsLoggedIn(true);
          if (isNewUser) {
            navigate("/", { state: { is_new_user: true } });
          }
        }}
      />
    </>
  );
}

export default HeaderSearch;
