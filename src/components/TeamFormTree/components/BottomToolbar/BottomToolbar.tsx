import {
  useState,
  useRef,
  useCallback,
  useMemo,
  forwardRef,
  useImperativeHandle,
} from "react";
import { flushSync } from "react-dom";
import { Slider, Button } from "antd";
import {
  SettingOutlined,
  HomeOutlined,
  ClockCircleOutlined,
} from "@ant-design/icons";
import {
  motion,
  useMotionValue,
  useTransform,
  useSpring,
  type MotionValue,
} from "motion/react";
import styles from "./BottomToolbar.module.css";
import { useDarkModeValue } from "@/hooks/useDarkMode";
import { AnimatedThemeToggler } from "@/components/AnimatedThemeToggler/AnimatedThemeToggler";
import magicPen from "@/assets/tool-bar-magic-pen.png";
import greetings from "@/assets/tool-bar-greetings.png";
import darkMagicPen from "@/assets/tool-bar-dark-magic-pen.png";
import darkGreetings from "@/assets/tool-bar-dark-greetings.png";
import type {
  ToolType,
  ToolModelType,
  BottomToolbarProps,
  BottomToolbarRef,
} from "./BottomToolbar.types";

import {
  DEFAULT_ICON_SIZE,
  DEFAULT_MAGNIFICATION,
  DEFAULT_DISTANCE,
} from "./BottomToolbar.constants";

// DockIcon 组件 - 实现类似Dock的放大效果
interface DockIconProps {
  children: React.ReactNode;
  toolName: string;
  mouseX: MotionValue<number>;
  iconSize?: number;
  iconMagnification?: number;
  iconDistance?: number;
  disableMagnification?: boolean;
  className?: string;
  onClick?: (toolName: string) => void;
  isSelected?: boolean;
}

function DockIcon({
  children,
  toolName,
  mouseX,
  iconSize = DEFAULT_ICON_SIZE,
  iconMagnification = DEFAULT_MAGNIFICATION,
  iconDistance = DEFAULT_DISTANCE,
  disableMagnification = false,
  className,
  onClick,
  isSelected,
}: DockIconProps) {
  const ref = useRef<HTMLDivElement>(null);

  const distanceCalc = useTransform(mouseX, (val: number) => {
    if (!ref.current || disableMagnification) return Infinity;
    const bounds = ref.current.getBoundingClientRect();
    return val - bounds.x - bounds.width / 2;
  });

  const targetSize = disableMagnification ? iconSize : iconMagnification;

  const sizeTransform = useTransform(
    distanceCalc,
    [-iconDistance, 0, iconDistance],
    [iconSize, targetSize, iconSize],
  );

  const scaleSize = useSpring(sizeTransform, {
    mass: 0.1,
    stiffness: 150,
    damping: 12,
  });

  const handleClick = () => {
    onClick?.(toolName);
  };

  return (
    <motion.div
      ref={ref}
      className={`${styles.toobarItem} ${className || ""} ${
        isSelected ? styles.selected : ""
      }`}
      onClick={handleClick}
      style={{
        width: scaleSize,
        height: scaleSize,
        minWidth: iconSize,
        minHeight: iconSize,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        transition: "none",
      }}
    >
      {children}
    </motion.div>
  );
}

// 禁用动画的ThemeToggler包装器
function DisabledAnimationThemeToggler({
  iconSize,
  iconColor,
}: {
  iconSize: number;
  iconColor: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        cursor: "pointer",
        pointerEvents: "auto",
      }}
    >
      <AnimatedThemeToggler
        iconSize={iconSize}
        iconColor={iconColor}
        style={{
          cursor: "pointer",
          transition: "none",
          transform: "none",
          animation: "none",
        }}
        className={styles.themeIconNoAnimation}
      />
    </div>
  );
}

// 导出独立的模式切换组件
export interface ModelSwitchProps {
  model: ToolModelType;
  onModelChange: (model: ToolModelType) => void;
  className?: string;
  style?: React.CSSProperties;
  ref?: React.Ref<HTMLDivElement>;
}

export const ModelSwitch = forwardRef<HTMLDivElement, ModelSwitchProps>(
  ({ model, onModelChange, className = "", style = {} }, ref) => {
    return (
      <div
        ref={ref}
        className={`${styles.toolbarTypeBody} ${className}`}
        style={style}
        data-model={model}
      >
        <div
          className={`${styles.toolbarTypeItem} ${
            model === "edit" ? styles.toolbarTypeItemActive : ""
          } `}
          onClick={() => onModelChange("edit")}
          tabIndex={0}
        >
          编辑
        </div>
        <div
          className={`${styles.toolbarTypeItem} ${
            model === "view" ? styles.toolbarTypeItemActive : ""
          } `}
          onClick={() => onModelChange("view")}
          tabIndex={0}
        >
          浏览
        </div>
      </div>
    );
  },
);

