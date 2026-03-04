"use client";

/**
 * Agent 技能面板组件
 */
import React, { useState, useEffect } from "react";
import type { SkillStatus } from "@/types";
import { cn } from "@/lib/utils";
import {
  Database,
  Code,
  BarChart3,
  TrendingUp,
  Bot,
  FileText,
  Wifi,
  WifiOff,
  Settings,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

interface SkillPanelProps {
  ollamaStatus: "connected" | "disconnected" | "checking";
  ollamaModel: string;
  onModelChange: (model: string) => void;
  availableModels: string[];
  onRefreshModels: () => void;
}

const SKILL_LIST: SkillStatus[] = [
  {
    skill: "data-parsing",
    name: "数据解析",
    description: "CSV、Excel、JSON 文件解析与类型推断",
    isActive: true,
    icon: "database",
  },
  {
    skill: "text-to-code",
    name: "自然语言理解",
    description: "将自然语言转换为数据分析指令",
    isActive: true,
    icon: "code",
  },
  {
    skill: "chart-generation",
    name: "图表生成",
    description: "自动推荐并生成 ECharts 可视化图表",
    isActive: true,
    icon: "chart",
  },
  {
    skill: "data-analysis",
    name: "数据分析",
    description: "统计分析、异常检测与趋势预测",
    isActive: true,
    icon: "trending",
  },
  {
    skill: "llm-provider",
    name: "LLM 引擎",
    description: "Ollama 本地大模型集成",
    isActive: true,
    icon: "bot",
  },
  {
    skill: "report-generation",
    name: "报告生成",
    description: "自动整合分析结果生成分析报告",
    isActive: true,
    icon: "file",
  },
];

const ICON_MAP: Record<string, React.ReactNode> = {
  database: <Database className="w-4 h-4" />,
  code: <Code className="w-4 h-4" />,
  chart: <BarChart3 className="w-4 h-4" />,
  trending: <TrendingUp className="w-4 h-4" />,
  bot: <Bot className="w-4 h-4" />,
  file: <FileText className="w-4 h-4" />,
};

const SkillPanel: React.FC<SkillPanelProps> = ({
  ollamaStatus,
  ollamaModel,
  onModelChange,
  availableModels,
  onRefreshModels,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  return (
    <div className="bg-white dark:bg-dark-800 rounded-2xl border border-dark-200 dark:border-dark-700 overflow-hidden">
      {/* 头部 */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        tabIndex={0}
        aria-label="展开/收起技能面板"
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-dark-50 dark:hover:bg-dark-750 transition-colors"
      >
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center">
            <Bot className="w-4 h-4 text-white" />
          </div>
          <div className="text-left">
            <h3 className="text-sm font-semibold text-dark-800 dark:text-dark-200">
              Agent 技能中心
            </h3>
            <p className="text-xs text-dark-400">
              {SKILL_LIST.length} 项技能已就绪
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Ollama 状态指示 */}
          <div
            className={cn(
              "flex items-center gap-1 px-2 py-1 rounded-full text-xs",
              ollamaStatus === "connected"
                ? "bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-400"
                : ollamaStatus === "checking"
                  ? "bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400"
                  : "bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400"
            )}
          >
            {ollamaStatus === "connected" ? (
              <Wifi className="w-3 h-3" />
            ) : (
              <WifiOff className="w-3 h-3" />
            )}
            <span>
              {ollamaStatus === "connected"
                ? "LLM 已连接"
                : ollamaStatus === "checking"
                  ? "检查中..."
                  : "LLM 未连接"}
            </span>
          </div>

          {isExpanded ? (
            <ChevronUp className="w-4 h-4 text-dark-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-dark-400" />
          )}
        </div>
      </button>

      {/* 展开内容 */}
      {isExpanded && (
        <div className="border-t border-dark-100 dark:border-dark-700 animate-slide-up">
          {/* 技能列表 */}
          <div className="p-4 grid grid-cols-2 gap-2">
            {SKILL_LIST.map((skill) => (
              <div
                key={skill.skill}
                className={cn(
                  "flex items-center gap-2 p-2 rounded-xl transition-colors",
                  skill.isActive
                    ? "bg-primary-50/50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300"
                    : "bg-dark-50 dark:bg-dark-700 text-dark-400"
                )}
              >
                <div
                  className={cn(
                    "w-7 h-7 rounded-lg flex items-center justify-center",
                    skill.isActive ? "bg-primary-100 dark:bg-primary-900/50" : "bg-dark-200 dark:bg-dark-600"
                  )}
                >
                  {ICON_MAP[skill.icon]}
                </div>
                <div>
                  <p className="text-xs font-medium">{skill.name}</p>
                  <p className="text-[10px] opacity-70">{skill.description}</p>
                </div>
              </div>
            ))}
          </div>

          {/* LLM 设置 */}
          <div className="border-t border-dark-100 dark:border-dark-700 px-4 py-3">
            <button
              onClick={() => setShowSettings(!showSettings)}
              tabIndex={0}
              aria-label="LLM 设置"
              className="flex items-center gap-1 text-xs text-dark-500 hover:text-dark-700 dark:text-dark-400 dark:hover:text-dark-200 transition-colors"
            >
              <Settings className="w-3 h-3" />
              <span>LLM 设置</span>
            </button>

            {showSettings && (
              <div className="mt-3 space-y-3">
                <div>
                  <label
                    htmlFor="model-select"
                    className="block text-xs text-dark-500 mb-1"
                  >
                    选择模型
                  </label>
                  <div className="flex items-center gap-2">
                    <select
                      id="model-select"
                      value={ollamaModel}
                      onChange={(e) => onModelChange(e.target.value)}
                      className="flex-1 text-xs border border-dark-200 dark:border-dark-600 rounded-lg px-2 py-1.5 bg-white dark:bg-dark-700 dark:text-dark-200 outline-none focus:border-primary-400"
                    >
                      {availableModels.length === 0 && (
                        <option value="">无可用模型</option>
                      )}
                      {availableModels.map((model) => (
                        <option key={model} value={model}>
                          {model}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={onRefreshModels}
                      tabIndex={0}
                      aria-label="刷新模型列表"
                      className="text-xs text-primary-600 hover:text-primary-700 px-2 py-1.5 border border-primary-200 rounded-lg"
                    >
                      刷新
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default SkillPanel;
