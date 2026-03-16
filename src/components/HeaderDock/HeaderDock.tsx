import { useCallback, useEffect, useState } from "react";
import {
  SettingOutlined,
  HomeOutlined,
  ClockCircleOutlined,
} from "@ant-design/icons";
import { ChevronRight, ChevronLeft } from "lucide-react";
import { Dock, DockIcon } from "../Dock";
import { AnimatedThemeToggler } from "../AnimatedThemeToggler";
import { Avatar } from "../Avatar";
import { DockIconButton } from "../DockIconButton";
import { useNavigate, useLocation } from "react-router-dom";
import type { Message, Requirement } from "../RequirementsLayout";
import { userApi } from "@/api";
import "./HeaderDock.css"; // 自定义样式文件

export interface HeaderDockProps {
  /** 拖拽约束容器 */
  dragContainer?: React.RefObject<HTMLElement | null>;
}
export function HeaderDock({ dragContainer }: HeaderDockProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const getDragConstraints = () => {
    return dragContainer; // 直接返回 ref 对象
  };

  // 获取用户头像和昵称
  const [avatarSrc, setAvatarSrc] = useState<string | undefined>(undefined);
  const [avatarFallback, setAvatarFallback] = useState("U");
  useEffect(() => {
    const storedProfile = userApi.getStoredUserProfile();
    if (storedProfile) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAvatarSrc(storedProfile.avatar || undefined);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAvatarFallback(storedProfile.nickname || storedProfile.username || "U");
    }
  }, []);

  const { messages = [], requirements = [] } = {} as {
    messages?: Message[];
    requirements?: Requirement[];
  };
  const handHome = useCallback(() => {
    if (location && location.pathname == "/") {
      return;
    } else {
      navigate("/", {
        state: { messages, requirements },
      });
    }
  }, [navigate, messages, requirements]);
  const handleOverview = useCallback(() => {
    navigate("/overviewHistory", {
      state: { messages, requirements },
    });
  }, [navigate, messages, requirements]);
  return (
    <Dock
      className="app-dock"
      draggable
      dragConstraints={getDragConstraints()} // 传入 ref 对象
      collapsible
      defaultCollapsed
      collapsedIcon={<Avatar src={avatarSrc} fallback={avatarFallback} />}
      expandIcon={<ChevronRight size={18} />}
      collapseIcon={<ChevronLeft size={18} />}
      initialPosition={{ x: 20, y: 20 }}
      iconSize={40}
      iconMagnification={52}
      iconDistance={100}
    >
      <DockIcon>
        <Avatar src={avatarSrc} fallback={avatarFallback} className="dock-avatar" />
      </DockIcon>
      <DockIcon>
        <DockIconButton aria-label="Settings">
          <SettingOutlined />
        </DockIconButton>
      </DockIcon>
      <DockIcon>
        <DockIconButton aria-label="History" onClick={() => handleOverview()}>
          <ClockCircleOutlined />
        </DockIconButton>
      </DockIcon>

      <DockIcon>
        <DockIconButton aria-label="History" onClick={() => handHome()}>
          <HomeOutlined />
        </DockIconButton>
      </DockIcon>

      <DockIcon>
        <AnimatedThemeToggler />
      </DockIcon>
    </Dock>
  );
}

export default HeaderDock;