ModelSwitch.displayName = "ModelSwitch";

const BottomToolbar = forwardRef<BottomToolbarRef, BottomToolbarProps>(
  (
    {
      defaultSelectedTool = "",
      selectedTool: externalSelectedTool,
      sliderValue: externalSliderValue,
      onToolClick,
      onSelectedToolChange,
      onToolModelChange,
      onSliderChange,
      onConfirmClick,
      showConfirmButton = true,
      confirmButtonText = "确认，下一步",
      confirmButtonDisabled = false,
      allowDeselect = false,
      zIndex = 1,
      iconSize = DEFAULT_ICON_SIZE,
      iconMagnification = DEFAULT_MAGNIFICATION,
      iconDistance = DEFAULT_DISTANCE,
      model: externalModel,
    },
    ref,
  ) => {
    const isDarkMode = useDarkModeValue();

    // 判断是否为受控模式
    const isSelectedToolControlled = externalSelectedTool !== undefined;
    const isModelControlled = externalModel !== undefined;
    const isSliderControlled = externalSliderValue !== undefined;

    // 内部状态用于非受控模式
    const [internalSelectedTool, setInternalSelectedTool] = useState<ToolType>(
      defaultSelectedTool as ToolType,
    );
    const [internalModel, setInternalModel] = useState<ToolModelType>("edit");
    const [internalSliderValue, setInternalSliderValue] = useState<number>(30);

    // 确定当前使用的值
    const selectedTool = isSelectedToolControlled
      ? externalSelectedTool
      : internalSelectedTool;

    const model = isModelControlled ? externalModel : internalModel;

    const sliderValue = isSliderControlled
      ? externalSliderValue
      : internalSliderValue;

    // 使用 motion 的鼠标位置追踪
    const mouseX = useMotionValue(Infinity);

    // 模式切换区域的ref
    const modelSwitchRef = useRef<HTMLDivElement>(null);

    // 暴露获取模式切换区域位置的方法
    useImperativeHandle(ref, () => ({
      getModelSwitchRect: () => {
        if (modelSwitchRef.current) {
          return modelSwitchRef.current.getBoundingClientRect();
        }
        return null;
      },
    }));

    const handleToolClick = useCallback(
      async (toolName: ToolType) => {
        // 特殊处理 theme 工具
        if (toolName === "theme") {
          return;
        }

        const newSelectedTool =
          allowDeselect && selectedTool === toolName ? "" : toolName;

        // 根据受控/非受控模式处理状态更新
        if (isSelectedToolControlled) {
          // 受控模式：只调用回调，不更新内部状态
          onSelectedToolChange?.(newSelectedTool);
        } else {
          // 非受控模式：更新内部状态
          setInternalSelectedTool(newSelectedTool);
        }

        // 总是调用外部回调（兼容旧API）
        onToolClick?.(newSelectedTool);

        // 使用 View Transitions API 实现圆形扩散动画
        if (document.startViewTransition) {
          await document.startViewTransition(() => {
            flushSync(() => {
              // 不需要在这里更新状态
            });
          }).ready;

          const x = window.innerWidth / 2;
          const y = window.innerHeight;
          const maxRadius = Math.hypot(x, y);

          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${maxRadius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 400,
              easing: "ease-in-out",
              pseudoElement: "::view-transition-new(root)",
            },
          );
        }
      },
      [
        selectedTool,
        allowDeselect,
        isSelectedToolControlled,
        onSelectedToolChange,
        onToolClick,
      ],
    );

    const handleSliderChange = (value: number) => {
      if (!isSliderControlled) {
        setInternalSliderValue(value);
      }
      onSliderChange?.(value);
    };

    const handleConfirmClick = () => {
      onConfirmClick?.();
    };

    // 处理鼠标移动
    const handleMouseMove = (e: React.MouseEvent) => {
      mouseX.set(e.pageX);
    };

    const handleMouseLeave = () => {
      mouseX.set(Infinity);
    };

    // 模式切换
    const handleModelChange = (newModel: ToolModelType) => {
      if (!isModelControlled) {
        setInternalModel(newModel);
      }
      onToolModelChange?.(newModel);
    };

    // 自定义Slider样式
    const sliderStyle = useMemo(
      () => ({
        dot: { display: "none" },
        track: {
          backgroundColor: "var(--v-toolbar-slider-color)",
        },
        rail: {
          backgroundColor: "rgba(44, 152, 152, 0.2)",
        },
      }),
      [],
    );

    return (
      <div
        className={styles.bottomToolbarContainer}
        style={{ zIndex }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        <div className={styles.bottomToolbarBody}>
          <div className={styles.toolbarList}>
            <div className={styles.toolbarItemBody}>
              {/* Setting 图标 */}
              <DockIcon
                toolName="setting"
                mouseX={mouseX}
                iconSize={iconSize}
                iconMagnification={iconMagnification}
                iconDistance={iconDistance}
                onClick={() => handleToolClick("setting")}
                isSelected={selectedTool === "setting"}
              >
                <SettingOutlined style={{ fontSize: 20 }} />
              </DockIcon>

              {/* History 图标 */}
              <DockIcon
                toolName="history"
                mouseX={mouseX}
                iconSize={iconSize}
                iconMagnification={iconMagnification}
                iconDistance={iconDistance}
                onClick={() => handleToolClick("history")}
                isSelected={selectedTool === "history"}
              >
                <ClockCircleOutlined style={{ fontSize: 20 }} />
              </DockIcon>

              {/* Home 图标 */}
              <DockIcon
                toolName="home"
                mouseX={mouseX}
                iconSize={iconSize}
                iconMagnification={iconMagnification}
                iconDistance={iconDistance}
                onClick={() => handleToolClick("home")}
                isSelected={selectedTool === "home"}
              >
                <HomeOutlined style={{ fontSize: 20 }} />
              </DockIcon>

              {/* Theme Toggler */}
              <DockIcon
                toolName="theme"
                mouseX={mouseX}
                iconSize={iconSize}
                iconMagnification={iconMagnification}
                iconDistance={iconDistance}
                disableMagnification={false}
                isSelected={selectedTool === "theme"}
                className={styles.themeIconWrapper}
              >
                <DisabledAnimationThemeToggler
                  iconSize={20}
                  iconColor="var(--v-toolbar-item-color)"
                />
              </DockIcon>
            </div>

            <div
              className={`${styles.toolbarItemBody} ${styles.toolbarItemBodyCenter}`}
            >
              {/* Reset 图标 */}
              <DockIcon
                toolName="reset"
                mouseX={mouseX}
                iconSize={iconSize}
                iconMagnification={iconMagnification}
                iconDistance={iconDistance}
                onClick={() => handleToolClick("reset")}
                isSelected={selectedTool === "reset"}
              >
                <img
                  src={isDarkMode ? darkMagicPen : magicPen}
                  alt="reset"
                  className={styles.toolbarIcon}
                />
              </DockIcon>

              {/* 模式切换 */}
              <ModelSwitch
                ref={modelSwitchRef}
                model={model}
                onModelChange={handleModelChange}
              />

              <div className={styles.toobarSlider}>
                <div className={styles.silder}>
                  <Slider
                    tooltip={{ open: false }}
                    value={sliderValue}
                    onChange={handleSliderChange}
                    styles={sliderStyle}
                  />
                </div>
                <div>{Math.round(sliderValue)}%</div>
              </div>

              {/* Help 图标 */}
              <DockIcon
                toolName="help"
                mouseX={mouseX}
                iconSize={iconSize}
                iconMagnification={iconMagnification}
                iconDistance={iconDistance}
                onClick={() => handleToolClick("help")}
                isSelected={selectedTool === "help"}
              >
                <img
                  src={isDarkMode ? darkGreetings : greetings}
                  alt="greetings"
                  className={styles.toolbarIcon}
                />
              </DockIcon>
            </div>
          </div>

          {showConfirmButton && (
            <div className={styles.toobarBtn}>
              <Button
                type="primary"
                shape="round"
                className={styles.submitBtn}
                onClick={handleConfirmClick}
                disabled={confirmButtonDisabled}
              >
                <span className={styles.submitText}>
                  {confirmButtonText.split("，")[0]}，
                </span>
                {confirmButtonText.split("，")[1]}
                {[...Array(20)].map((_, index) => (
                  <span key={index} className={styles.dot} />
                ))}
                <div className={styles.diamondLeftTop}></div>
                <div className={styles.diamondRightBottom}></div>
              </Button>
            </div>
          )}
        </div>
      </div>
    );
  },
);

BottomToolbar.displayName = "BottomToolbar";

export default BottomToolbar;
