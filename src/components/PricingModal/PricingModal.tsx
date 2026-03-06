import React, { useState, useEffect } from "react";
import {
  CheckOutlined,
  CloseOutlined,
 
} from "@ant-design/icons";
import { Button,  Typography } from "antd";
import { LoginComponent } from "../../components";

// import Cookies from 'js-cookie';
import "./PricingModal.css";

const { Text } = Typography;
export interface PlanCardProps extends React.HTMLAttributes<HTMLDivElement> {
  handleShowModal?: () => void;
}
// --- 类型定义 ---
type PlanType = "free" | "pro" | "max" | "prepaid";
type LoginStatus = "loggedOut" | "loggedIn";
type RightPanelType = "login" | "payment";

// 固定初始卡片顺序（关键：保证取消后位置不变）
const INITIAL_PLAN_ORDER: PlanType[] = ["free", "pro", "max", "prepaid"];

interface Plan {
  id: PlanType;
  title: string;
  price: string;
  buttonText: string;
  isRecommended?: boolean;
  features: string[];
  gradient: string;
}

// --- 主组件 ---
export const PricingModal: React.FC<PlanCardProps> = (props) => {
  // 核心状态
  const [loginStatus, setLoginStatus] = useState<LoginStatus>("loggedOut");
  const [activePlan, setActivePlan] = useState<PlanType>("free");
  const [rightPanelType, setRightPanelType] = useState<RightPanelType>("login");
  const [layoutMode, setLayoutMode] = useState<
    "multiCard" | "singleCardWithPanel"
  >("multiCard");
  const [panelVisible, setPanelVisible] = useState(false);
  // 卡片排序：初始用固定数组，避免位置变化
  const [orderedPlans, setOrderedPlans] =
    useState<PlanType[]>(INITIAL_PLAN_ORDER);

  // 支付相关状态
  const [selectedPayMethod, setSelectedPayMethod] = useState<
    "alipay" | "wechat" | null
  >(null);

  // 从Cookie判断登录状态
  useEffect(() => {
    // const hasKey = Cookies.get('auth_key');
    const hasKey = false;
    setLoginStatus(hasKey ? "loggedIn" : "loggedOut");
  }, []);

  // 面板淡入动画
  useEffect(() => {
    if (layoutMode === "singleCardWithPanel") {
      setPanelVisible(true);
    } else {
      setPanelVisible(false);
    }
  }, [layoutMode]);
  const handleClickClose = () => {
    // 先判断方法是否存在，避免报错
    if (props.handleShowModal) {
      props.handleShowModal(); // 调用父组件传的关闭方法
    }
  };
  // --- 核心交互逻辑 ---
  // 点击卡片按钮：切换单卡片+面板，但保留初始排序（仅视觉隐藏）
  const handleCardButtonClick = (planId: PlanType) => {
    setActivePlan(planId);
    setLayoutMode("singleCardWithPanel");

    // 根据登录状态切换面板
    setRightPanelType(loginStatus === "loggedOut" ? "login" : "payment");
    // 重置支付状态（避免再次打开支付面板直接显示二维码）
    setSelectedPayMethod(null);
  };

  // 回到初始4卡片状态（核心：重置所有面板/支付状态，恢复多卡片布局）
  const resetToMultiCard = () => {
    setLayoutMode("multiCard");
    setPanelVisible(false);
    setSelectedPayMethod(null); // 重置支付方式
    setOrderedPlans([...INITIAL_PLAN_ORDER]); // 强制恢复初始卡片顺序
    handleClickClose();
  };


  // --- 套餐数据 ---
  const plans: Plan[] = [
    {
      id: "free",
      title: "免费",
      price: "¥0 /月",
      buttonText: "你当前的套餐",
      isRecommended: false,
      features: ["无限项目分享", "15 每日积分 (最多25/月)", "2GB 云项目"],
      gradient: "linear-gradient(140deg, #20E4FE 0%, #20E4FE 20%, #121A1A 80%)",
    },
    {
      id: "pro",
      title: "Pro",
      price: "¥25 /月",
      buttonText: "升级至Pro",
      isRecommended: true,
      features: [
        "无限项目分享",
        "15 每日积分 (最多25/月)",
        "100GB 磁盘空间",
        "私人项目",
        "下载项目",
        "编辑项目",
        "无限制 云项目",
      ],
      gradient: "linear-gradient(140deg, #20E4FE 0%, #20E4FE 20%, #121A1A 80%)",
    },
    {
      id: "max",
      title: "Max",
      price: "¥100 /月",
      buttonText: "升级至Max",
      features: [
        "无限项目分享",
        "15 每日积分 (最多25/月)",
        "100GB 磁盘空间",
        "私人项目",
        "下载项目",
        "编辑项目",
        "2倍 计算资源 (相比Pro)",
        "竞赛模式*",
        "无限制 云项目",
      ],
      gradient: "linear-gradient(140deg, #20E4FE 0%, #20E4FE 20%, #121A1A 80%)",
    },
    {
      id: "prepaid",
      title: "预付费",
      price: "",
      buttonText: "支付",
      features: [
        "无限项目分享",
        "15 每日积分 (最多25/月)",
        "100GB 磁盘空间",
        "私人项目",
        "下载项目",
        "编辑项目",
        "无限制 云项目",
      ],
      gradient: "linear-gradient(140deg, #20A8FF 0%, #20A8FF 20%, #121A1A 80%)",
    },
  ];

  // 过滤显示的卡片：多卡片显示全部，单卡片只显示激活的
  const displayPlans = layoutMode === "multiCard" ? orderedPlans : [activePlan];

  return (
    <div className="pricing-modal-overlay">
      <div className="pricing-modal">
        {/* 关闭按钮：回到4卡片状态 */}
        <CloseOutlined className="modal-close" onClick={resetToMultiCard} />

        {/* 顶部标题 */}
        <div className="modal-header">
          <span className="pricing-tag">Pricing</span>
          <h2>{selectedPayMethod ? "扫码支付" : "找到适合你的套餐"}</h2>
          <p>按需调用，随时扩容，成本可控</p>
        </div>

        {/* 核心布局容器 */}
        <div className={`modal-body ${layoutMode}`}>
          {/* 左侧卡片区域 */}
          <div className="card-container">
            {displayPlans.map((planId) => {
              const plan = plans.find((p) => p.id === planId);
              if (!plan) return null;
              return (
                <div
                  key={plan.id}
                  className={`plan-card ${activePlan === plan.id ? "active" : "active"}`}
                >
                  <div
                    className="recommended-card-content"
                    style={{
                      padding: "32px 24px 24px",
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      background: plan.gradient,
                      minHeight: "380px",
                    }}
                  >
                    {plan.isRecommended && (
                      <div className="recommend-tag">推荐</div>
                    )}
                    <h3 className="plan-title">{plan.title}</h3>
                    <p className="plan-price">{plan.price}</p>
                    <Button
                      className="plan-button"
                      onClick={() => handleCardButtonClick(plan.id)}
                    >
                      {plan.buttonText}
                    </Button>
                  </div>
                  <ul className="plan-features">
                    {plan.features.map((feat, idx) => (
                      <li key={idx}>
                        <CheckOutlined className="feat-icon" />
                        {feat}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>

          {/* 右侧面板区域 */}
          {layoutMode === "singleCardWithPanel" && (
            <div className={`right-panel ${panelVisible ? "fade-in" : ""}`}>
              {/* 登录面板 */}
              {rightPanelType === "login" && (
                <div className="login-panel">
                  <LoginComponent />
                  <Text className="agreement-text">
                    通过注册表明您同意
                    <span
                      style={{ textDecoration: "underline", cursor: "pointer" }}
                    >
                      用户协议
                    </span>
                    和
                    <span
                      style={{ textDecoration: "underline", cursor: "pointer" }}
                    >
                      隐私政策
                    </span>
                  </Text>
                </div>
              )}

              
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PricingModal;
