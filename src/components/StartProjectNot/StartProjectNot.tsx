import { useNavigate, useLocation } from "react-router-dom";
import { Button } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";
import type { Message, Requirement } from "../RequirementsLayout";
import type { RoleSuggestion } from "@/api";
import "./StartProjectNot.css";

export interface StartProjectNotProps {
  className?: string;
  requirements: Requirement[];
  // Kept for backward compatibility with TeamBuildingPage; never invoked
  // because the recommendation flow has moved to the in-stream estimator
  // on the home page.
  onComplete: (suggestions: RoleSuggestion[], projectId: number) => void;
}

/**
 * StartProjectNot - 已废弃的团队推荐页占位符
 *
 * 旧版本会调用后端的 Agent 推荐接口拉取角色卡片并在此页展示。
 * 现在团队推荐由主页消息流中的 estimator 在用户首次发送消息时触发，
 * 此组件已不再有数据来源，仅保留路由占位以避免破坏 `/team` 链接。
 */
export function StartProjectNot(_props: StartProjectNotProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const { messages = [], requirements = [] } = (location.state || {}) as {
    messages?: Message[];
    requirements?: Requirement[];
  };

  const goHome = () => {
    navigate("/", {
      state: { messages, requirements },
    });
  };

  return (
    <div
      className="StartProject-layout"
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        minHeight: "400px",
        padding: "32px",
      }}
    >
      <h2 className="StartProject-layout__Project" style={{ marginBottom: 24 }}>
        团队推荐已迁移
      </h2>
      <p
        style={{
          color: "var(--color-text-secondary)",
          fontSize: 16,
          textAlign: "center",
          maxWidth: 480,
          marginBottom: 32,
        }}
      >
        请回到首页，发送一条消息后系统会自动为您推荐合适的 Agent 团队。
      </p>
      <Button type="primary" icon={<ArrowLeftOutlined />} onClick={goHome}>
        返回首页
      </Button>
    </div>
  );
}

export default StartProjectNot;
