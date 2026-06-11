import React from "react";
import { Modal, Button } from "antd";
import { useNavigate } from "react-router-dom";
import styles from "./CreatorWelcomeModal.module.css";

interface CreatorWelcomeModalProps {
  visible: boolean;
  onCancel: () => void;
}
const CreatorWelcomeModal: React.FC<CreatorWelcomeModalProps> = ({
  visible,
  onCancel,
}) => {
  const navigate = useNavigate();

  // 关闭弹窗并跳回【用户角色 - 个人信息页】
  const goBackToUserProfile = () => {
    onCancel();
    navigate("/ProfileCenter", {
      state: { activeTab: "personalInfo" },
      replace: true,
    });
  };

  return (
    <Modal
      open={visible}
      footer={null}
      centered
      width={640}
      onCancel={onCancel}
      // 禁止点击空白关闭
      maskClosable={false}
      styles={{
        mask: {
          backdropFilter: "blur(6px)",
          WebkitBackdropFilter: "blur(6px)",
        },
        content: {
          backgroundColor:
            "color-mix(in srgb, var(--v-skill-workbench-sidebar-bg-color) 85%, transparent)",
          borderRadius: 16,
          border:
            "1px solid color-mix(in srgb, var(--color-nav-item-bg-active) 30%, transparent)",
          boxShadow: "0 0 20px rgba(0,0,0,0.3)",
          color: "#fff",
        },
      }}
      closeIcon={<div className={styles.closeIcon} />}
    >
      <div className={styles.modalBody}>
        <div style={{ marginBottom: 16 }}>
          <span style={{ fontSize: 24, color: "#3ac1b3" }}>✨</span>
        </div>

        <h3 className={styles.modalTitle}>开启创作者之旅</h3>
        <p className={styles.modalDesc}>
          创建你的第一个 Skill，将能力封装成服务
          <br />
          触达万千用户，开启收益通道
        </p>

        {/* 收益卡片 */}
        <div className={styles.containerCard}>
          <div className={styles.containerLeft}>
            <div className={styles.incomeLabel}>创作者平均月收益</div>
            <div className={styles.incomeValue}>¥5,200+</div>
            <div className={styles.incomeTip}>
              头部创作者月均 ¥12,800，收益分成高达 85%
            </div>
          </div>

          <div className={styles.chartContainer}>
            {[0.3, 0.5, 0.4, 0, 0.6, 0.9, 1].map((h, i) => (
              <div
                key={i}
                className={`${styles.chartBar} ${
                  h === 0 ? styles.chartBarEmpty : styles.chartBarActive
                }`}
                style={{
                  height: h === 0 ? "4px" : `${h * 100}%`,
                }}
              />
            ))}
          </div>
        </div>

        {/* 特权 */}
        <div className={styles.privilegeGrid}>
          {[
            {
              icon: "🔄",
              title: "能力复用",
              desc: "一次封装，永久调用 · 告别重复劳动",
            },
            {
              icon: "⚡",
              title: "秒级响应",
              desc: "7×24 自动处理 · 任务零等待",
            },
            {
              icon: "📦",
              title: "批量稳定交付",
              desc: "同时服务多用户 · 效率指数级提升",
            },
            {
              icon: "🤖",
              title: "智能增强",
              desc: "AI 辅助优化 · 持续自我进化",
            },
          ].map((item, idx) => (
            <div key={idx} className={styles.privilegeItem}>
              <div className={styles.privilegeIcon}>{item.icon}</div>
              <div className={styles.privilegeContent}>
                <div className={styles.privilegeTitle}>{item.title}</div>
                <div className={styles.privilegeDesc}>{item.desc}</div>
              </div>
            </div>
          ))}
        </div>

        <Button
          type="primary"
          className={styles.createButton}
          onClick={() => {
            onCancel();
            navigate("/creatorPlatform");
          }}
        >
          创建你的第一个 skill
        </Button>

        <p
          className={styles.bottomTip}
          onClick={goBackToUserProfile}
          style={{ cursor: "pointer" }}
        >
          再想想？返回到用户个人中心
        </p>
      </div>
    </Modal>
  );
};

export default CreatorWelcomeModal;
