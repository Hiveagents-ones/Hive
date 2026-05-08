import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  CheckOutlined,
  CloseOutlined,
  AlipayOutlined,
  WechatOutlined,
  LeftOutlined,
  CloudOutlined,
  LoadingOutlined,
  CheckCircleFilled,
} from "@ant-design/icons";
import { Button, Input, Typography, message } from "antd";
import { useSearchParams } from "react-router-dom";
import { useAppContext } from "@/contexts/AppContext";
import { LoginComponent } from "../LoginComponent";
import { createPaymentOrder, getPaymentOrderStatus } from "../../api/payment";
import type { PaymentOrder } from "../../api/payment";
import type { AxiosError } from "axios";
import SVG from "../../../src/assets/SVG.png";
import tagOne from "../../../src/assets/tag-01.png";
import "./PricingModal.css";

const { Text } = Typography;
export interface PlanCardProps extends React.HTMLAttributes<HTMLDivElement> {
  handleShowModal?: () => void;
}
// --- 类型定义 ---
type PlanType = "free" | "pro" | "supporter" | "max" | "prepaid";
type RightPanelType = "login" | "payment";

// 固定初始卡片顺序（3 层级卡 + 支持者独立一栏，积分充值在底部）
const INITIAL_PLAN_ORDER: PlanType[] = ["free", "pro", "max", "supporter", "prepaid"];

interface Plan {
  id: PlanType;
  title: string;
  subtitle: string;
  price: string;
  description: string;
  buttonText: string;
  disabled: boolean;
  isRecommended?: boolean;
  features: string[];
  gradient: string;
}

// 积分充值金额选项
const AMOUNT_OPTIONS = [
  { amount: "¥5", credits: "50 积分", bonus: "" },
  { amount: "¥10", credits: "100 积分", bonus: "" },
  { amount: "¥20", credits: "220 积分", bonus: "+10%" },
  { amount: "¥50", credits: "600 积分", bonus: "+20%" },
  { amount: "¥100", credits: "1,300 积分", bonus: "+30%" },
];

