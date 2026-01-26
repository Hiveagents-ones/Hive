"use client";

import { useCallback, useRef } from "react";
import { Moon, Sun } from "lucide-react";
import { flushSync } from "react-dom";
import { cn } from "@/lib/utils";
import { useDarkMode } from "@/hooks/useDarkMode";
import "./AnimatedThemeToggler.css";

interface AnimatedThemeTogglerProps
  extends React.ComponentPropsWithoutRef<"button"> {
  /** Animation duration in milliseconds */
  duration?: number;
  /** Callback when theme changes */
  onThemeChange?: (isDark: boolean) => void;
  // 图标尺寸 默认 30px
  iconSize?: number;
  // 图标颜色 默认 var(--color-icon-primary);
  iconColor?: string;
}

export function AnimatedThemeToggler({
  className,
  duration = 400,
  iconSize = 30,
  iconColor = "var(--color-icon-primary)",
  onThemeChange,
  ...props
}: AnimatedThemeTogglerProps) {
  const { isDarkMode, toggleTheme } = useDarkMode();
  const buttonRef = useRef<HTMLButtonElement>(null);

  const handleToggleTheme = useCallback(async () => {
    if (!buttonRef.current) return;

    const newTheme = !isDarkMode;

    // 使用 applyTheme 函数来确保一致性
    const applyThemeChange = () => {
      // 这里调用 toggleTheme 会触发 applyTheme 函数
      // applyTheme 会更新 localStorage 和文档类名
      toggleTheme();
      onThemeChange?.(newTheme);
    };

    // Check if View Transitions API is supported
    if (document.startViewTransition) {
      await document.startViewTransition(() => {
        flushSync(() => {
          applyThemeChange();
        });
      }).ready;

      const { top, left, width, height } =
        buttonRef.current.getBoundingClientRect();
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
          duration,
          easing: "ease-in-out",
          pseudoElement: "::view-transition-new(root)",
        }
      );
    } else {
      // Fallback for browsers without View Transitions API
      applyThemeChange();
    }
  }, [isDarkMode, toggleTheme, duration, onThemeChange]);

  return (
    <button
      ref={buttonRef}
      className={cn("theme-toggler", className)}
      onClick={handleToggleTheme}
      aria-label={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
      {...props}
    >
      <span className="theme-toggler__sr-only">Toggle theme</span>
      <div
        className="theme-toggler__icons"
        style={{ width: iconSize + "px", height: iconSize + "px" }}
      >
        <Sun
          className={cn(
            "theme-toggler__icon theme-toggler__icon--sun",
            isDarkMode && "theme-toggler__icon--hidden"
          )}
          style={{ color: iconColor }}
        />
        <Moon
          className={cn(
            "theme-toggler__icon theme-toggler__icon--moon",
            !isDarkMode && "theme-toggler__icon--hidden"
          )}
          style={{ color: iconColor }}
        />
      </div>
    </button>
  );
}

export default AnimatedThemeToggler;
