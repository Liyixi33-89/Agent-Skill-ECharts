"use client";

/**
 * 暗色主题切换组件
 */
import React, { useState, useEffect, useCallback } from "react";
import { Sun, Moon } from "lucide-react";
import { cn } from "@/lib/utils";

export type Theme = "light" | "dark";

interface ThemeToggleProps {
  className?: string;
}

/** 获取系统偏好主题 */
const getSystemTheme = (): Theme => {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
};

/** 从 localStorage 读取已保存的主题 */
const getSavedTheme = (): Theme | null => {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("theme") as Theme | null;
};

const ThemeToggle: React.FC<ThemeToggleProps> = ({ className }) => {
  const [theme, setTheme] = useState<Theme>("light");

  // 初始化主题
  useEffect(() => {
    const saved = getSavedTheme();
    const initial = saved || getSystemTheme();
    setTheme(initial);
    document.documentElement.classList.toggle("dark", initial === "dark");
  }, []);

  const handleToggle = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "light" ? "dark" : "light";
      localStorage.setItem("theme", next);
      document.documentElement.classList.toggle("dark", next === "dark");
      return next;
    });
  }, []);

  return (
    <button
      onClick={handleToggle}
      tabIndex={0}
      aria-label={theme === "light" ? "切换到暗色模式" : "切换到亮色模式"}
      className={cn(
        "relative p-2 rounded-xl transition-all",
        "hover:bg-dark-100 dark:hover:bg-dark-700",
        "text-dark-500 dark:text-dark-400",
        className
      )}
    >
      {theme === "light" ? (
        <Moon className="w-5 h-5" />
      ) : (
        <Sun className="w-5 h-5" />
      )}
    </button>
  );
};

export default ThemeToggle;
