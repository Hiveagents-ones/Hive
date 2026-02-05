import {
  Button,
  Input,
  message as messageAnt,
  Spin,
  Form,
  Segmented,
  Checkbox,
} from "antd";
import { useState, useEffect, useRef } from "react";
import logoDay from "../../assets/logo-day.png";
import logoNight from "../../assets/logo-night.png";
import loginIcon1 from "../../assets/login-icon1.png";
import { useNavigate, useLocation } from "react-router-dom";
import type { Message, Requirement } from "../../components";
import type { CheckboxProps } from "antd";
import { AnimatedThemeToggler } from "../../components";
import {
  UserOutlined,
  LockOutlined,
  WechatOutlined,
  QqOutlined,
  EllipsisOutlined,
  GiftOutlined,
  GithubOutlined,
  ReloadOutlined,
  AppleOutlined,
  GoogleOutlined,
  MailOutlined,
} from "@ant-design/icons";
import { QRCodeSVG } from "qrcode.react";
import {
  // initiateOAuthLogin,
  phoneLogin,
  sendVerificationCode,
  emailLogin,
  sendEmailVerificationCode,
  // type OAuthProvider,
} from "../../api/auth";
import CustomAlert from "@/components/CustomAlert/CustomAlert";
import "./StartUsingPage.css"; // 样式文件
const layout = {
  labelCol: { span: 8 },
  wrapperCol: { span: 16 },
};
const REMEMBER = "remember";
const PHONE_NUMBER = "phone_number";
/**
 * StartUsingPage - 首页
 */
