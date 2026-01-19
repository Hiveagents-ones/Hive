import { motion } from "framer-motion";
import type { ReactNode } from "react";

interface FadeTransitionProps {
  children: ReactNode;
  className?: string;
  /**
   * 动画强度
   * - subtle: 轻微
   * - moderate: 适中 (默认)
   * - strong: 强烈
   */
  intensity?: "subtle" | "moderate" | "strong";
}

const PageTransition: React.FC<FadeTransitionProps> = ({
  children,
  className = "",
  intensity = "moderate",
}) => {
  // 根据强度配置参数 - 使用合法的缓动函数
  const getAnimationConfig = () => {
    const configs = {
      subtle: {
        opacityIn: 0.6, // 初始透明度
        opacityOut: 0.3, // 退出透明度
        durationIn: 0.5, // 淡入时长
        durationOut: 0.4, // 淡出时长
        easeIn: "easeOut" as const, // 合法缓动函数
        easeOut: "easeIn" as const,
      },
      moderate: {
        opacityIn: 0,
        opacityOut: 0,
        durationIn: 1,
        durationOut: 0.9,
        easeIn: "easeOut" as const,
        easeOut: "easeIn" as const,
      },
      strong: {
        opacityIn: 0,
        opacityOut: 0,
        durationIn: 1.5,
        durationOut: 1.4,
        easeIn: "circOut" as const,
        easeOut: "circIn" as const,
      },
    };

    return configs[intensity];
  };

  const config = getAnimationConfig();

  return (
    <motion.div
      initial={{ opacity: config.opacityIn }}
      animate={{ opacity: 1 }}
      exit={{ opacity: config.opacityOut }}
      transition={{
        opacity: {
          duration: config.durationIn,
          ease: config.easeIn,
        },
      }}
      className={className}
      style={{
        width: "100%",
        height: "100%",
        position: "relative",
        willChange: "opacity",
      }}
    >
      {children}
    </motion.div>
  );
};
export default PageTransition;
