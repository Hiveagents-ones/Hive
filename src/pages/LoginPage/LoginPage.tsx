import { Typography, message as messageAnt, Modal } from "antd";
import { useState, useEffect, useRef } from "react";

import CustomAlert from "@/components/CustomAlert/CustomAlert";
import { LoginComponent } from "../../components";
import "./LoginPage.css"; // 样式文件
const { Text } = Typography;
/**
 * LoginPage 
 */
export interface LoginPageProps {
  /** 外部控制弹窗开关（可选，默认为 true） */
  open?: boolean;
  /** 关闭弹窗回调（可选） */
  onClose?: () => void;
  /** 登录成功后的回调函数，可以在这里执行页面刷新等操作 */
  onLoginSuccess?: (isNewUser: boolean) => void;
  /** 是否允许通过遮罩或 Escape 关闭弹窗，默认为 true */
  dismissible?: boolean;
}
export function LoginPage({
  open,
  onClose,
  onLoginSuccess,
  dismissible = true,
}: LoginPageProps) {
  const [, contextHolder] = messageAnt.useMessage();

  const [, setIsDark] = useState(false);

  const [tooltip] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(true);

  const codeTimerRef = useRef<number | null>(null);

  // 1. 状态管理：悬浮索引、选中索引（默认选中第二个图标，对应QQ）
  const [hoverIndex] = useState<number>(2);
  const [activeIndex] = useState<number>(2);

  // 2. Ref引用：存储图标DOM节点、三角形DOM节点、图标组容器
  const iconRefs = useRef<(HTMLDivElement | null)[]>([]);
  const triangleRef = useRef<HTMLDivElement>(null);
  const iconGroupRef = useRef<HTMLDivElement>(null);
  // 如果外部传入 open prop，使用外部控制
  const modalOpen = open !== undefined ? open : isModalOpen;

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
      const iconCenter =
        iconRect.left + iconRect.width / 2 - splitLineRect.left;
      triangle.style.left = `${iconCenter}px`;
    }
  }, [hoverIndex, activeIndex]);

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
    const timer = codeTimerRef.current;
    return () => {
      if (timer) {
        clearInterval(timer);
      }
      codeTimerRef.current = null;
    };
  }, []);
  

  const handleOk = () => {
    setIsModalOpen(false);
    onClose?.();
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
        keyboard={dismissible}
        maskClosable={dismissible}
        open={modalOpen}
        onOk={handleOk}
        width={650}
        footer={null}
        onCancel={dismissible ? handleCancel : undefined}
        styles={modalStyles}
        centered
      >
        {/* 表单区域 */}
        {tooltip && <CustomAlert />}
        <div>
          <LoginComponent onLoginSuccess={onLoginSuccess} />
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
      </Modal>
    </>
  );
}

export default LoginPage;
