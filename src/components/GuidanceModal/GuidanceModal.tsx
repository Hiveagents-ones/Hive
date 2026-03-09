import { useState } from "react";
import { Statistic, Button } from "antd";
import {
  RightOutlined,
  ArrowRightOutlined,
  ArrowLeftOutlined,
} from "@ant-design/icons";
import CountUp from "react-countup";
import type { StatisticProps } from "antd";
import instructionItemBackground from "@/assets/instruction_item_background.png";
import styles from "./GuidanceModal.module.css";
import instructionItemIconDark from "@/assets/instruction_item_icon_dark.png";

const dotList = [
  {
    color: "red",
    backgroundColor: "#cb252d",
  },
  {
    color: "yellow",
    backgroundColor: "#c28f03",
  },
  {
    color: "green",
    backgroundColor: "#34a342",
  },
];

const formatter: StatisticProps["formatter"] = (value) => (
  <CountUp end={value as number} separator="," />
);

const GuidanceModal = () => {
  const [isDetailExpanded, setIsDetailExpanded] = useState(false);

  const handleMainButtonClick = () => {
    if (!isDetailExpanded) {
      setIsDetailExpanded(true);
    }
  };

  return (
    <div className={styles.guidanceModalContainer}>
      <div className={styles.guidanceModalHeader}>
        <div className={styles.guidanceModalHeaderTop}></div>
        <div className={styles.guidanceModalHeaderContent}>
          <div className={styles.dotList}>
            {dotList.map((item) => {
              return (
                <div
                  className={styles.dot}
                  style={{ backgroundColor: item.backgroundColor }}
                  key={item.color}
                ></div>
              );
            })}
          </div>
          <div className={styles.versionInfo}>Ones_version 0.8</div>
        </div>
      </div>
      <div className={styles.back}>
        <RightOutlined />
      </div>
      <div className={styles.guidaceContent}>
        <div className={styles.guidanceTitle}>
          // Ones 是注重交付质量的低门槛AI多智能体协作平台
        </div>
        <div className={styles.instructionsList}>
          <div className={styles.instructionItem}>
            <img
              src={instructionItemBackground}
              className={styles.instructionItemBackground}
              alt=""
            />
            <div className={`${styles.border} ${styles.borderTop}`}></div>
            <div className={`${styles.border} ${styles.borderBottom}`}></div>
            <div className={styles.instructionItemContent}>
              <div className={styles.instructionItemHeader}>
                <img
                  src={instructionItemIconDark}
                  className={styles.instructionItemIcon}
                  alt=""
                />
                <div className={styles.instructionItemTitle}>
                  复杂项目，就选我们
                </div>
              </div>
              <p className={styles.instructionItemDescription}>
                面对复杂庞大的项目，ones也能轻松应对，确保高质量交付，让复杂工作变得简单高效。
              </p>
            </div>
          </div>
          <div className={styles.instructionItem}>
            <img
              src={instructionItemBackground}
              className={styles.instructionItemBackground}
              alt=""
            />
            <div className={`${styles.border} ${styles.borderTop}`}></div>
            <div className={`${styles.border} ${styles.borderBottom}`}></div>
            <div className={styles.instructionItemContent}>
              <div className={styles.instructionItemHeader}>
                <img
                  src={instructionItemIconDark}
                  className={styles.instructionItemIcon}
                  alt=""
                />
                <div className={styles.instructionItemTitle}>
                  不限场景，不会敲代码也能轻松上手
                </div>
              </div>
              <div
                className={`${styles.instructionItemDescription} ${styles.instructionItemDescriptionStatistic}`}
              >
                累计帮助{" "}
                <Statistic
                  value={112893}
                  formatter={formatter}
                  valueStyle={{ color: "#fff", padding: "0 10px" }}
                />
                用户完成真实项目
              </div>
            </div>
          </div>
        </div>

        {/* 主要内容区域 */}
        <div className={styles.guidanceMainBody}>
          {/* 左侧按钮容器 - 只在展开时显示 */}
          <div
            className={`${styles.buttonContainer} ${isDetailExpanded ? styles.showLeftButton : ""}`}
          >
            {isDetailExpanded && (
              <Button
                className={`${styles.guidanceMainBodyBtn} ${styles.expandedButton}`}
                icon={<ArrowLeftOutlined />}
              />
            )}
          </div>

          {/* 中间详情区域 - 始终固定宽度500px */}
          <div
            className={`${styles.instructionDetail} ${
              isDetailExpanded ? styles.detailShifted : ""
            }`}
          >
            <div className={styles.detailImgBody}></div>
            <div className={styles.detailTextBody}>
              <div className={styles.detailTitle}>开放生态</div>
              <p className={styles.detailDescription}>
                零代码搭建智能体/团队，租用/买断分成，接入大厂Agent与特化模型。
              </p>
            </div>
          </div>

          {/* 右侧按钮容器 */}
          <div className={styles.buttonContainer}>
            <Button
              className={`${styles.guidanceMainBodyBtn} ${
                isDetailExpanded ? styles.expandedButton : styles.originalButton
              }`}
              icon={<ArrowRightOutlined />}
              onClick={handleMainButtonClick}
            />
          </div>
        </div>
      </div>
      <div className={styles.guidaceFooterContainer}>
        <div className={styles.guidaceFooter}>
          <div className={styles.footerCompany}>© 2026 Yisui Tech.</div>
          <div className={styles.footerTips}>
            <span className={styles.footerTipsDot}></span>
            ALL SYSTEMS OPERATIONAL
          </div>
        </div>
      </div>
    </div>
  );
};

export default GuidanceModal;
