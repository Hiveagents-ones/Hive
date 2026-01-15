"use client";

import { useEffect } from "react";

export function ThemeInitializer() {
  useEffect(() => {
    // 在组件挂载时确保主题正确应用
    const applyInitialTheme = () => {
      if (typeof window === "undefined") return;

      // 检查 localStorage
      const storedTheme = localStorage.getItem("theme");

      if (storedTheme) {
        // 应用存储的主题
        if (storedTheme === "dark") {
          document.documentElement.classList.add("theme-dark");
          document.documentElement.classList.remove("theme-light");
        } else {
          document.documentElement.classList.add("theme-light");
          document.documentElement.classList.remove("theme-dark");
        }
      } else {
        // 如果没有存储的主题，检查系统偏好
        const prefersDark = window.matchMedia(
          "(prefers-color-scheme: dark)"
        ).matches;
        if (prefersDark) {
          document.documentElement.classList.add("theme-dark");
          document.documentElement.classList.remove("theme-light");
          localStorage.setItem("theme", "dark");
        } else {
          document.documentElement.classList.add("theme-light");
          document.documentElement.classList.remove("theme-dark");
          localStorage.setItem("theme", "light");
        }
      }
    };

    applyInitialTheme();
  }, []);

  return null; // 这是一个无渲染组件
}
