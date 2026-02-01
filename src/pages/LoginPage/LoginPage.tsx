import {
  Button,
  Input,
  Typography,
  message as messageAnt,
  Modal,
  Spin,
  Form,
  Segmented,
} from "antd";
import { QRCodeSVG } from "qrcode.react";
import { useState, useEffect, useRef } from "react";
// import { useNavigate, useLocation } from "react-router-dom";
// import type { Message, Requirement } from "../../components";
import {
  UserOutlined,
  LockOutlined,
  EllipsisOutlined,
  WechatOutlined,
  QqOutlined,
  GiftOutlined,
  GithubOutlined,
  GoogleOutlined,
  AppleOutlined,
  ReloadOutlined,
  MailOutlined,
  MobileOutlined,
} from "@ant-design/icons";
import loginIcon1 from "../../assets/login-icon1.png";
import {
  // initiateOAuthLogin,
  phoneLogin,
  sendVerificationCode,
  emailLogin,
  sendEmailVerificationCode,
  // type OAuthProvider,
} from "../../api/auth";
import CustomAlert from "@/components/CustomAlert/CustomAlert";
import { MagicCard } from "@/components";
import loginModalIcon from "../../../src/assets/loginModal-icon.png";
import "./LoginPage.css"; // 样式文件
const { Text } = Typography;
const layout = {
  labelCol: { span: 8 },
  wrapperCol: { span: 16 },
};
/**
 * LoginPage - 登录弹窗组件
 * 可作为独立页面使用，也可作为弹窗嵌入其他页面
 */
