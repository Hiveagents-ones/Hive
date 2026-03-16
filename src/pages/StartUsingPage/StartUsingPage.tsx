import { Button, message as messageAnt } from "antd";
import { useState, useEffect, useRef } from "react";
// import { useLocation } from "react-router-dom";
// import type { Message, Requirement } from "../../components";
import { AnimatedThemeToggler, LoginComponent } from "../../components";
import logoDay from "../../assets/logo-day.png";
import logoNight from "../../assets/logo-night.png";
import "./StartUsingPage.css"; // 样式文件

const REMEMBER = "remember";
const PHONE_NUMBER = "phone_number";
/**
 * StartUsingPage - 首页
 */

export function StartUsingPage() {
  const [, contextHolder] = messageAnt.useMessage();
  // const location = useLocation();

  const [, setPhone] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const codeTimerRef = useRef<number | null>(null);
  // 1. 状态管理：悬浮索引、选中索引（默认选中第二个图标，对应QQ）
  const [hoverIndex] = useState<number>(2);
  const [activeIndex] = useState<number>(2);
  // 2. Ref引用：存储图标DOM节点、三角形DOM节点
  const iconRefs = useRef<(HTMLDivElement | null)[]>([]);
  const triangleRef = useRef<HTMLDivElement>(null);
  const defaultLogo = isDark ? logoNight : logoDay;
  const [, setRememberStatus] = useState<boolean>(false);

  // const routeState = (location.state || {}) as {
  //   messages?: Message[];
  //   requirements?: Requirement[];
  // };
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
    // 核心修复：在 effect 内部复制 ref.current 到局部变量
    const timer = codeTimerRef.current;

    // 清理函数使用局部变量，而非直接访问 ref.current
    return () => {
      if (timer) {
        clearInterval(timer);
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

  useEffect(() => {
    // 异步执行 setState，避免同步级联渲染
    const initForm = () => {
      if (localStorage.getItem(REMEMBER) === "true") {
        setPhone(localStorage.getItem(PHONE_NUMBER) || "");
        setRememberStatus(true);
      }
    };
    // 延迟执行，让 React 完成当前渲染周期后再更新状态
    const timer = setTimeout(initForm, 0);
    // 清理函数：避免组件卸载前执行
    return () => clearTimeout(timer);
  }, []); // 空依赖：仅挂载时执行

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
        {isModalOpen ? (
          <div>
            <LoginComponent />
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
              onClick={() => setIsModalOpen(true)}
            >
              登录
            </Button>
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
