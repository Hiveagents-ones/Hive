import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  CheckOutlined,
  CloseOutlined,
  AlipayOutlined,
  WechatOutlined,
  LeftOutlined,
  CloudOutlined,
  ReloadOutlined,
  LoadingOutlined,
  CheckCircleFilled,
} from "@ant-design/icons";
import { Button, Input, Typography, message } from "antd";
import { QRCodeSVG } from "qrcode.react";
import { LoginComponent } from "../../components";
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
type PlanType = "free" | "pro" | "max" | "prepaid";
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

  // 订单与二维码状态
  const [currentOrder, setCurrentOrder] = useState<PaymentOrder | null>(null);
  const [isCreatingOrder, setIsCreatingOrder] = useState(false);
  const [isQrExpired, setIsQrExpired] = useState<boolean>(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  // 定时器引用
  const qrTimerRef = useRef<NodeJS.Timeout | null>(null);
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
      if (qrTimerRef.current) clearTimeout(qrTimerRef.current);
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, []);

  // 清除所有定时器
  const clearAllTimers = useCallback(() => {
    if (qrTimerRef.current) {
      clearTimeout(qrTimerRef.current);
      qrTimerRef.current = null;
    }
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
            setPaymentSuccess(true);
            message.success("充值成功！");

            // 3 秒后自动关闭
            setTimeout(() => {
              if (props.handleShowModal) {
                props.handleShowModal();
              }
              resetFullState();
            }, 3000);
          } else if (status.status === "expired" || status.status === "failed") {
            clearAllTimers();
            setIsQrExpired(true);
          }
        } catch {
          // Polling error, silently continue
        }
      }, 3000);
    },
    [clearAllTimers, props],
  );

  // 创建支付订单
  const handleCreateOrder = async (method: "alipay" | "wechat") => {
    if (method === "wechat") {
      message.info("微信支付即将上线，敬请期待");
      return;
    }

    const amountCny = getAmountCny();
    if (amountCny <= 0) {
      message.warning("请选择或输入充值金额");
      return;
    }

    setIsCreatingOrder(true);
    setSelectedPayMethod(method);

    try {
      const order = await createPaymentOrder({
        amountCny,
        paymentMethod: method,
      });
      setCurrentOrder(order);
      setIsQrExpired(false);
      setPaymentSuccess(false);

      // 计算过期倒计时（从 expiredAt 计算）
      const expireMs =
        new Date(order.expiredAt).getTime() - Date.now();
      if (expireMs > 0) {
        qrTimerRef.current = setTimeout(() => {
          setIsQrExpired(true);
          if (pollTimerRef.current) {
            clearInterval(pollTimerRef.current);
            pollTimerRef.current = null;
          }
        }, expireMs);
      }

      // 开始轮询
      startPolling(order.orderNo);
    } catch (err: unknown) {
      setSelectedPayMethod(null);
      // 401 → 未登录，切到右侧登录面板
      const axiosErr = err as AxiosError;
      if (axiosErr?.response?.status === 401) {
        setPendingPayMethod(method);
        setRightPanelType("login");
      } else {
        const errorMsg =
          err instanceof Error ? err.message : "创建订单失败，请重试";
        message.error(errorMsg);
      }
    } finally {
      setIsCreatingOrder(false);
    }
  };

  // 刷新二维码（重新创建订单）
  const handleRefreshQr = async () => {
    clearAllTimers();
    if (selectedPayMethod) {
      await handleCreateOrder(selectedPayMethod);
    }
  };

  // 登录成功后回到支付面板，自动重试下单
  const handleLoginSuccess = useCallback(() => {
    setRightPanelType("payment");
    if (pendingPayMethod) {
      setPendingPayMethod(null);
      // 延迟一帧让状态更新后再发起请求
      setTimeout(() => handleCreateOrder(pendingPayMethod), 0);
    }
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
    setIsQrExpired(false);
    setPaymentSuccess(false);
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
    setIsQrExpired(false);
    setPaymentSuccess(false);
  };

  // 回到初始 4 卡片状态
  const resetToMultiCard = () => {
    clearAllTimers();
    setLayoutMode("multiCard");
    setSelectedPayMethod(null);
    setCurrentOrder(null);
    setOrderedPlans([...INITIAL_PLAN_ORDER]);
    setIsQrExpired(false);
    setPaymentSuccess(false);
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
  // 过滤显示的卡片
  const displayPlans = layoutMode === "multiCard" ? orderedPlans : [activePlan];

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
              ? "充值成功"
              : selectedPayMethod
                ? "扫码支付"
                : "找到适合你的套餐"}
          </h2>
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
                      <div className="amount-selector">
                        {["¥5", "¥10", "¥20", "¥50", "¥100"].map((amount) => (
                          <Button
                            key={amount}
                            className={`amount-btn ${selectedAmount === amount ? "selected" : ""}`}
                            onClick={() => {
                              setSelectedAmount(amount);
                              setCustomAmount("");
                            }}
                          >
                            {amount}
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
                          onClick={() => handleCreateOrder("alipay")}
                          disabled={
                            (!selectedAmount && !customAmount) || isCreatingOrder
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
                      <p style={{ fontSize: "20px", color: "#fff" }}>
                        充值成功
                      </p>
                      <p style={{ fontSize: "14px", color: "rgba(255,255,255,0.6)" }}>
                        已充值 {currentOrder?.amountCny} 元 (≈ ${currentOrder?.amountUsd} USD)
                      </p>
                    </div>
                  ) : (
                    // 二维码面板
                    <div className="qr-pay-panel">
                      <div
                        className="sub-title"
                        onClick={() => {
                          clearAllTimers();
                          setSelectedPayMethod(null);
                          setSelectedAmount("");
                          setCurrentOrder(null);
                          setIsQrExpired(false);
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
                          {/* 加载中 */}
                          {isCreatingOrder && (
                            <div
                              style={{
                                width: "250px",
                                height: "250px",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                background: "#fff",
                                borderRadius: "8px",
                              }}
                            >
                              <LoadingOutlined
                                style={{ fontSize: "40px", color: "#1890ff" }}
                              />
                            </div>
                          )}

                          {/* 二维码主体 */}
                          {!isCreatingOrder && currentOrder?.qrCodeUrl && (
                            <QRCodeSVG
                              value={currentOrder.qrCodeUrl}
                              size={250}
                              bgColor="#fff"
                              fgColor={isQrExpired ? "#999" : "#000"}
                              level="M"
                            />
                          )}

                          {/* 二维码过期遮罩 */}
                          {isQrExpired && !isCreatingOrder && (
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
                              onClick={handleRefreshQr}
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
                          disabled={isQrExpired || isCreatingOrder}
                          onClick={async () => {
                            if (!currentOrder) return;
                            try {
                              const status = await getPaymentOrderStatus(
                                currentOrder.orderNo,
                              );
                              if (status.status === "paid") {
                                clearAllTimers();
                                setPaymentSuccess(true);
                                message.success("充值成功！");
                              } else {
                                message.info("暂未检测到支付，请稍后再试");
                              }
                            } catch {
                              message.error("查询失败，请稍后再试");
                            }
                          }}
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