export interface LoginPageProps {
  /** 外部控制弹窗开关（可选，默认为 true） */
  open?: boolean;
  /** 关闭弹窗回调（可选） */
  onClose?: () => void;
  /** 登录成功后的回调函数，可以在这里执行页面刷新等操作 */
  onLoginSuccess?: () => void;
}
export function LoginPage({ open, onClose, onLoginSuccess }: LoginPageProps) {
  const [messageApi, contextHolder] = messageAnt.useMessage();
  // const navigate = useNavigate();
  // const location = useLocation();
  const [, setIsDark] = useState(false);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [tooltip, setTooltip] = useState(false);
  const [loginMode, setLoginMode] = useState<"phone" | "email">("phone");
  const [loginIcon, setLoginIcon] = useState(false);
  const [, setActiveKey] = useState<string>("qq");
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(true);
  // 验证码按钮倒计时
  const [codeCountdown, setCodeCountdown] = useState(0);
  const codeTimerRef = useRef<number | null>(null);
  const phoneReg = /^1[3-9]\d{9}$/;
  const emailReg = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  // 1. 状态管理：悬浮索引、选中索引（默认选中第二个图标，对应QQ）
  const [hoverIndex, setHoverIndex] = useState<number>(2);
  const [activeIndex, setActiveIndex] = useState<number>(2);

  // 二维码状态：内容、是否超时、倒计时
  const [qrContent, setQrContent] = useState<string>("https://www.example.com");
  const [isExpired, setIsExpired] = useState<boolean>(false);
  const [, setCountdown] = useState<number>(60); // 1分钟
  const timerRef = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);
  // 2. Ref引用：存储图标DOM节点、三角形DOM节点、图标组容器
  const iconRefs = useRef<(HTMLDivElement | null)[]>([]);
  const triangleRef = useRef<HTMLDivElement>(null);
  const iconGroupRef = useRef<HTMLDivElement>(null);
  const splitLineRef = useRef<HTMLDivElement>(null);
  // 如果外部传入 open prop，使用外部控制
  const modalOpen = open !== undefined ? open : isModalOpen;

  // OAuth 登录处理
  // const handleOAuthLogin = async (provider: OAuthProvider) => {
  //   try {
  //     await initiateOAuthLogin(provider);
  //     handleLoginSuccess();
  //   } catch (error) {
  //     messageApi.error(`${provider} 登录失败，请重试`);
  //   }
  // };
  // 3. 计算三角形位置：依赖hoverIndex/activeIndex变化
  useEffect(() => {
    // 优先取悬浮索引，悬浮消失则取选中/默认索引
    const currentIndex = hoverIndex !== -1 ? hoverIndex : activeIndex;
    const targetIcon = iconRefs.current[currentIndex];
    const triangle = triangleRef.current;
    const splitLine = triangle?.parentElement;
    const iconGroup = iconGroupRef.current;

    if (targetIcon && triangle && splitLine && iconGroup) {
      // 计算图标中心相对于split-line的位置
      const iconRect = targetIcon.getBoundingClientRect();
      const splitLineRect = splitLine.getBoundingClientRect();
      const iconCenter = iconRect.left + iconRect.width / 2 - splitLineRect.left;
      triangle.style.left = `${iconCenter}px`;
    }
  }, [hoverIndex, activeIndex]);
  // 登录方式列表
  const loginTypes = [
    {
      id: 0,
      key: "wechatOutlined",
      icon: <WechatOutlined className="third-icon-page" />,
      name: "微信",
      // onClick: () => handleWeiQq(),
      onClick: () => {
        (setLoginIcon(false), setTooltip(true), setMore(false));
      },
    },
    {
      id: 1,
      key: "qqOutlined",
      icon: <QqOutlined className="third-icon-page" />,
      // onClick: () => handleWeiQq(),
      onClick: () => {
        (setLoginIcon(false), setTooltip(true), setMore(false));
      },
      name: "QQ",
    },
    {
      id: 2,
      key: "mobile",
      icon: <MobileOutlined className="third-icon-page" />,
      onClick: () => {
        (setLoginIcon(false), setTooltip(false), setMore(false));
      },
      name: "手机/邮箱",
    },
    {
      id: 3,
      key: "githubOutlined",
      icon: <GithubOutlined className="third-icon-page" />,
      name: "GitHub",
      // onClick: () => handleOAuthLogin("github"),
      onClick: () => {
        (setLoginIcon(false), setTooltip(true), setMore(false));
      },
    },

    {
      id: 4,
      key: "ellipsisOutlined",
      icon: <EllipsisOutlined className="third-icon-page" />,
      name: "更多",
      onClick: () => {
        (setLoginIcon(false), setTooltip(true), setMore(false));
      },
      // onClick: () => {
      //   (setMore(true), setLoginIcon(false));
      // },
    },
  ];
  // const { messages = [], requirements = [] } = (location.state || {}) as {
  //   messages?: Message[];
  //   requirements?: Requirement[];
  // };

  useEffect(() => {
    const updateTheme = () => {
      setIsDark(document.documentElement.classList.contains("theme-dark"));
    };

    updateTheme();
    const observer = new MutationObserver(updateTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => observer.disconnect();
  }, []);

  // 清理验证码倒计时定时器
  useEffect(() => {
    return () => {
      if (codeTimerRef.current) {
        clearInterval(codeTimerRef.current);
      }
    };
  }, []);

  // 生成新二维码并重置计时
  const generateQrCode = () => {
    // 清除旧定时器
    if (timerRef.current) clearTimeout(timerRef.current);
    if (intervalRef.current) clearInterval(intervalRef.current);

    // 模拟接口获取二维码内容（替换为真实接口请求）
    const newContent = `login_qr_${Date.now()}`;
    setQrContent(newContent);
    setIsExpired(false);
    setCountdown(60);

    // 1分钟后标记超时
    timerRef.current = window.setTimeout(() => {
      setIsExpired(true);
    }, 60 * 1000);

    // 启动倒计时
    intervalRef.current = window.setInterval(() => {
      setCountdown((prev) => (prev <= 0 ? 0 : prev - 1));
    }, 1000);
  };

  // const handleWeiQq = () => {
  //   setLoginIcon(true);
  //   generateQrCode();
  //   setMore(false);
  //   // 卸载时清除定时器
  //   return () => {
  //     if (timerRef.current) clearTimeout(timerRef.current);
  //     if (intervalRef.current) clearInterval(intervalRef.current);
  //   };
  // };

  // 登录成功处理函数
  const handleLoginSuccess = () => {
    messageApi.success("登录成功！");
    setLoading(false);
    setIsModalOpen(false);
    onClose?.();

    // 调用登录成功回调
    if (onLoginSuccess) {
      onLoginSuccess();
    } else {
      // 默认行为：刷新当前页面
      window.location.reload();
    }
  };

  const onFinish = async (values: any) => {
    const verificationCode = values.verificationCode;
    const invitationCode = values.invitationCode || "";

    try {
      setLoading(true);
      setTooltip(false);
      if (loginMode === "phone") {
        const phoneValue = values.phone;
        await phoneLogin(phoneValue, verificationCode, invitationCode);
      } else {
        const emailValue = values.email;
        await emailLogin(emailValue, verificationCode, invitationCode);
      }
      handleLoginSuccess();
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: string } } };
      messageApi.error(err.response?.data?.error || "登录失败");
    }
    setLoading(false);
  };

  // 启动验证码倒计时
  const startCodeCountdown = () => {
    setCodeCountdown(60);
    if (codeTimerRef.current) {
      clearInterval(codeTimerRef.current);
    }
    codeTimerRef.current = window.setInterval(() => {
      setCodeCountdown((prev) => {
        if (prev <= 1) {
          if (codeTimerRef.current) {
            clearInterval(codeTimerRef.current);
            codeTimerRef.current = null;
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  // 获取验证码
  const handleGetCode = async () => {
    if (codeCountdown > 0) return; // 倒计时中不可重复点击

    if (loginMode === "phone") {
      if (!phone) {
        messageApi.warning("请先输入手机号");
        return;
      }
      if (!phoneReg.test(phone)) {
        messageApi.warning("请输入正确的手机号码");
        return;
      }

      try {
        const response = await sendVerificationCode(phone);
        messageApi.success(response.message);
        startCodeCountdown(); // 发送成功后启动倒计时
        if (response.hint) {
          messageApi.info(response.hint, 5);
        }
      } catch (error: unknown) {
        const err = error as { response?: { data?: { error?: string } } };
        messageApi.error(err.response?.data?.error || "发送验证码失败");
      }
    } else {
      if (!email) {
        messageApi.warning("请先输入邮箱");
        return;
      }
      if (!emailReg.test(email)) {
        messageApi.warning("请输入正确的邮箱地址");
        return;
      }

      try {
        const response = await sendEmailVerificationCode(email);
        messageApi.success(response.message);
        startCodeCountdown(); // 发送成功后启动倒计时
        if (response.hint) {
          messageApi.info(response.hint, 5);
        }
      } catch (error: unknown) {
        const err = error as { response?: { data?: { error?: string } } };
        messageApi.error(err.response?.data?.error || "发送验证码失败");
      }
    }
  };

  const handleOk = () => {
    setIsModalOpen(false);
    onClose?.();
  };
  const handleOnTypes = (item: any, index: number) => {
    setActiveIndex(index);
    setActiveKey(item.key);
    item.onClick();
  };
  const handleCancel = () => {
    setIsModalOpen(false);
    onClose?.();
  };

  const modalStyles = {
    content: {
      backgroundColor: "var(--color-bg-modal)",
    },
  };
  return (
    <>
      {contextHolder}
      <Modal
        closable={false}
        open={modalOpen}
        onOk={handleOk}
        width={480}
        footer={null}
        onCancel={handleCancel}
        styles={modalStyles}
        centered
      >
        <MagicCard
          className="login-magic-card"
          gradientColor="var(--color-brand-primary-lighter)"
          gradientOpacity={0.15}
        >
          {/* 表单区域 */}
          {tooltip && <CustomAlert />}
          <div className="form-card">
          <div className="card-div">
            <img src={loginModalIcon} alt="Logo" className="card-img" />
          </div>
          {!loginIcon && !more ? (
            <div>
              {" "}
              <div className="title">登录</div>
              <div className="login-mode-switch">
                <Segmented
                  className="login-segmented"
                  options={[
                    { label: "手机登录", value: "phone", icon: <UserOutlined /> },
                    { label: "邮箱登录", value: "email", icon: <MailOutlined /> },
                  ]}
                  value={loginMode}
                  onChange={(value) => {
                    setLoginMode(value as "phone" | "email");
                    setTooltip(false);
                  }}
                />
              </div>
              <Form
                name="nest-messages"
                onFinish={onFinish}
                style={{ width: "100%" }}
                autoComplete="off"
              >
                {loginMode === "phone" ? (
                  <Form.Item name={["phone"]} label="">
                    <Input
                      prefix={<UserOutlined className="login-card-input" />}
                      placeholder="请输入手机号"
                      onChange={(e) => setPhone(e.target.value)}
                      className="login-input"
                    />
                  </Form.Item>
                ) : (
                  <Form.Item
                    name={["email"]}
                    label=""
                    // rules={[
                    //   {
                    //     required: true,
                    //     message: "请输入邮箱",
                    //   },
                    // ]}
                  >
                    <Input
                      prefix={<MailOutlined className="login-card-input" />}
                      placeholder="请输入邮箱"
                      onChange={(e) => setEmail(e.target.value)}
                      className="login-input"
                    />
                  </Form.Item>
                )}
                <Form.Item
                  name={["verificationCode"]}
                  label=""
                  rules={[
                    {
                      required: true,
                      message: "验证码有误，请重试。",
                    },
                  ]}
                  className="code-input-item"
                >
                  {/* 验证码输入框 + 获login取按钮 */}
                  <div className="login-wrapper">
                    <Input
                      className="login-wrapper-input"
                      prefix={<LockOutlined className="login-card-input" />}
                      placeholder="请输入验证码"
                    />{" "}
                    <Button
                      onClick={handleGetCode}
                      className="code-btn"
                      disabled={codeCountdown > 0}
                    >
                      {codeCountdown > 0 ? `${codeCountdown}s` : "获取验证码"}
                    </Button>
                  </div>
                </Form.Item>

                <Form.Item
                  name={["invitationCode"]}
                  label=""
                  // rules={[
                  //   {
                  //     required: true,
                  //     message: "请输入邀请码",
                  //   },
                  // ]}
                >
                  <Input
                    prefix={<GiftOutlined className="login-card-input" />}
                    placeholder="请输入邀请码"
                    className="login-input"
                  />
                </Form.Item>

                <Form.Item label={null}>
                  <Button
                    type="primary"
                    htmlType="submit"
                    className="model-btn"
                    loading={loading}
                  >
                    {loading ? "登录中" : "登录"}
                  </Button>
                </Form.Item>
              </Form>
            </div>
          ) : more ? (
            <div style={{ margin: "100px auto" }}>
              <Button
                className="login-button"
                type="primary"
                icon={<GoogleOutlined className="login-card-button" />}
              >
                继续使用 Google登录
              </Button>
              <br />
              <Button
                className="login-button"
                type="primary"
                icon={<AppleOutlined className="login-card-button" />}
              >
                继续使用 Apple登录
              </Button>
            </div>
          ) : (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <div className="model-title">扫码登录</div>
              {!isExpired ? (
                <>
                  <QRCodeSVG
                    value={qrContent}
                    size={200}
                    bgColor="#fff"
                    fgColor="#000"
                    level="M"
                  />
                  <Input
                    prefix={<GiftOutlined className="login-card-input" />}
                    placeholder="请输入邀请码"
                    value={phone}
                    style={{ marginTop: "30px" }}
                    onChange={(e) => setPhone(e.target.value)}
                    className="login-input"
                  />
                </>
              ) : (
                <div style={{ position: "relative" }}>
                  {" "}
                  <QRCodeSVG
                    value={qrContent}
                    size={200}
                    bgColor="#fff"
                    fgColor="#000"
                    level="M"
                    style={{ marginLeft: "120px" }}
                  />
                  <Input
                    prefix={<GiftOutlined className="login-card-input" />}
                    placeholder="请输入邀请码"
                    value={phone}
                    style={{ marginTop: "30px" }}
                    onChange={(e) => setPhone(e.target.value)}
                    className="login-input"
                  />
                  <div className="qr-expired-wrapper" onClick={generateQrCode}>
                    {/* 刷新图标+文字 */}
                    <Spin
                      indicator={
                        <ReloadOutlined
                          className="reload-icon"
                          style={{ fontSize: "50px" }}
                          spin={false}
                        />
                      }
                      className="reload-spin"
                    />
                    <span className="reload-text">刷新二维码</span>
                  </div>
                </div>
              )}
            </div>
          )}
          </div>
          <div className="split-line-model" ref={splitLineRef}>
            <div className="triangle-model" ref={triangleRef}></div>
          </div>
          <div className="icon-group" ref={iconGroupRef}>
            {loginTypes.map((item, index) => (
              <div
                key={item.key}
                // 动态添加active类
                // className={`icon-item ${activeKey === item.key ? "active" : ""}`}
                ref={(el) => {
                  iconRefs.current[index] = el;
                }} // 存储每个图标DOM节点
                onMouseEnter={() => setHoverIndex(index)} // 鼠标悬浮：更新悬浮索引
                onMouseLeave={() => setHoverIndex(-1)} // 鼠标离开：重置悬浮索引
                onClick={() => handleOnTypes(item, index)} // 点击：更新选中索引
              >
                {/* 图标（实际项目可替换为img/svg） */}
                <div className="icon">{item.icon}</div>
              </div>
            ))}
          </div>
          {/* 底部协议 */}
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
        </MagicCard>
      </Modal>
    </>
  );
}

export default LoginPage;
