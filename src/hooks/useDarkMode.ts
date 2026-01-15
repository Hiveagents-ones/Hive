import { useEffect, useState, useCallback } from "react";

/**
 * 检查用户主题偏好
 */
function getUserThemePreference(): "light" | "dark" | "system" {
  if (typeof window === "undefined") return "system";

  // 1. 检查localStorage
  const storedTheme = localStorage.getItem("theme") as "light" | "dark" | null;
  if (storedTheme) return storedTheme;

  // 2. 检查html类名
  const html = document.documentElement;
  if (html.classList.contains("theme-dark")) return "dark";
  if (html.classList.contains("theme-light")) return "light";

  return "system";
}

/**
 * 计算当前是否为深色模式
 */
function calculateIsDarkMode(): boolean {
  if (typeof window === "undefined") return false;

  const userPreference = getUserThemePreference();

  if (userPreference === "dark") return true;
  if (userPreference === "light") return false;

  // 跟随系统
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

/**
 * 应用主题到文档并触发storage事件
 */
function applyTheme(isDark: boolean): void {
  if (typeof window === "undefined") return;

  // 更新文档类名
  if (isDark) {
    document.documentElement.classList.add("theme-dark");
    document.documentElement.classList.remove("theme-light");
  } else {
    document.documentElement.classList.add("theme-light");
    document.documentElement.classList.remove("theme-dark");
  }

  // 保存到localStorage
  localStorage.setItem("theme", isDark ? "dark" : "light");

  // 手动触发storage事件，让其他标签页和监听器能够响应
  window.dispatchEvent(
    new StorageEvent("storage", {
      key: "theme",
      newValue: isDark ? "dark" : "light",
      oldValue: isDark ? "light" : "dark",
      storageArea: localStorage,
    })
  );
}

/**
 * 监听深色模式变化（系统和用户切换）
 * 返回主题状态和控制函数
 */
export function useDarkMode() {
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    return calculateIsDarkMode();
  });

  // 切换主题
  const toggleTheme = useCallback(() => {
    const newTheme = !isDarkMode;
    applyTheme(newTheme);
    // 注意：这里我们不直接调用 setIsDarkMode
    // 状态会在下面的 useEffect 中通过监听器自动更新
  }, [isDarkMode]);

  // 设置主题
  const setTheme = useCallback((isDark: boolean) => {
    applyTheme(isDark);
    // 注意：这里我们不直接调用 setIsDarkMode
    // 状态会在下面的 useEffect 中通过监听器自动更新
  }, []);

  useEffect(() => {
    // 更新主题函数
    const updateTheme = () => {
      const newIsDark = calculateIsDarkMode();
      setIsDarkMode(newIsDark);
    };

    // 初始更新
    updateTheme();

    // 监听系统主题变化
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleSystemChange = (e: MediaQueryListEvent) => {
      const userPreference = getUserThemePreference();
      if (userPreference === "system") {
        setIsDarkMode(e.matches);
      }
    };

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener("change", handleSystemChange);
    } else {
      mediaQuery.addListener(handleSystemChange);
    }

    // 监听storage变化（用户手动切换或跨标签页）
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "theme") {
        updateTheme();
      }
    };
    window.addEventListener("storage", handleStorageChange);

    // 监听DOM类名变化
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.attributeName === "class") {
          updateTheme();
        }
      });
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => {
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener("change", handleSystemChange);
      } else {
        mediaQuery.removeListener(handleSystemChange);
      }
      window.removeEventListener("storage", handleStorageChange);
      observer.disconnect();
    };
  }, []);

  return {
    isDarkMode,
    toggleTheme,
    setTheme,
  };
}

// 简版：只返回状态值
export function useDarkModeValue(): boolean {
  const { isDarkMode } = useDarkMode();
  return isDarkMode;
}
