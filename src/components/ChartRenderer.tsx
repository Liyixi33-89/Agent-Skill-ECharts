"use client";

/**
 * ECharts 图表渲染组件
 */
import React, { useRef, useEffect } from "react";
import * as echarts from "echarts";
import { Maximize2, Download } from "lucide-react";

interface ChartRendererProps {
  option: Record<string, unknown>;
  height?: number;
  className?: string;
}

const ChartRenderer: React.FC<ChartRendererProps> = ({
  option,
  height = 400,
  className = "",
}) => {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    // 检测暗色主题
    const isDark = document.documentElement.classList.contains("dark");

    // 初始化图表（暗色主题使用 dark 主题）
    if (!chartInstance.current) {
      chartInstance.current = echarts.init(
        chartRef.current,
        isDark ? "dark" : undefined,
        { renderer: "canvas" }
      );
    }

    // 设置配置
    chartInstance.current.setOption(option, true);

    // 响应式
    const handleResize = () => {
      chartInstance.current?.resize();
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, [option]);

  // 组件卸载时销毁实例
  useEffect(() => {
    return () => {
      chartInstance.current?.dispose();
      chartInstance.current = null;
    };
  }, []);

  /** 下载图表为图片 */
  const handleDownload = () => {
    if (!chartInstance.current) return;
    const url = chartInstance.current.getDataURL({
      type: "png",
      pixelRatio: 2,
      backgroundColor: "#fff",
    });
    const link = document.createElement("a");
    link.download = `chart_${Date.now()}.png`;
    link.href = url;
    link.click();
  };

  /** 全屏预览 */
  const handleFullscreen = () => {
    chartRef.current?.requestFullscreen?.();
  };

  return (
    <div
    className={`relative bg-white dark:bg-dark-800 rounded-2xl border border-dark-200 dark:border-dark-700 overflow-hidden group ${className}`}
    >
      {/* 工具栏 */}
      <div className="absolute top-2 right-2 z-10 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          onClick={handleFullscreen}
          aria-label="全屏查看"
          tabIndex={0}
          className="p-1.5 rounded-lg bg-white/90 dark:bg-dark-700/90 shadow-sm hover:bg-dark-100 dark:hover:bg-dark-600 transition-colors"
        >
          <Maximize2 className="w-4 h-4 text-dark-500 dark:text-dark-300" />
        </button>
        <button
          onClick={handleDownload}
          aria-label="下载图表"
          tabIndex={0}
          className="p-1.5 rounded-lg bg-white/90 dark:bg-dark-700/90 shadow-sm hover:bg-dark-100 dark:hover:bg-dark-600 transition-colors"
        >
          <Download className="w-4 h-4 text-dark-500 dark:text-dark-300" />
        </button>
      </div>

      {/* 图表容器 */}
      <div
        ref={chartRef}
        style={{ height: `${height}px` }}
        className="w-full"
      />
    </div>
  );
};

export default ChartRenderer;
