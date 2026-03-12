import React, { useState, useEffect, useRef,useCallback } from "react";
import {
  CheckOutlined,
  CloseOutlined,
  AlipayOutlined,
  WechatOutlined,
  LeftOutlined,
  CloudOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import { Button, Input, Typography } from "antd";
import { QRCodeSVG } from "qrcode.react";
import { LoginComponent } from "../../components";
import SVG from "../../../src/assets/SVG.png";
import tagOne from "../../../src/assets/tag-01.png";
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

// 固定初始卡片顺序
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

export const PricingModal: React.FC<PlanCardProps> = (props) => {
  const [loginStatus, setLoginStatus] = useState<LoginStatus>("loggedOut");
  const [activePlan, setActivePlan] = useState<PlanType>("free");
  const [rightPanelType, setRightPanelType] = useState<RightPanelType>("login");
  const [qrContent, setQrContent] = useState<string>(() => {
    return `pay_${Date.now()}`; // 仅首次挂载生成时间戳
  });
  const [customAmount, setCustomAmount] = useState<string>(""); // 自定义输入金额
  const [layoutMode, setLayoutMode] = useState<
    "multiCard" | "singleCardWithPanel"
  >("multiCard");
  const [panelVisible, setPanelVisible] = useState(false);
  // 卡片排序：初始用固定数组，避免位置变化
  const [orderedPlans, setOrderedPlans] =
    useState<PlanType[]>(INITIAL_PLAN_ORDER);

  // 支付相关状态
  const [selectedAmount, setSelectedAmount] = useState<string>("");
  const [selectedPayMethod, setSelectedPayMethod] = useState<
    "alipay" | "wechat" | null
  >(null);

  // 二维码过期相关状态
  const [isQrExpired, setIsQrExpired] = useState<boolean>(false); // 二维码是否过期
  const [, setCountdown] = useState<number>(60); // 60秒倒计时
  // 定时器引用（避免组件重渲染丢失）
  const qrTimerRef = useRef<NodeJS.Timeout | null>(null);
  const countdownTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 从Cookie判断登录状态
  useEffect(() => {
    // const hasKey = Cookies.get('auth_key');
    const hasKey = localStorage.getItem("refresh_token");
    setLoginStatus(hasKey ? "loggedIn" : "loggedOut");
  }, []);

  useEffect(() => {
    if (customAmount) {
      setSelectedAmount(""); // 清空预设金额选中
    }
  }, [customAmount]);

  // 面板淡入动画
  useEffect(() => {
    if (layoutMode === "singleCardWithPanel") {
      setPanelVisible(true);
    } else {
      setPanelVisible(false);
    }
  }, [layoutMode]);

  // 清理定时器（组件卸载/支付方式切换时）
  useEffect(() => {
    return () => {
      if (qrTimerRef.current) clearTimeout(qrTimerRef.current);
      if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
    };
  }, []);

  // 支付方式切换时重置二维码状态
  useEffect(() => {
    if (selectedPayMethod) {
      // 选择支付方式后，初始化二维码
      resetQrCode();
    } else {
      // 取消支付方式，清理定时器
      clearQrTimers();
      setIsQrExpired(false);
      setCountdown(60);
    }
  }, [selectedPayMethod]);

  // 清除二维码相关定时器
  
const clearQrTimers = useCallback(() => {
  if (qrTimerRef.current) {
    clearTimeout(qrTimerRef.current);
    qrTimerRef.current = null;
  }
  if (countdownTimerRef.current) {
    clearInterval(countdownTimerRef.current);
    countdownTimerRef.current = null;
  }
}, []); // 空依赖 → 函数引用始终稳定
  // 重置/刷新二维码
  const resetQrCode = () => {
    // 清除旧定时器
    clearQrTimers();
    // 生成新的二维码内容（带时间戳保证唯一性）
    setQrContent(`pay_${Date.now()}_${selectedAmount || `¥${customAmount}`}`);
    // 重置过期状态和倒计时
    setIsQrExpired(false);
    setCountdown(60);

    // 30秒后标记二维码过期
    qrTimerRef.current = setTimeout(() => {
      setIsQrExpired(true);
    }, 60 * 1000);

    // 倒计时更新
    countdownTimerRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(countdownTimerRef.current!);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleClickClose = () => {
    if (props.handleShowModal) {
      props.handleShowModal(); // 调用父组件传的关闭方法
    }
    // 清理二维码定时器
    clearQrTimers();
    setLayoutMode("multiCard");
    setPanelVisible(false);
    setSelectedPayMethod(null); // 重置支付方式
    setOrderedPlans([...INITIAL_PLAN_ORDER]); // 强制恢复初始卡片顺序
    setIsQrExpired(false);
    setCountdown(30);
  };

  // 点击卡片按钮：切换单卡片+面板，但保留初始排序（仅视觉隐藏）
  const handleCardButtonClick = (planId: PlanType) => {
    setActivePlan(planId);
    setLayoutMode("singleCardWithPanel");
    setSelectedAmount("");
    // 根据登录状态切换面板
    setRightPanelType(loginStatus === "loggedOut" ? "login" : "payment");
    // 重置支付状态（避免再次打开支付面板直接显示二维码）
    setSelectedPayMethod(null);
    // 重置二维码状态
    clearQrTimers();
    setIsQrExpired(false);
    setCountdown(30);
  };

  // 回到初始4卡片状态
  const resetToMultiCard = () => {
    // 清理二维码定时器
    clearQrTimers();
    setLayoutMode("multiCard");
    setSelectedPayMethod(null); // 重置支付方式
    setOrderedPlans([...INITIAL_PLAN_ORDER]); // 强制恢复初始卡片顺序
    setIsQrExpired(false);
    setCountdown(30);
  };

  // --- 套餐数据 ---
  const plans: Plan[] = [
    {
      id: "free",
      title: "免费",
      price: "¥0",
      buttonText: "你当前的套餐",
      isRecommended: false,
      features: ["无限项目分享", "15 每日积分 (最多25/月)", "2GB 云项目"],
      gradient:
        "linear-gradient(160deg, var(--color-brand-primary-lighter) 0%, #20E4FE 20%, var(--color-avatar-bg) 80%)",
    },
    {
      id: "pro",
      title: "Pro",
      price: "¥25 ",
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
      gradient:
        "linear-gradient(160deg, var(--color-brand-primary-lighter) 0%, #20E4FE 20%, var(--color-avatar-bg) 80%)",
    },
    {
      id: "max",
      title: "Max",
      price: "¥100",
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
      gradient:
        "linear-gradient(160deg, var(--color-brand-primary-lighter) 0%, #20E4FE 20%, var(--color-avatar-bg) 80%)",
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
      gradient:
        "linear-gradient(160deg, var(--color-brand-primary-lighter) 0%, #20A8FF 20%, var(--color-avatar-bg) 80%)",
    },
  ];
  // 过滤显示的卡片：多卡片显示全部，单卡片只显示激活的
  const displayPlans = layoutMode === "multiCard" ? orderedPlans : [activePlan];

  const handleCustomAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/[^0-9]/g, ""); // 过滤非数字
    setCustomAmount(value);
    // 输入时同步更新选中金额
    if (value) {
      setSelectedAmount(`¥${value}`);
    } else {
      setSelectedAmount("¥100"); // 清空输入时恢复默认选中
    }
  };

  return (
    <div className="pricing-modal-overlay">
      <div className="pricing-modal">
        {/* 关闭按钮：回到4卡片状态 */}
        <CloseOutlined className="modal-close" onClick={handleClickClose} />

        {/* 顶部标题 */}
        <div className="modal-header">
          <span className="pricing-tag">
            {" "}
            <img src={tagOne} />
            <span>Pricing</span>
          </span>
          <h2>{selectedPayMethod ? "扫码支付" : "找到适合你的套餐"}</h2>
          <p>按需调用，随时扩容，成本可控</p>
        </div>

        <div className={`modal-body ${layoutMode}`}>
          {/* 左侧卡片区域 */}
          <div className="card-container">
            {displayPlans.map((planId) => {
              const plan = plans.find((p) => p.id === planId);
              if (!plan) return null;
              return (
                <div
                  key={plan.id}
                  /* 给预付费卡片添加专属类名 */
                  className={`plan-card ${activePlan === plan.id ? "active" : ""} ${plan.id === "prepaid" && layoutMode !== "singleCardWithPanel" ? "prepaid-card" : ""}`}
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
                      <div className="recommend-tag">
                        <img src={SVG} />
                        <span>推荐</span>
                      </div>
                    )}
                    <h3 className="plan-title">{plan.title}</h3>
                    <p className="plan-price">
                      {plan.price}
                      {plan.price && <span>/月</span>}
                    </p>
                    <Button
                      className="plan-button"
                      onClick={() => handleCardButtonClick(plan.id)}
                      disabled={plan.buttonText === "支付" ? false : true}
                    >
                      {plan.buttonText}
                    </Button>
                  </div>
                  <ul className="plan-features">
                    {plan.features.map((feat, idx) => (
                      <li key={idx}>
                        {feat === "无限制 云项目" || feat === "2GB 云项目" ? (
                          <CloudOutlined className="feat-icon" />
                        ) : (
                          <CheckOutlined className="feat-icon" />
                        )}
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

              {/* 支付面板 */}
              {rightPanelType === "payment" && (
                <div className="payment-panel">
                  {!selectedPayMethod ? (
                    <div>
                      <div className="amount-selector">
                        {["¥5", "¥10", "¥20", "¥50", "¥100"].map((amount) => (
                          <Button
                            key={amount}
                            className={`amount-btn ${selectedAmount === amount ? "selected" : ""}`}
                            onClick={() => {
                              setSelectedAmount(amount);
                              setCustomAmount(""); // 点击预设金额清空自定义输入
                            }}
                          >
                            {amount}
                          </Button>
                        ))}
                        <div
                          className={`amount-btn ${
                            customAmount ? "selected" : "" // 输入时激活容器样式
                          }`}
                        >
                          <Input
                            placeholder=""
                            className="amount-input"
                            value={customAmount}
                            style={{
                              background: "none",
                              border: "none",
                              borderBottom: "1px solid #fff",
                              borderRadius: "0",
                              color: "#fff",
                              fontSize: "30px",
                              textAlign: "center",
                            }}
                            onChange={handleCustomAmountChange}
                          />
                          <span>元</span>
                        </div>
                      </div>
                      <div
                        className="linear-gradient"
                        style={{ margin: "80px auto" }}
                      ></div>
                      <div className="payment-methods">
                        <Button
                          className="pay-btn alipay"
                          onClick={() => setSelectedPayMethod("alipay")}
                          disabled={!selectedAmount && !customAmount}
                        >
                          <AlipayOutlined style={{ fontSize: "41px" }} />
                        </Button>
                        <Button
                          className="pay-btn wechat"
                          onClick={() => setSelectedPayMethod("wechat")}
                          disabled={!selectedAmount && !customAmount}
                        >
                          <WechatOutlined style={{ fontSize: "41px" }} />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    // 二维码面板
                    <div className="qr-pay-panel">
                      <div
                        className="sub-title"
                        onClick={() => {
                          setSelectedPayMethod(null);
                          setSelectedAmount("");
                          // 重置二维码
                          clearQrTimers();
                          setIsQrExpired(false);
                          setCountdown(30);
                        }}
                      >
                        {" "}
                        <LeftOutlined
                          style={{
                            fontSize: "18px",
                            color: "var(--color-brand-primary)",
                          }}
                        />
                        <span style={{ marginLeft: "8px" }}>返回</span>
                      </div>
                      <div className="pri-code-wrapper">
                        <div
                          className="pri-code"
                          style={{ position: "relative" }}
                        >
                          {/* 二维码主体 */}
                          <QRCodeSVG
                            value={qrContent}
                            size={250}
                            bgColor="#fff"
                            fgColor={isQrExpired ? "#999" : "#000"}
                            level="M"
                          />

                          {/* 二维码过期遮罩 */}
                          {isQrExpired && (
                            <div
                              style={{
                                position: "absolute",
                                top: 0,
                                left: 0,
                                right: 0,
                                bottom: 0,
                                background: "rgba(255,255,255,0.8)",
                                borderRadius: "8px",
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                justifyContent: "center",
                                cursor: "pointer",
                              }}
                              onClick={resetQrCode}
                            >
                              <ReloadOutlined
                                style={{
                                  fontSize: "40px",
                                  color: "var(--color-brand-primary)",
                                  marginBottom: "8px",
                                }}
                              />
                              <span
                                style={{
                                  color: "var(--color-brand-primary)",
                                  fontSize: "16px",
                                }}
                              >
                                二维码已过期，点击刷新
                              </span>
                            </div>
                          )}
                        </div>
                        <p className="qr-desc">
                          预付费{" "}
                          {selectedPayMethod === "alipay"
                            ? "支付宝"
                            : "微信支付"}{" "}
                          — {selectedAmount || `¥${customAmount}`}
                        </p>
                      </div>
                      <div className="qr-actions">
                        <Button
                          className="paid-btn"
                          disabled={isQrExpired} // 过期后禁用已支付按钮
                        >
                          已支付
                        </Button>
                        {/* 取消支付 */}
                        <Button
                          className="cancel-pay-btn"
                          onClick={resetToMultiCard}
                        >
                          取消支付
                        </Button>
                      </div>
                    </div>
                  )}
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
