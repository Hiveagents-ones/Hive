import React, { useState } from "react";
import { CloseOutlined, InfoCircleOutlined } from "@ant-design/icons";
import styles from "./CustomAlert.module.css";
export const CustomAlert: React.FC = () => {
  const [visible, setVisible] = useState(true);

  if (!visible) return null;

  return (
    <div className={styles.tooltipModel}>
      {/* 关闭按钮 */}
      <CloseOutlined
        className={styles.tooltipIconButton}
        onClick={() => setVisible(false)}
      />

      {/* 提示图标 */}
      <div className={styles.tooltipIcon}>
        <InfoCircleOutlined style={{ color: "#FFFFFF", fontSize: "20px" }} />
      </div>

      {/* 提示文本 */}
      <div style={{ display: "flex", flexDirection: "column" }}>
        <span
          style={{
            fontSize: "18px",
            fontWeight: "bold",
            color: "var(--color-brand-primary-active)",
            marginBottom: "4px",
          }}
        >
          提示
        </span>
        <span
          style={{
            fontSize: "16px",
            color: "var(--color-text-link)",
          }}
        >
          该功能研发中，请使用手机或邮箱验证码登录。
        </span>
      </div>
    </div>
  );
};

export default CustomAlert;