export interface StartUsingPageProps {}
export function StartUsingPage({}: StartUsingPageProps) {
  const [form] = Form.useForm();
  const [messageApi, contextHolder] = messageAnt.useMessage();
  const navigate = useNavigate();
  const location = useLocation();
  const [isDark, setIsDark] = useState(false);
  const [loginIcon, setLoginIcon] = useState(false);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tooltip, setTooltip] = useState(false);
  const [phone, setPhone] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  // 二维码状态：内容、是否超时、倒计时
  const [qrContent, setQrContent] = useState<string>("https://www.example.com");
  const [isExpired, setIsExpired] = useState<boolean>(false);
  const [, setCountdown] = useState<number>(60); // 1分钟
  const timerRef = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);
  const [codeCountdown, setCodeCountdown] = useState(0);
  const phoneReg = /^1[3-9]\d{9}$/;
  const emailReg = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  const [email, setEmail] = useState("");
  const [loginMode, setLoginMode] = useState<"phone" | "email">("phone");
  const [, setActiveKey] = useState<string>("qq");
  const defaultLogo = isDark ? logoNight : logoDay;
  const codeTimerRef = useRef<number | null>(null);
  // 1. 状态管理：悬浮索引、选中索引（默认选中第二个图标，对应QQ）
  const [hoverIndex, setHoverIndex] = useState<number>(2);
  const [activeIndex, setActiveIndex] = useState<number>(2);
  // 2. Ref引用：存储图标DOM节点、三角形DOM节点
  const iconRefs = useRef<(HTMLDivElement | null)[]>([]);
  const triangleRef = useRef<HTMLDivElement>(null);

  const [rememberStatus, setRememberStatus] = useState<boolean>(false);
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

  // OAuth 登录处理
  // const handleOAuthLogin = async (provider: OAuthProvider) => {

  //   try {
  //     await initiateOAuthLogin(provider);
  //   } catch (error) {
  //     messageApi.error(`${provider} 登录失败，请重试`);
  //   }
  // };

  // 登录方式列表
  const loginTypes = [
    {
      id: 0,
      key: "wechatOutlined",
      icon: <WechatOutlined className="third-icon-page" />,
      name: "微信",
      // onClick: () => handleWeiQq("weixin"),
      onClick: () => {
        setLoginIcon(false), setTooltip(true), setMore(false);
      },
    },
    {
      id: 1,
      key: "qqOutlined",
      icon: <QqOutlined className="third-icon-page" />,
      // onClick: () => handleWeiQq("qq"),
      onClick: () => {
        setLoginIcon(false), setTooltip(true), setMore(false);
      },
      name: "QQ",
    },
    {
      id: 2,
      key: "img",
      icon: <img src={loginIcon1} />,
      onClick: () => {
        console.log("loginMode", loginMode);

        if (loginMode === "email") {
          setLoginIcon(false), setTooltip(false), setMore(false);
        } else {
          setLoginIcon(false), setTooltip(true), setMore(false);
        }
      },
      name: "GitHub",
    },
    {
      id: 3,
      key: "githubOutlined",
      icon: <GithubOutlined className="third-icon-page" />,
      name: "GitHub",
      // onClick: () => handleOAuthLogin("github"),
      onClick: () => {
        setLoginIcon(false), setTooltip(true), setMore(false);
      },
    },

    {
      id: 4,
      key: "ellipsisOutlined",
      icon: <EllipsisOutlined className="third-icon-page" />,
      name: "更多",
      onClick: () => {
        setLoginIcon(false), setMore(false);
      },
      // onClick: () => {
      //   setMore(true), setLoginIcon(false);
      // },
    },
  ];
  const { messages = [], requirements = [] } = (location.state || {}) as {
    messages?: Message[];
    requirements?: Requirement[];
  };
  // 3. 计算三角形位置：依赖hoverIndex/activeIndex变化
  useEffect(() => {
    // 优先取悬浮索引，悬浮消失则取选中/默认索引
    const currentIndex = hoverIndex !== -1 ? hoverIndex : activeIndex;
    const targetIcon = iconRefs.current[currentIndex];

    const triangle = triangleRef.current;

    if (targetIcon && triangle) {
      // 计算图标中心位置，让三角形居中对齐
      const iconLeft = targetIcon.offsetLeft + targetIcon.offsetWidth / 2 - 3;
      triangle.style.left = `${iconLeft}px`;
    }
  }, [hoverIndex, activeIndex]);
  // 清理验证码倒计时定时器
  useEffect(() => {
    return () => {
      if (codeTimerRef.current) {
        clearInterval(codeTimerRef.current);
      }
    };
  }, []);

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
  // const handleWeiQq = (type: any) => {
  //   handleOAuthLogin(type);
  //   setLoginIcon(true);
  //   generateQrCode();
  //   // 卸载时清除定时器
  //   return () => {
  //     if (timerRef.current) clearTimeout(timerRef.current);
  //     if (intervalRef.current) clearInterval(intervalRef.current);
  //   };
  // };
  const handleOnTypes = (item: any, index: number) => {
    setActiveIndex(index);
    setActiveKey(item.key);
    item.onClick();
  };
  // const handleSwitchLogin = (value: string) => {
  //   setLoginMode(value as "phone" | "email");
  //   setTooltip(false);
  //   form.resetFields()
  // };
  const onFinish = async (values: any) => {
    const verificationCode = values.verificationCode;
    const invitationCode = values.invitationCode || "";

    try {
      setLoading(true);
      if (loginMode === "phone") {
        const phoneValue = values.phone;
        await phoneLogin(phoneValue, verificationCode, invitationCode);
      } else {
        const emailValue = values.email;
        await emailLogin(emailValue, verificationCode, invitationCode);
      }
      messageApi.success("登录成功！");
      handleLoginSuccess();
      setLoading(false);
      navigate("/", {
        state: { messages, requirements },
      });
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
  const showModal = () => {
    setIsModalOpen(true);
  };

  const onChangeRememberStatus: CheckboxProps["onChange"] = (e) => {
    const checked = e.target.checked;
    setRememberStatus(checked);

    if (!checked) {
      // 取消记住我时，清空localStorage中的手机号
      localStorage.removeItem(PHONE_NUMBER);
      localStorage.removeItem(REMEMBER);
    }
  };

  const handleLoginSuccess = () => {
    if (rememberStatus) {
      localStorage.setItem(REMEMBER, "true");
      localStorage.setItem(PHONE_NUMBER, phone);
    } else {
      localStorage.setItem(REMEMBER, "false");
    }
  };

  useEffect(() => {
    if (localStorage.getItem(REMEMBER) === "true") {
      setPhone(localStorage.getItem(PHONE_NUMBER) || "");
      setRememberStatus(true);
    }
  }, []);
  return (
    <div className="page-container">
      {contextHolder}
      {/* 左侧区域 */}
      <div className="left-section">
        <div className="logo">ONES</div>
        <div className="debug-text">
          <p style={{ fontWeight: "bold" }}>我们是</p>
          {/* <WordRotate words={["注重交付质量的低门槛多智能", "体协作平台"]} /> */}
          <p>注重交付质量的低门槛多智能</p>
          <p>体协作平台</p>
        </div>
      </div>
      <div style={{ position: "fixed", top: "30px", right: "30px" }}>
        <AnimatedThemeToggler />
      </div>
      {/* 右侧区域 */}
      <div className="right-section">
        {tooltip && <CustomAlert />}
        {isModalOpen && !loginIcon && !more ? (
          <div className="content-wrapper">
            <div className="login-title">欢迎回来</div>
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
              form={form} // 绑定表单实例
              {...layout}
              name="nest-messages"
              onFinish={onFinish}
              style={{ maxWidth: 600 }}
              autoComplete="off"
            >
              {loginMode === "phone" ? (
                <Form.Item name={["phone"]} label="">
                  <Input
                    prefix={<UserOutlined className="login-card-input" />}
                    placeholder="请输入手机号"
                    onChange={(e) => setPhone(e.target.value)}
                    className="login-input"
                    defaultValue={phone}
                  />
                </Form.Item>
              ) : (
                <Form.Item name={["email"]} label="">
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
              {loginMode === "phone" && (
                <Form.Item label={null} wrapperCol={{ span: 24 }}>
                  <Checkbox
                    style={{ color: "var(--color-btn-primary-bg)" }}
                    checked={rememberStatus}
                    onChange={onChangeRememberStatus}
                  >
                    记住我
                  </Checkbox>
                </Form.Item>
              )}

              <Form.Item label={null}>
                <Button
                  type="primary"
                  htmlType="submit"
                  className="login-btn"
                  loading={loading}
                >
                  {loading ? "登录中" : "登录"}
                </Button>
              </Form.Item>
            </Form>
          </div>
        ) : loginIcon ? (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <div className="login-title">扫码登录</div>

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
        ) : more ? (
          <div style={{ textAlign: "center", marginBottom: "150px" }}>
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
          <div className="content-wrapper">
            <h2
              style={{
                fontWeight: "bold",
                fontSize: "30px",
                color: "var(--color-text-link)",
              }}
            >
              开始使用
            </h2>
            <Button
              type="primary"
              className="start-btn"
              onClick={() => showModal()}
            >
              登录
            </Button>
          </div>
        )}
        {isModalOpen && (
          <div>
            <div className="split-line-text">
              <div className="triangle" ref={triangleRef}></div>
            </div>

            {/* 第三方登录 */}
            {/* 登录方式图标区域 */}
            <div className="icon-group">
              {loginTypes.map((item, index) => (
                <div
                  key={item.key}
                  style={{
                    width: "60px",
                    height: "60px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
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
          </div>
        )}

        <div className="footer">
          <div className="start-image-page">
            <img src={defaultLogo} alt="Logo" className="start-image" />
          </div>
          <span>使用条款</span> |<span>隐私政策</span>
        </div>
      </div>
    </div>
  );
}

export default StartUsingPage;
