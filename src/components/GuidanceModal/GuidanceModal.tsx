import { useState, useEffect, useRef } from "react";
import { Statistic, Button, Avatar, Input } from "antd";
import { RightOutlined, UserOutlined, EditOutlined } from "@ant-design/icons";
import CountUp from "react-countup";
import type { StatisticProps } from "antd";
import { useDarkModeValue } from "@/hooks/useDarkMode";
import { userApi } from "@/api";
import { useAppContext } from "@/contexts/AppContext";
import type { UserProfile } from "@/api";
import type { InputRef } from "antd";
import { processAvatarImage, validateImageFile } from "@/utils/imageProcessor";
import styles from "./GuidanceModal.module.css";
import instructionItemBackground from "@/assets/instruction_item_background.png";
import instructionItemBackgroundLight from "@/assets/instruction_item_background_light.png";
import instructionItemIconDark from "@/assets/instruction_item_icon_dark.png";
import instructionItemIconLight from "@/assets/instruction_item_icon_light.png";
import nextBtnLight from "@/assets/next_btn_light.png";
import nextBtnDark from "@/assets/next_btn_dark.png";
import prevBtnLight from "@/assets/prev_btn_light.png";
import prevBtnDark from "@/assets/prev_btn_dark.png";

interface GuidanceModalProps {
  onClose?: () => void;
  onStart?: () => void;
}

// 详情数据
const detailData = [
  {
    id: 1,
    title: "开放生态",
    description:
      "零代码搭建智能体/团队，租用/买断分成，接入大厂Agent与特化模型。",
    isShowEdit: false,
    video: "",
    image: "/videos/open_ecosystem.png",
  },
  {
    id: 2,
    title: "说出需求，页面立现",
    description: "一句话澄清模糊需求，先给结果预期，再自动拆解任务。",
    isShowEdit: false,
    video: "/videos/说出需求页面立现.webm",
  },
  {
    id: 3,
    title: "多智能体编排，协同作业",
    description: "并行/互问/委派协作，固定提示词+专家验证，输出可审计。",
    isShowEdit: false,
    video: "/videos/multi_agent.webm",
  },
  {
    id: 4,
    title: "可复用团队",
    description: "经过验证的智能体团队，按场景复用，稳定交付。",
    isShowEdit: false,
    video: "/videos/reusable_team.webm",
  },
  {
    id: 5,
    title: "自动化验收和多轮次",
    description: "智能体自动验收，持续多轮迭代，直到做出你想要的效果。",
    isShowEdit: false,
    video: "/videos/自动化验收和多轮次.webm",
  },
  {
    id: 6,
    title: "",
    description: "",
    isShowEdit: true,
    video: "",
  },
];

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

const arrowList = [
  {
    id: 1,
    color: "#1b6667",
  },
  {
    id: 2,

    color: "#268687",
  },
  {
    id: 3,
    color: "#32a8a8",
  },
  {
    id: 4,
    color: "#3dc9c9",
  },
  {
    id: 5,
    color: "#3dc9c9",
  },
  {
    id: 6,
    color: "#68dedd",
  },
  {
    id: 7,
    color: "#a3f0ee",
  },
  {
    id: 8,
    color: "#c7fffe",
  },
];

const formatter: StatisticProps["formatter"] = (value) => (
  <CountUp end={value as number} separator="," />
);