export const PricingModal: React.FC<PlanCardProps> = (props) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { handleApiError } = useAppContext();
  const [activePlan, setActivePlan] = useState<PlanType>("free");
  const [rightPanelType, setRightPanelType] = useState<RightPanelType>("payment");
  const [pendingPayMethod, setPendingPayMethod] = useState<"alipay" | "wechat" | null>(null);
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

  // 订单状态
  const [currentOrder, setCurrentOrder] = useState<PaymentOrder | null>(null);
  const [isCreatingOrder, setIsCreatingOrder] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [waitingForPayment, setWaitingForPayment] = useState(false);

  // 定时器引用
  const pollTimerRef = useRef<NodeJS.Timeout | null>(null);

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

  // 清理定时器（组件卸载时）
  useEffect(() => {
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, []);

  // 从 return_url 回来时自动查询订单状态
  useEffect(() => {
    const orderNo = searchParams.get("order_no");
    if (orderNo) {
      searchParams.delete("order_no");
      setSearchParams(searchParams, { replace: true });

      setActivePlan("prepaid");
      setLayoutMode("singleCardWithPanel");
      setSelectedPayMethod("alipay");
      setWaitingForPayment(true);

      (async () => {
        try {
          const status = await getPaymentOrderStatus(orderNo);
          if (status.status === "paid") {
            setPaymentSuccess(true);
            message.success(currentOrder?.orderType === "subscription" ? "订阅成功！" : "充值成功！");
            setTimeout(() => {
              if (props.handleShowModal) props.handleShowModal();
              resetFullState();
            }, 3000);
          } else if (status.status === "pending") {
            startPolling(orderNo);
          } else {
            message.info("支付未完成或已过期");
            setWaitingForPayment(false);
            setSelectedPayMethod(null);
          }
        } catch (err) {
          handleApiError(err);
          setWaitingForPayment(false);
          setSelectedPayMethod(null);
        }
      })();
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // 清除轮询定时器
  const clearAllTimers = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  // 获取实际金额（数字，单位: 元）
  const getAmountCny = (): number => {
    if (customAmount) {
      return parseInt(customAmount, 10) || 0;
    }
    // 从预设金额解析，如 "¥5" -> 5
    return parseInt(selectedAmount.replace("¥", ""), 10) || 0;
  };

  // 开始轮询订单状态
  const startPolling = useCallback(
    (orderNo: string) => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);

      pollTimerRef.current = setInterval(async () => {
        try {
          const status = await getPaymentOrderStatus(orderNo);

          if (status.status === "paid") {
            clearAllTimers();
            setWaitingForPayment(false);
            setPaymentSuccess(true);
            message.success(currentOrder?.orderType === "subscription" ? "订阅成功！" : "充值成功！");

            setTimeout(() => {
              if (props.handleShowModal) {
                props.handleShowModal();
              }
              resetFullState();
            }, 3000);
          } else if (status.status === "expired" || status.status === "failed") {
            clearAllTimers();
            setWaitingForPayment(false);
            message.info("支付已过期或失败，请重新发起");
            setSelectedPayMethod(null);
            setCurrentOrder(null);
          }
        } catch {
          // Polling error, silently continue
        }
      }, 3000);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clearAllTimers, props],
  );

  // 判断当前是否为订阅模式
  const isSubscriptionMode = activePlan !== "prepaid" && activePlan !== "free";

  // 创建支付订单
  const handleCreateOrder = async (method: "alipay" | "wechat") => {
    if (method === "wechat") {
      message.info("微信支付即将上线，敬请期待");
      return;
    }

    if (!isSubscriptionMode) {
      const amountCny = getAmountCny();
      if (amountCny <= 0) {
        message.warning("请选择或输入充值金额");
        return;
      }
    }

    setIsCreatingOrder(true);
    setSelectedPayMethod(method);

    try {
      const orderData = isSubscriptionMode
        ? {
            paymentMethod: method,
            orderType: "subscription" as const,
            subscriptionTier: activePlan as "pro" | "supporter" | "max",
          }
        : {
            amountCny: getAmountCny(),
            paymentMethod: method,
            orderType: "recharge" as const,
          };
      const order = await createPaymentOrder(orderData);
      setCurrentOrder(order);
      setPaymentSuccess(false);
      setWaitingForPayment(true);

      // 在新窗口打开支付宝收银台
      if (order.qrCodeUrl) {
        window.open(order.qrCodeUrl, "_blank");
      }

      // 开始轮询支付状态
      startPolling(order.orderNo);
    } catch (err: unknown) {
      setSelectedPayMethod(null);
      // 401 → 未登录，切到右侧登录面板
      const axiosErr = err as AxiosError;
      if (axiosErr?.response?.status === 401) {
        setPendingPayMethod(method);
        setRightPanelType("login");
      } else {
        handleApiError(err);
      }
    } finally {
      setIsCreatingOrder(false);
    }
  };

  // 登录成功后回到支付面板，自动重试下单
  const handleLoginSuccess = useCallback((_isNewUser?: boolean) => {
    setRightPanelType("payment");
    if (pendingPayMethod) {
      setPendingPayMethod(null);
      // 延迟一帧让状态更新后再发起请求
      setTimeout(() => handleCreateOrder(pendingPayMethod), 0);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPayMethod]);

  // 完全重置状态
  const resetFullState = () => {
    clearAllTimers();
    setLayoutMode("multiCard");
    setPanelVisible(false);
    setSelectedPayMethod(null);
    setSelectedAmount("");
    setCustomAmount("");
    setCurrentOrder(null);
    setPaymentSuccess(false);
    setWaitingForPayment(false);
    setRightPanelType("payment");
    setPendingPayMethod(null);
    setOrderedPlans([...INITIAL_PLAN_ORDER]);
  };

  const handleClickClose = () => {
    if (props.handleShowModal) {
      props.handleShowModal();
    }
    resetFullState();
  };

  // 点击卡片按钮
  const handleCardButtonClick = (planId: PlanType) => {
    setActivePlan(planId);
    setLayoutMode("singleCardWithPanel");
    setSelectedAmount("");
    setCustomAmount("");
    setSelectedPayMethod(null);
    setCurrentOrder(null);
    clearAllTimers();
    setPaymentSuccess(false);
    setWaitingForPayment(false);
  };

  // 回到初始 4 卡片状态
  const resetToMultiCard = () => {
    clearAllTimers();
    setLayoutMode("multiCard");
    setSelectedPayMethod(null);
    setCurrentOrder(null);
    setOrderedPlans([...INITIAL_PLAN_ORDER]);
    setPaymentSuccess(false);
    setWaitingForPayment(false);
  };

  // --- 套餐数据 ---
  const plans: Plan[] = [
    {
      id: "free",
      title: "ЖЕЛЕЗО",
      subtitle: "铁",
      price: "¥0",
      description: "零门槛，完整交付",
      buttonText: "当前套餐",
      disabled: true,
      features: [
        "注册赠送 100 积分",
        "完整 AI 交付能力",
        "同时执行 1 个任务",
        "3 个项目",
        "2GB 存储 · 10MB 单文件",
        "文生图 · 语音合成",
        "!视频 · 音乐生成",
        "!私人项目 · 导出",
        "!API 访问",
      ],
      gradient:
        "linear-gradient(160deg, #2a2a2a 0%, #3a3a3a 40%, #4a4a4a 100%)",
    },
    {
      id: "pro",
      title: "СТАЛЬ",
      subtitle: "钢",
      price: "¥50",
      description: "个人高效开发",
      buttonText: "订阅",
      disabled: false,
      isRecommended: true,
      features: [
        "每月赠送 500 积分",
        "完整 AI 交付能力",
        "同时执行 3 个任务",
        "20 个项目",
        "10GB 存储 · 50MB 单文件",
        "全部多模态工具",
        "私人项目 · 导出下载",
        "API 访问",
        "工单支持 48h",
      ],
      gradient:
        "linear-gradient(160deg, #2d3748 0%, #3d4f63 40%, #4a5d73 100%)",
    },
    {
      id: "supporter",
      title: "СОЮЗ",
      subtitle: "支持者",
      price: "¥168",
      description: "限量 100 份 · 永久身份 · 售罄绝版",
      buttonText: "立即购买",
      disabled: false,
      features: [
        "一次性赠送 1,680 积分",
        "赠送 1 个月 Max 全部功能",
        "★ 专属编号 #001 ~ #100",
        "★ 支持者专属徽章",
        "★ 新功能抢先体验",
        "★ 开发者直通反馈",
        "★ 支持者墙致谢",
      ],
      gradient:
        "linear-gradient(160deg, #3d2e14 0%, #5c4522 40%, #7a5c2e 100%)",
    },
    {
      id: "max",
      title: "ТИТАН",
      subtitle: "钛",
      price: "¥200",
      description: "团队无限扩展",
      buttonText: "订阅",
      disabled: false,
      features: [
        "每月赠送 2,000 积分",
        "完整 AI 交付能力",
        "同时执行 10 个任务",
        "无限项目",
        "50GB 存储 · 200MB 单文件",
        "全部多模态工具",
        "私人项目 · 导出下载",
        "API 访问",
        "优先执行队列",
        "用量分析 · 数据导出",
        "优先支持 24h",
      ],
      gradient:
        "linear-gradient(160deg, #0d1117 0%, #1a2332 40%, #243447 100%)",
    },
    {
      id: "prepaid",
      title: "积分充值",
      subtitle: "",
      price: "",
      description: "按量购买，即充即用",
      buttonText: "充值积分",
      disabled: false,
      features: [
        "适用于所有等级",
        "积分按实际消耗扣除",
        "所有模型均可使用",
        "大额充值赠送最高 30%",
      ],
      gradient:
        "linear-gradient(160deg, #1a1a2e 0%, #2a2a3e 40%, #3a3a4e 100%)",
    },
  ];
  // 始终渲染所有卡片，通过 CSS class 控制动画
  const displayPlans = orderedPlans;

  const handleCustomAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/[^0-9]/g, "");
    setCustomAmount(value);
    if (value) {
      setSelectedAmount(`¥${value}`);
    } else {
      setSelectedAmount("¥100");
    }
  };

  return (
    <div className="pricing-modal-overlay">
      <div className="pricing-modal">
        <CloseOutlined className="modal-close" onClick={handleClickClose} />

        {/* 顶部标题 */}
        <div className="modal-header">
          <span className="pricing-tag">
            {" "}
            <img src={tagOne} />
            <span>Pricing</span>
          </span>
          <h2>
            {paymentSuccess
              ? (currentOrder?.orderType === "subscription" ? "订阅成功" : "充值成功")
              : waitingForPayment
                ? "等待支付完成"
                : "找到适合你的套餐"}
          </h2>
          <p>所有等级享受相同 AI 交付质量 · 积分按量消耗 · 订阅解锁更多功能</p>
        </div>

        <div className={`modal-body ${layoutMode}`}>
          {/* 左侧：返回按钮 + 卡片 */}
          <div className="card-wrapper">
            {/* 返回按钮 — 仅在单卡模式下显示 */}
            {layoutMode === "singleCardWithPanel" && (
              <div className="back-to-plans" onClick={resetToMultiCard}>
                <LeftOutlined />
                <span>返回选择</span>
              </div>
            )}
            <div className="card-container">
            {displayPlans.map((planId) => {
              const plan = plans.find((p) => p.id === planId);
              if (!plan) return null;
              return (
                <div
                  key={plan.id}
                  className={`plan-card plan-card--${plan.id} ${activePlan === plan.id ? "active" : ""} ${plan.id === "supporter" && layoutMode !== "singleCardWithPanel" ? "supporter-card" : ""} ${(layoutMode === "singleCardWithPanel" && activePlan !== plan.id) || (layoutMode === "multiCard" && plan.id === "prepaid") ? "plan-card--collapsed" : ""}`}
                  style={{ background: plan.gradient }}
                >
                  {/* 拉丝纹理 */}
                  <div className="plan-card__brushed" />
                  {/* 切角装饰 */}
                  <div className="plan-card__corner plan-card__corner--tl" />
                  <div className="plan-card__corner plan-card__corner--br" />

                  <div
                    className="recommended-card-content"
                    style={{
                      padding: "24px 24px 16px",
                      display: "flex",
                      flexDirection: "column",
                    }}
                  >
                    {plan.isRecommended && (
                      <div className="recommend-tag">
                        <img src={SVG} />
                        <span>推荐</span>
                      </div>
                    )}
                    {plan.subtitle && <span className="plan-subtitle">{plan.subtitle}</span>}
                    <h3 className="plan-title">{plan.title}</h3>
                    <p className="plan-price">
                      {plan.price}
                      {plan.price && <span>{plan.id === "supporter" ? " 一次性" : "/月"}</span>}
                    </p>
                    <p className="plan-description">{plan.description}</p>
                    <Button
                      className={`plan-button plan-button--${plan.id}`}
                      onClick={() => handleCardButtonClick(plan.id)}
                      disabled={plan.disabled}
                    >
                      {plan.buttonText}
                    </Button>
                  </div>

                  {/* 铆钉分隔线 */}
                  <div className="plan-card__divider">
                    <span className="plan-card__rivet" />
                    <span className="plan-card__line" />
                    <span className="plan-card__rivet" />
                  </div>

                  <ul className="plan-features">
                    {plan.features.map((feat, idx) => {
                      const isUnavailable = feat.startsWith("!");
                      const isExclusive = feat.startsWith("★");
                      const text = isUnavailable ? feat.slice(1) : isExclusive ? feat.slice(2) : feat;
                      return (
                        <li key={idx} className={isUnavailable ? "feat-unavailable" : isExclusive ? "feat-exclusive" : ""}>
                          {isUnavailable ? (
                            <CloseOutlined className="feat-icon" />
                          ) : text.includes("存储") ? (
                            <CloudOutlined className="feat-icon" />
                          ) : (
                            <CheckOutlined className="feat-icon" />
                          )}
                          {text}
                        </li>
                      );
                    })}
                  </ul>

                  {/* 底部斜线装饰 */}
                  <div className="plan-card__stripes">
                    <span /><span /><span />
                  </div>
                </div>
              );
            })}
            </div>
          </div>

          {/* 右侧面板区域 */}
          {layoutMode === "singleCardWithPanel" && (
            <div className={`right-panel ${panelVisible ? "fade-in" : ""}`}>
              {/* 登录面板 — 由 create-order 401 触发 */}
              {rightPanelType === "login" && (
                <div className="login-panel">
                  <LoginComponent onLoginSuccess={handleLoginSuccess} />
                  <Text className="agreement-text">
                    通过注册表明您同意
                    <span style={{ textDecoration: "underline", cursor: "pointer" }}>
                      用户协议
                    </span>
                    和
                    <span style={{ textDecoration: "underline", cursor: "pointer" }}>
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
                      {/* 订阅模式：直接显示支付按钮 */}
                      {isSubscriptionMode ? (
                        <div style={{ textAlign: "center", padding: "20px 0" }}>
                          <p style={{ fontSize: "16px", color: "#e0e0e0", marginBottom: "8px" }}>
                            {activePlan === "supporter" ? "购买" : "订阅"} {plans.find(p => p.id === activePlan)?.title}
                          </p>
                          <p style={{ fontSize: "32px", fontWeight: 700, color: "#e0e0e0", marginBottom: "4px" }}>
                            {plans.find(p => p.id === activePlan)?.price}
                            {activePlan !== "supporter" && <span style={{ fontSize: "14px", fontWeight: 400 }}>/月</span>}
                          </p>
                          <p style={{ fontSize: "13px", color: "#888", marginBottom: "32px" }}>
                            {activePlan === "supporter"
                              ? "一次性购买，永久身份权益 + 1 个月 Max 全部功能"
                              : "订阅后立即生效，有效期 30 天，到期后可手动续费"}
                          </p>
                        </div>
                      ) : (
                      <div className="amount-selector">
                        {AMOUNT_OPTIONS.map((opt) => (
                          <Button
                            key={opt.amount}
                            className={`amount-btn ${selectedAmount === opt.amount ? "selected" : ""}`}
                            onClick={() => {
                              setSelectedAmount(opt.amount);
                              setCustomAmount("");
                            }}
                          >
                            <span style={{ display: "flex", flexDirection: "column", alignItems: "center", lineHeight: 1.3 }}>
                              <span>{opt.amount}</span>
                              <span className="amount-credit">
                                {opt.credits}
                                {opt.bonus && <span className="amount-bonus">{opt.bonus}</span>}
                              </span>
                            </span>
                          </Button>
                        ))}
                        <div
                          className={`amount-btn ${
                            customAmount ? "selected" : ""
                          }`}
                        >
                          <Input
                            placeholder=""
                            className="amount-input"
                            value={customAmount}
                            style={{
                              background: "none",
                              border: "none",
                              borderBottom: "1px solid rgba(255,255,255,0.2)",
                              borderRadius: "0",
                              color: "#e0e0e0",
                              fontSize: "30px",
                              textAlign: "center",
                            }}
                            onChange={handleCustomAmountChange}
                          />
                          <span>元</span>
                        </div>
                      </div>
                      )}
                      <div
                        className="linear-gradient"
                        style={{ margin: isSubscriptionMode ? "24px auto" : "80px auto" }}
                      ></div>
                      <div className="payment-methods">
                        <Button
                          className="pay-btn alipay"
                          onClick={() => handleCreateOrder("alipay")}
                          disabled={
                            (!isSubscriptionMode && !selectedAmount && !customAmount) || isCreatingOrder
                          }
                          loading={isCreatingOrder}
                        >
                          <AlipayOutlined style={{ fontSize: "41px" }} />
                        </Button>
                        <Button
                          className="pay-btn wechat"
                          onClick={() => handleCreateOrder("wechat")}
                          disabled={true}
                          title="微信支付即将上线"
                        >
                          <WechatOutlined style={{ fontSize: "41px" }} />
                          <span
                            style={{
                              fontSize: "10px",
                              opacity: 0.7,
                              display: "block",
                              marginTop: "4px",
                            }}
                          >
                            即将上线
                          </span>
                        </Button>
                      </div>
                    </div>
                  ) : paymentSuccess ? (
                    // 支付成功面板
                    <div
                      className="qr-pay-panel"
                      style={{ textAlign: "center", paddingTop: "40px" }}
                    >
                      <CheckCircleFilled
                        style={{
                          fontSize: "80px",
                          color: "#52c41a",
                          marginBottom: "24px",
                        }}
                      />
                      <p style={{ fontSize: "20px", color: "#e0e0e0" }}>
                        {currentOrder?.orderType === "subscription" ? "订阅成功" : "充值成功"}
                      </p>
                      <p style={{ fontSize: "14px", color: "#888" }}>
                        {currentOrder?.orderType === "subscription"
                          ? `已开通 ${plans.find(p => p.id === currentOrder?.subscriptionTier)?.title || currentOrder?.subscriptionTier} 套餐`
                          : `已充值 ¥${currentOrder?.amountCny} 元`}
                      </p>
                    </div>
                  ) : (
                    // 等待支付面板
                    <div className="qr-pay-panel">
                      <div
                        className="sub-title"
                        onClick={() => {
                          clearAllTimers();
                          setSelectedPayMethod(null);
                          setSelectedAmount("");
                          setCurrentOrder(null);
                          setWaitingForPayment(false);
                        }}
                      >
                        {" "}
                        <LeftOutlined
                          style={{
                            fontSize: "18px",
                            color: "#888",
                          }}
                        />
                        <span style={{ marginLeft: "8px" }}>返回</span>
                      </div>
                      <div className="pri-code-wrapper">
                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            justifyContent: "center",
                            padding: "40px 0",
                          }}
                        >
                          {isCreatingOrder ? (
                            <LoadingOutlined
                              style={{ fontSize: "48px", color: "#1890ff", marginBottom: "24px" }}
                            />
                          ) : (
                            <AlipayOutlined
                              style={{ fontSize: "64px", color: "#1677ff", marginBottom: "24px" }}
                            />
                          )}
                          <p style={{ fontSize: "18px", color: "#e0e0e0", marginBottom: "8px" }}>
                            {isCreatingOrder ? "正在创建订单..." : "已跳转到支付宝收银台"}
                          </p>
                          {!isCreatingOrder && (
                            <p style={{ fontSize: "14px", color: "#888", textAlign: "center" }}>
                              请在新打开的页面中完成支付，支付完成后此页面将自动更新
                            </p>
                          )}
                        </div>
                        <p className="qr-desc">
                          {currentOrder?.orderType === "subscription"
                            ? `订阅 ${plans.find(p => p.id === currentOrder?.subscriptionTier)?.title || ""} 支付宝 — ¥${currentOrder.amountCny}`
                            : `积分充值 支付宝 — ${currentOrder ? `¥${currentOrder.amountCny}` : (selectedAmount || `¥${customAmount}`)}`}
                        </p>
                      </div>
                      <div className="qr-actions">
                        <Button
                          className="paid-btn"
                          disabled={isCreatingOrder}
                          onClick={async () => {
                            if (!currentOrder) return;
                            try {
                              const status = await getPaymentOrderStatus(
                                currentOrder.orderNo,
                              );
                              if (status.status === "paid") {
                                clearAllTimers();
                                setWaitingForPayment(false);
                                setPaymentSuccess(true);
                                message.success(currentOrder?.orderType === "subscription" ? "订阅成功！" : "充值成功！");
                              } else {
                                message.info("暂未检测到支付，请稍后再试");
                              }
                            } catch (err) {
                              handleApiError(err);
                            }
                          }}
                        >
                          我已完成支付
                        </Button>
                        <Button
                          className="reopen-pay-btn"
                          disabled={isCreatingOrder}
                          onClick={() => {
                            if (currentOrder?.qrCodeUrl) {
                              window.open(currentOrder.qrCodeUrl, "_blank");
                            }
                          }}
                        >
                          重新打开支付页面
                        </Button>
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

        {/* 积分充值区（仅在多卡片模式下显示） */}
        {layoutMode === "multiCard" && (
          <div className="credits-section">
            <div className="credits-section-inner">
              <div className="credits-info">
                <h3>积分充值</h3>
                <p>按量购买，即充即用 · 所有等级通用 · 大额赠送最高 30%</p>
              </div>
              <Button
                className="credits-btn"
                onClick={() => handleCardButtonClick("prepaid")}
              >
                充值积分
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PricingModal;
