import { Button } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import skillWorkbenchHeaderIcon from "@/assets/skillWorkbench_header_icon.png";
import styles from "./SkillHeader.module.css";

interface SkillHeaderProps {
  title?: string;
  tag?: string;
}

const SkillHeader = ({ title = "Skill 工作台", tag = "草稿模式" }: SkillHeaderProps) => {
  const navigate = useNavigate();

  return (
    <div className={styles.skillHeader}>
      <div className={styles.headerLeft}>
        <Button
          className={styles.backBtn}
          type="text"
          onClick={() => navigate("/creatorPlatform")}
        >
          <ArrowLeftOutlined className={styles.backIcon} />
          <span className={styles.backText}>返回对话</span>
        </Button>
        <div className={styles.headerDivider} />
        <div className={styles.headerTitleArea}>
          <img
            className={styles.headerTitleIcon}
            src={skillWorkbenchHeaderIcon}
            alt=""
          />
          <span className={styles.headerTitleText}>{title}</span>
          <span className={styles.headerTag}>{tag}</span>
        </div>
      </div>
    </div>
  );
};

export default SkillHeader;
