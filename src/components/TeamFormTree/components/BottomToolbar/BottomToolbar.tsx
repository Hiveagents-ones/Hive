import { useState, useEffect, useRef, useCallback } from "react";
import { flushSync } from "react-dom";
import { Slider, Button } from "antd";
import {
  SettingOutlined,
  HomeOutlined,
  ClockCircleOutlined,
} from "@ant-design/icons";
import styles from "./BottomToolbar.module.css";
import { useDarkModeValue } from "@/hooks/useDarkMode";
import { AnimatedThemeToggler } from "@/components/AnimatedThemeToggler/AnimatedThemeToggler";
// import arrow from "@/assets/tool-bar-arrow.png";
// import drag from "@/assets/tool-bar-drag.png";
import magicPen from "@/assets/tool-bar-magic-pen.png";
import greetings from "@/assets/tool-bar-greetings.png";
// import darkArrow from "@/assets/tool-bar-dark-arrow.png";
// import darkDarg from "@/assets/tool-bar-dark-drag.png";
import darkMagicPen from "@/assets/tool-bar-dark-magic-pen.png";
import darkGreetings from "@/assets/tool-bar-dark-greetings.png";

export type ToolType =
  | "setting"
  | "history"
  | "home"
  | "theme"
  | "magicPen"
  | "help"
  | "";

export interface BottomToolbarProps {
  // 初始选中的工具
  defaultSelectedTool?: ToolType;
  // 初始Slider值
  defaultSliderValue?: number;
  // 工具点击回调（参数为点击后的新状态，如果是取消则返回空字符串）
  onToolClick?: (toolName: ToolType) => void;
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
}

const BottomToolbar: React.FC<BottomToolbarProps> = ({
  defaultSelectedTool = "",
  defaultSliderValue = 30,
  onToolClick,
  onSliderChange,
  onConfirmClick,
  showConfirmButton = true,
  confirmButtonText = "确认，下一步",
  confirmButtonDisabled = false,
  allowDeselect = true,
  zIndex = 1,
}) => {
  const isDarkMode = useDarkModeValue();
  const itemRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const [selectedTool, setSelectedTool] = useState<ToolType>(
    defaultSelectedTool as ToolType
  );
  const [sliderValue, setSliderValue] = useState<number>(defaultSliderValue);

  // 当外部传入的默认值变化时更新内部状态
  useEffect(() => {
    setSelectedTool(defaultSelectedTool as ToolType);
  }, [defaultSelectedTool]);

  useEffect(() => {
    setSliderValue(defaultSliderValue);
  }, [defaultSliderValue]);

  const handleToolClick = useCallback(
    async (toolName: ToolType) => {
      const itemElement = itemRefs.current.get(toolName);
      if (!itemElement) return;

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

        const { top, left, width, height } =
          itemElement.getBoundingClientRect();
        const x = left + width / 2;
        const y = top + height / 2;
        const maxRadius = Math.hypot(
          Math.max(left, window.innerWidth - left),
          Math.max(top, window.innerHeight - top)
        );

        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${maxRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 400, // 与 AnimatedThemeToggler 保持一致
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
    setSliderValue(value);
    if (onSliderChange) {
      onSliderChange(value);
    }
  };

  const handleConfirmClick = () => {
    if (onConfirmClick) {
      onConfirmClick();
    }
  };

  // 从外部取消选中的方法（父组件可调用）
  // const deselectTool = () => {
  //   setSelectedTool("");
  //   if (onToolClick) {
  //     onToolClick("");
  //   }
  // };

  // 自定义Slider样式
  const sliderStyle = {
    // 隐藏拖拽提示
    dot: { display: "none" },
    // 轨道样式
    track: {
      backgroundColor: "var(--v-toolbar-slider-color)",
    },
    // 轨道背景
    rail: {
      backgroundColor: "rgba(44, 152, 152, 0.2)",
    },
  };

  return (
    <div className={styles.bottomToolbarContainer} style={{ zIndex }}>
      <div className={styles.bottomToolbarBody}>
        <div className={styles.toolbarList}>
          {/* <div
            className={`${styles.toobarItem} ${
              selectedTool === "arrow" ? styles.selected : ""
            }`}
            onClick={() => handleToolClick("arrow")}
          >
            <img
              src={isDarkMode ? darkArrow : arrow}
              alt="arrow"
              className={styles.toolbarIcon}
            />
          </div>
          <div
            className={`${styles.toobarItem} ${
              selectedTool === "drag" ? styles.selected : ""
            }`}
            onClick={() => handleToolClick("drag")}
          >
            <img
              src={isDarkMode ? darkDarg : drag}
              alt="drag"
              className={styles.toolbarIcon}
            />
          </div> */}
          <div
            ref={(el) => {
              if (el) itemRefs.current.set("setting", el);
              else itemRefs.current.delete("setting");
            }}
            className={`${styles.toobarItem} ${
              selectedTool === "setting" ? styles.selected : ""
            }`}
            onClick={() => handleToolClick("setting")}
          >
            <SettingOutlined />
          </div>
          <div
            ref={(el) => {
              if (el) itemRefs.current.set("history", el);
              else itemRefs.current.delete("history");
            }}
            className={`${styles.toobarItem} ${
              selectedTool === "history" ? styles.selected : ""
            }`}
            onClick={() => handleToolClick("history")}
          >
            <ClockCircleOutlined />
          </div>
          <div
            ref={(el) => {
              if (el) itemRefs.current.set("home", el);
              else itemRefs.current.delete("home");
            }}
            className={`${styles.toobarItem} ${
              selectedTool === "home" ? styles.selected : ""
            }`}
            onClick={() => handleToolClick("home")}
          >
            <HomeOutlined />
          </div>
          <div
            ref={(el) => {
              if (el) itemRefs.current.set("theme", el);
              else itemRefs.current.delete("theme");
            }}
            className={`${styles.toobarItem} ${
              selectedTool === "theme" ? styles.selected : ""
            }`}
            onClick={() => handleToolClick("theme")}
          >
            <AnimatedThemeToggler
              iconSize={20}
              iconColor="var(--v-toolbar-item-color)"
            />
          </div>
          <div
            ref={(el) => {
              if (el) itemRefs.current.set("magicPen", el);
              else itemRefs.current.delete("magicPen");
            }}
            className={`${styles.toobarItem} ${
              selectedTool === "magicPen" ? styles.selected : ""
            }`}
            onClick={() => handleToolClick("magicPen")}
          >
            <img
              src={isDarkMode ? darkMagicPen : magicPen}
              alt="magicPen"
              className={styles.toolbarIcon}
            />
          </div>
          <div className={styles.toobarSlider}>
            <div className={styles.silder}>
              <Slider
                tooltip={{ open: false }}
                value={sliderValue}
                onChange={handleSliderChange}
                styles={sliderStyle}
              />
            </div>
            <div>{sliderValue}%</div>
          </div>
          <div
            ref={(el) => {
              if (el) itemRefs.current.set("help", el);
              else itemRefs.current.delete("help");
            }}
            className={`${styles.toobarItem} ${
              selectedTool === "help" ? styles.selected : ""
            }`}
            onClick={() => handleToolClick("help")}
          >
            <img
              src={isDarkMode ? darkGreetings : greetings}
              alt="greetings"
              className={styles.toolbarIcon}
            />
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
              {/* 在按钮内部文字前添加小圆点 */}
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
};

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
