import {
  useState,
  useEffect,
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

export type ToolType =
  | "setting"
  | "history"
  | "home"
  | "theme"
  | "reset"
  | "help"
  | "";

export type ToolModelType = "edit" | "view";

export interface BottomToolbarProps {
  // 初始选中的工具
  defaultSelectedTool?: ToolType;
  // 当前Slider值（受控模式）
  sliderValue?: number;
  // 工具点击回调（参数为点击后的新状态，如果是取消则返回空字符串）
  onToolClick?: (toolName: ToolType) => void;
  // 模式切换
  onToolModelChange?: (model: ToolModelType) => void;
  // Slider值变化回调
  onSliderChange?: (value: number) => void;
  // 确认按钮点击回调
  onConfirmClick?: () => void;
  // 是否显示确认按钮
  showConfirmButton?: boolean;
  // 确认按钮文本
  confirmButtonText?: string;
  // 是否禁用确认按钮
  confirmButtonDisabled?: boolean;
  // 是否允许取消选中（点击已选中的工具时取消选中）
  allowDeselect?: boolean;
  // 权重值
  zIndex?: number;
  // 图标默认大小
  iconSize?: number;
  // 图标放大大小
  iconMagnification?: number;
  // 放大效果影响距离
  iconDistance?: number;
  // 外部控制 model 状态
  model?: ToolModelType;
}

export interface BottomToolbarRef {
  getModelSwitchRect: () => DOMRect | null;
}

const DEFAULT_ICON_SIZE = 40;
const DEFAULT_MAGNIFICATION = 60;
const DEFAULT_DISTANCE = 180;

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
    [iconSize, targetSize, iconSize]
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
        transition: "none", // 禁用原有的CSS过渡
      }}
    >
      {children}
    </motion.div>
  );
}

// 禁用动画的ThemeToggler包装器 - 这是一个独立的组件
function DisabledAnimationThemeToggler({
  iconSize,
  iconColor,
}: {
  iconSize: number;
  iconColor: string;
  onClick?: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={containerRef}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        cursor: "pointer",
        pointerEvents: "auto", // 确保可以点击
      }}
    >
      <AnimatedThemeToggler
        iconSize={iconSize}
        iconColor={iconColor}
        // 使用内联样式完全禁用所有动画效果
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
  animationStage?: number;
}

export const ModelSwitch = forwardRef<HTMLDivElement, ModelSwitchProps>(
  (
    { model, onModelChange, className = "", style = {}, animationStage },
    ref
  ) => {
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
          } ${animationStage === 1 ? styles.highlightEdit : ""}`}
          onClick={() => onModelChange("edit")}
          tabIndex={0}
        >
          编辑
        </div>
        <div
          className={`${styles.toolbarTypeItem} ${
            model === "view" ? styles.toolbarTypeItemActive : ""
          } ${animationStage === 2 ? styles.highlightView : ""}`}
          onClick={() => onModelChange("view")}
          tabIndex={0}
        >
          浏览
        </div>
      </div>
    );
  }
);

ModelSwitch.displayName = "ModelSwitch";

const BottomToolbar = forwardRef<BottomToolbarRef, BottomToolbarProps>(
  (
    {
      defaultSelectedTool = "",
      sliderValue: externalSliderValue,
      onToolClick,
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
    ref
  ) => {
    const isDarkMode = useDarkModeValue();
    const [selectedTool, setSelectedTool] = useState<ToolType>(
      defaultSelectedTool as ToolType
    );

    // 内部状态用于非受控模式
    const [internalModel, setInternalModel] = useState<ToolModelType>("edit");

    // 判断是否受控模式
    const isModelControlled = externalModel !== undefined;
    const model = isModelControlled ? externalModel : internalModel;

    // 使用 motion 的鼠标位置追踪
    const mouseX = useMotionValue(Infinity);

    // 内部状态用于受控/非受控模式切换
    const [internalSliderValue, setInternalSliderValue] = useState<number>(30);

    // 判断是否受控模式
    const isControlled = externalSliderValue !== undefined;
    const sliderValue = isControlled
      ? externalSliderValue
      : internalSliderValue;

    //画布的模式
    // const [model, setModel] = useState<ToolModelType>("edit");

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

    // 当外部传入的默认值变化时更新内部状态
    useEffect(() => {
      setSelectedTool(defaultSelectedTool as ToolType);
    }, [defaultSelectedTool]);

    useEffect(() => {
      if (externalSliderValue !== undefined) {
        setInternalSliderValue(externalSliderValue);
      }
    }, [externalSliderValue]);

    const handleToolClick = useCallback(
      async (toolName: ToolType) => {
        // 特殊处理 theme 工具 - 点击时只切换主题，不改变选中状态
        if (toolName === "theme") {
          // 这里只是调用 toggleTheme，不改变 selectedTool
          // 实际的主题切换由 AnimatedThemeToggler 组件处理
          return;
        }

        const newSelectedTool =
          allowDeselect && selectedTool === toolName ? "" : toolName;

        // 使用 View Transitions API 实现圆形扩散动画
        if (document.startViewTransition) {
          await document.startViewTransition(() => {
            flushSync(() => {
              setSelectedTool(newSelectedTool);
              if (onToolClick) {
                onToolClick(newSelectedTool);
              }
            });
          }).ready;

          // 使用一个默认的位置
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
            }
          );
        } else {
          // 降级方案
          setSelectedTool(newSelectedTool);
          if (onToolClick) {
            onToolClick(newSelectedTool);
          }
        }
      },
      [selectedTool, allowDeselect, onToolClick]
    );

    const handleSliderChange = (value: number) => {
      if (!isControlled) {
        setInternalSliderValue(value);
      }
      if (onSliderChange) {
        onSliderChange(value);
      }
    };

    const handleConfirmClick = () => {
      if (onConfirmClick) {
        onConfirmClick();
      }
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
      if (onToolModelChange) {
        onToolModelChange(newModel);
      }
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
      []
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

              {/* Theme Toggler - 特殊处理 */}
              <DockIcon
                toolName="theme"
                mouseX={mouseX}
                iconSize={iconSize}
                iconMagnification={iconMagnification}
                iconDistance={iconDistance}
                disableMagnification={false} // 仍然参与放大动画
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

              {/* 模式切换 - 使用导出的组件 */}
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
                {/* 小圆点在按钮外部 */}
                {[...Array(20)].map((_, index) => (
                  <span key={index} className={styles.dot} />
                ))}
                {/* 左上角菱形星星 */}
                <div className={styles.diamondLeftTop}></div>
                {/* 右下角菱形星星 */}
                <div className={styles.diamondRightBottom}></div>
              </Button>
            </div>
          )}
        </div>
      </div>
    );
  }
);

BottomToolbar.displayName = "BottomToolbar";

// 为了方便使用，暴露一个hook来获取工具栏的状态
export const useBottomToolbar = (
  initialTool: ToolType = "",
  initialSlider: number = 30
) => {
  const [selectedTool, setSelectedTool] = useState<ToolType>(initialTool);
  const [sliderValue, setSliderValue] = useState<number>(initialSlider);

  // 切换工具选中状态的方法
  const toggleTool = (toolName: ToolType) => {
    setSelectedTool((prev) => (prev === toolName ? "" : toolName));
  };

  // 取消选中所有工具的方法
  const deselectAll = () => {
    setSelectedTool("");
  };

  return {
    // 状态
    selectedTool,
    sliderValue,

    // 设置方法
    setSelectedTool,
    setSliderValue,

    // 操作方法
    toggleTool,
    deselectAll,
  };
};

export default BottomToolbar;