const GuidanceModal = ({ onClose, onStart }: GuidanceModalProps) => {
  const isDarkMode = useDarkModeValue();
  const { handleApiError } = useAppContext();
  const [isDetailExpanded, setIsDetailExpanded] = useState(false);
  const [currentDetailIndex, setCurrentDetailIndex] = useState(0);
  const isLastDetail = currentDetailIndex === detailData.length - 1;
  const [userInfo, setUserInfo] = useState<UserProfile | null>(null);
  const [nicknameValue, setNicknameValue] = useState("");
  const nicknameInputRef = useRef<InputRef>(null);

  // 加载用户信息
  useEffect(() => {
    async function fetchUserProfile() {
      try {
        const profile = await userApi.getCurrentUser();
        setUserInfo(profile);
        setNicknameValue(profile.nickname || "");
      } catch (err) {
        console.error("Failed to fetch user profile:", err);
        handleApiError(err);
      }
    }
    fetchUserProfile();
  }, []);

  const handleMainButtonClick = () => {
    if (!isDetailExpanded) {
      setIsDetailExpanded(true);
    } else {
      // 如果已展开，点击右侧按钮切换到下一个（如果不是最后一个）
      if (!isLastDetail) {
        handleNextDetail();
      } else {
        // 如果是最后一个，处理开始使用逻辑
        handleStartUsing();
      }
    }
  };

  const handlePrevDetail = () => {
    setCurrentDetailIndex((prevIndex) => (prevIndex > 0 ? prevIndex - 1 : 0));
  };

  const handleNextDetail = () => {
    setCurrentDetailIndex((prevIndex) =>
      prevIndex < detailData.length - 1 ? prevIndex + 1 : prevIndex,
    );
  };

  const handleStartUsing = () => {
    // 开始使用的逻辑
    console.log("开始使用");
    onStart?.();
  };

  const handleClose = () => {
    // 关闭模态框的逻辑
    console.log("关闭模态框");
    onClose?.();
  };

  // 更换头像
  const handleAvatarChange = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/gif,image/webp";
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      // 验证文件格式和大小
      const validation = validateImageFile(file);
      if (!validation.valid) {
        return;
      }

      try {
        // 处理图片：裁剪为正方形并压缩
        const processed = await processAvatarImage(file);

        const updatedProfile = await userApi.uploadAvatar(processed.file);
        setUserInfo(updatedProfile);
      } catch (err) {
        console.error("Failed to upload avatar:", err);
        handleApiError(err);
      }
    };
    input.click();
  };

  // 保存昵称
  const saveNickname = async () => {
    if (!userInfo) return;
    try {
      const updatedProfile = await userApi.updateProfile({
        nickname: nicknameValue,
      });
      setUserInfo(updatedProfile);
      // 修改成功后让输入框失去焦点
      nicknameInputRef.current?.blur();
    } catch (err) {
      console.error("Failed to update nickname:", err);
      handleApiError(err);
    }
  };

  // 获取当前详情数据时动态处理
  const getCurrentDetail = () => {
    const detail = detailData[currentDetailIndex];

    // 如果是最后一个且是编辑项，根据暗色模式返回不同的背景色
    if (detail.isShowEdit) {
      return {
        ...detail,
        // imageBg: isDarkMode ? "#18181c" : "#f3f3f3",
      };
    }

    return detail;
  };

  // 在渲染时使用
  const currentDetail = getCurrentDetail();

  return (
    <>
      <div className={styles.mask}></div>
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
          <div style={{ cursor: "pointer", width: "fit-content" }}>
            <RightOutlined onClick={handleClose} />
          </div>
        </div>
        <div className={styles.guidaceContent}>
          <div className={styles.guidanceTitle}>
            // Ones 是注重交付质量的低门槛AI多智能体协作平台
          </div>
          <div className={styles.instructionsList}>
            <div className={styles.instructionItem}>
              <img
                src={
                  isDarkMode
                    ? instructionItemBackground
                    : instructionItemBackgroundLight
                }
                className={styles.instructionItemBackground}
                alt=""
              />
              <div className={`${styles.border} ${styles.borderTop}`}></div>
              <div className={`${styles.border} ${styles.borderBottom}`}></div>
              <div className={styles.instructionItemContent}>
                <div className={styles.instructionItemHeader}>
                  <img
                    src={
                      isDarkMode
                        ? instructionItemIconDark
                        : instructionItemIconLight
                    }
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
                src={
                  isDarkMode
                    ? instructionItemBackground
                    : instructionItemBackgroundLight
                }
                className={styles.instructionItemBackground}
                alt=""
              />
              <div className={`${styles.border} ${styles.borderTop}`}></div>
              <div className={`${styles.border} ${styles.borderBottom}`}></div>
              <div className={styles.instructionItemContent}>
                <div className={styles.instructionItemHeader}>
                  <img
                    src={
                      isDarkMode
                        ? instructionItemIconDark
                        : instructionItemIconLight
                    }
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
                    valueStyle={{
                      color:
                        "var(--v-first-login-instruction-item-title-text-color)",
                      padding: "0 10px",
                    }}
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
                  className={`${styles.guidanceMainBodyBtn} ${!isDarkMode ? styles.guidaceMainBodyBtnShadow : ""} ${styles.expandedLeftButton} ${styles.expandedButton} ${
                    isLastDetail ? styles.smallLeftButton : ""
                  }`}
                  onClick={handlePrevDetail}
                >
                  <img src={isDarkMode ? prevBtnDark : prevBtnLight} />
                </Button>
              )}
            </div>

            {/* 中间详情区域 - 始终固定宽度500px */}
            <div
              className={`${styles.instructionDetail} ${
                isDetailExpanded ? styles.detailShifted : ""
              } ${currentDetail.isShowEdit ? styles.lastEditItem : ""}`}
            >
              <div
                className={styles.detailImgBody}
                // style={{
                //   backgroundColor: currentDetail.imageBg,
                // }}
              >
                {currentDetail.video && (
                  <video
                    key={currentDetail.video}
                    className={styles.detailVideo}
                    autoPlay
                    loop
                    muted
                    playsInline
                  >
                    <source src={currentDetail.video} type="video/webm" />
                  </video>
                )}
                {"image" in currentDetail && currentDetail.image && (
                  <img
                    src={currentDetail.image}
                    className={styles.detailVideo}
                    alt={currentDetail.title}
                  />
                )}
                {currentDetail.isShowEdit && (
                  <div className={styles.userEditBody}>
                    <div
                      className={styles.avatarEdit}
                      onClick={handleAvatarChange}
                    >
                      {userInfo?.avatar ? (
                        <Avatar
                          size={67}
                          src={userInfo.avatar}
                          className={styles.avatar}
                        />
                      ) : (
                        <Avatar
                          size={67}
                          icon={<UserOutlined />}
                          className={styles.avatar}
                        />
                      )}

                      <div className={styles.avatarEditIcon}>
                        <EditOutlined />
                      </div>
                    </div>
                    <div className={styles.userNameEdit}>
                      <span>你好，</span>
                      <Input
                        ref={nicknameInputRef}
                        value={nicknameValue}
                        className={styles.userNameInput}
                        placeholder="你的昵称"
                        onChange={(e) => setNicknameValue(e.target.value)}
                        onBlur={saveNickname}
                        onKeyDown={(e) => e.key === "Enter" && saveNickname()}
                      />
                    </div>
                  </div>
                )}
              </div>
              <div className={styles.detailTextBody}>
                <div className={styles.detailTitle}>{currentDetail.title}</div>
                <p className={styles.detailDescription}>
                  {currentDetail.description}
                </p>
              </div>
            </div>

            {/* 右侧按钮容器 */}
            <div className={styles.buttonContainer}>
              <Button
                className={`${styles.guidanceMainBodyBtn} ${!isDarkMode ? styles.guidaceMainBodyBtnShadow : ""} ${
                  isDetailExpanded
                    ? styles.expandedButton
                    : styles.originalButton
                } ${isLastDetail ? styles.startButton : ""}`}
                onClick={handleMainButtonClick}
              >
                {isDetailExpanded && isLastDetail ? (
                  <>
                    <span className={styles.startButtonText}>开始使用</span>
                    <div className={styles.arrowList}>
                      {arrowList.map((item) => {
                        return (
                          <div
                            className={styles.arrowItem}
                            key={item.id}
                            style={{ color: item.color }}
                          >
                            »
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <img src={isDarkMode ? nextBtnDark : nextBtnLight} />
                )}
              </Button>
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
    </>
  );
};

export default GuidanceModal;
