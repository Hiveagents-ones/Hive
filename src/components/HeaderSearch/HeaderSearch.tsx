import { useState, useEffect } from "react";
import { Input, Badge, Avatar as AvataAnt, notification } from "antd";
import {
  SearchOutlined,
  BellOutlined,
  ClockCircleOutlined,
} from "@ant-design/icons";
import { Header, AnimatedThemeToggler, Avatar } from "../../components";
import { useNavigate } from "react-router-dom";
import type { Message, Requirement } from "@/components";
import { userApi } from "@/api";
import "./HeaderSearch.css"; // 自定义样式文件

export interface HeaderSearchProps {}
export function HeaderSearch({}: HeaderSearchProps) {
  // const { headerHidden } = useAppContext();
  const navigate = useNavigate();
  const [api, contextHolder] = notification.useNotification();
  const [searchText, setSearchText] = useState("");
  const { messages = [], requirements = [] } = {} as {
    messages?: Message[];
    requirements?: Requirement[];
  };

  // 获取用户头像和昵称
  const [avatarSrc, setAvatarSrc] = useState<string | undefined>(undefined);
  const [avatarFallback, setAvatarFallback] = useState("U");
  useEffect(() => {
    const storedProfile = userApi.getStoredUserProfile();
    if (storedProfile) {
      setAvatarSrc(storedProfile.avatar || undefined);
      setAvatarFallback(storedProfile.nickname || storedProfile.username || "U");
    }
  }, []);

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
            <Avatar
              src={avatarSrc}
              fallback={avatarFallback}
              onClick={() => console.log("Avatar clicked")}
            />
          </>
        }
      />
    </div>
  );
}

export default HeaderSearch;
