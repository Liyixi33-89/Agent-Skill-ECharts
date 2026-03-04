"use client";

/**
 * AI 数据分析工具 - 主页面
 * 整合所有核心功能：MySQL 持久化、流式响应、多数据集、数据清洗、暗色主题、错误边界、导出
 */
import React, { useState, useCallback, useEffect, useRef } from "react";
import type { ParsedDataset, ChatMessage, Report, DatasetEntry } from "@/types";
import type { Session } from "@/components/SessionList";
import FileUpload from "@/components/FileUpload";
import DataPreview from "@/components/DataPreview";
import ChatInput from "@/components/ChatInput";
import ChatMessageList from "@/components/ChatMessageList";
import ChartRenderer from "@/components/ChartRenderer";
import SkillPanel from "@/components/SkillPanel";
import ReportViewer from "@/components/ReportViewer";
import ErrorBoundary from "@/components/ErrorBoundary";
import ThemeToggle from "@/components/ThemeToggle";
import DataCleaner from "@/components/DataCleaner";
import ExportPanel from "@/components/ExportPanel";
import SessionList from "@/components/SessionList";
import { parseFile } from "@/skills/data-parsing";
import { analyzeWithNaturalLanguage } from "@/skills/text-to-code";
import { generateOverviewCharts } from "@/skills/chart-generation";
import { generateReport } from "@/skills/report-generation";
import {
  checkOllamaHealth,
  listOllamaModels,
  updateOllamaConfig,
  streamOllamaChat,
  buildSystemPrompt,
} from "@/skills/llm-provider";
import { getDataSummary } from "@/skills/data-parsing";
import { generateId } from "@/lib/utils";
import {
  BarChart3,
  MessageSquare,
  Table,
  FileText,
  Loader2,
  AlertTriangle,
  Sparkles,
  Plus,
  X,
} from "lucide-react";

type TabType = "chat" | "data" | "charts" | "report";

// ==================== 数据库操作工具函数 ====================

/** 检查数据库连接状态 */
const checkDbHealth = async (): Promise<boolean> => {
  try {
    const res = await fetch("/api/db?action=health");
    if (!res.ok) return false;
    const data = await res.json();
    return data.status === "connected";
  } catch {
    return false;
  }
};

/** 加载所有会话 */
const fetchSessions = async (): Promise<Session[]> => {
  try {
    const res = await fetch("/api/db?action=sessions");
    if (!res.ok) return [];
    const data = await res.json();
    return data.sessions || [];
  } catch {
    return [];
  }
};

/** 加载指定会话的消息 */
const fetchMessages = async (
  sessionId: string
): Promise<{ messages: ChatMessage[]; chartsMap: Map<string, Record<string, unknown>[]> }> => {
  try {
    const res = await fetch(`/api/db?action=messages&session_id=${sessionId}`);
    if (!res.ok) return { messages: [], chartsMap: new Map() };
    const data = await res.json();
    const chartsMap = new Map<string, Record<string, unknown>[]>();
    const messages: ChatMessage[] = (data.messages || []).map(
      (m: { id: string; role: "user" | "assistant" | "system"; content: string; timestamp: string; charts?: Record<string, unknown>[] }) => {
        if (m.charts && m.charts.length > 0) {
          chartsMap.set(m.id, m.charts);
        }
        return {
          id: m.id,
          role: m.role,
          content: m.content,
          timestamp: m.timestamp,
        };
      }
    );
    return { messages, chartsMap };
  } catch {
    return { messages: [], chartsMap: new Map() };
  }
};

/** 创建新会话 */
const createDbSession = async (
  id: string,
  title: string,
  datasetName?: string
): Promise<boolean> => {
  try {
    const res = await fetch("/api/db", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_session",
        id,
        title,
        dataset_name: datasetName || null,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
};

/** 保存消息到数据库 */
const saveDbMessage = async (
  id: string,
  sessionId: string,
  role: string,
  content: string,
  charts?: Record<string, unknown>[]
): Promise<boolean> => {
  try {
    const res = await fetch("/api/db", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_message",
        id,
        session_id: sessionId,
        role,
        content,
        charts_json: charts ? JSON.stringify(charts) : null,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
};

/** 删除会话 */
const deleteDbSession = async (sessionId: string): Promise<boolean> => {
  try {
    const res = await fetch(`/api/db?session_id=${sessionId}`, {
      method: "DELETE",
    });
    return res.ok;
  } catch {
    return false;
  }
};

/** 更新会话标题 */
const updateDbSessionTitle = async (
  id: string,
  title: string
): Promise<boolean> => {
  try {
    const res = await fetch("/api/db", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_session", id, title }),
    });
    return res.ok;
  } catch {
    return false;
  }
};

// ==================== 主页面组件 ====================

const HomePage = () => {
  // ---------- 多数据集状态 ----------
  const [datasets, setDatasets] = useState<DatasetEntry[]>([]);
  const [activeDatasetId, setActiveDatasetId] = useState<string | null>(null);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  /** 当前激活的数据集 */
  const dataset = datasets.find((d) => d.id === activeDatasetId)?.dataset ?? null;

  // ---------- 对话状态 ----------
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chartsByMessageId, setChartsByMessageId] = useState<
    Map<string, Record<string, unknown>[]>
  >(new Map());
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // ---------- 图表状态 ----------
  const [overviewCharts, setOverviewCharts] = useState<Record<string, unknown>[]>([]);

  // ---------- 报告状态 ----------
  const [report, setReport] = useState<Report | null>(null);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [showReport, setShowReport] = useState(false);

  // ---------- LLM 状态 ----------
  const [ollamaStatus, setOllamaStatus] = useState<
    "connected" | "disconnected" | "checking"
  >("checking");
  const [ollamaModel, setOllamaModel] = useState("gpt-oss:120b-cloud");
  const [availableModels, setAvailableModels] = useState<string[]>([]);

  // ---------- 数据库/会话状态 ----------
  const [dbStatus, setDbStatus] = useState<"connected" | "disconnected" | "checking">("checking");
  const [sessions, setSessions] = useState<Session[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);

  // ---------- UI 状态 ----------
  const [activeTab, setActiveTab] = useState<TabType>("chat");
  const chatContainerRef = useRef<HTMLDivElement>(null);

  // ==================== 初始化 ====================

  // 检查 Ollama 连接
  useEffect(() => {
    const checkConnection = async () => {
      setOllamaStatus("checking");
      const isHealthy = await checkOllamaHealth();
      setOllamaStatus(isHealthy ? "connected" : "disconnected");

      if (isHealthy) {
        const models = await listOllamaModels();
        const modelNames = models.map((m) => m.name);
        setAvailableModels(modelNames);
        if (modelNames.length > 0 && !modelNames.includes(ollamaModel)) {
          setOllamaModel(modelNames[0]);
          updateOllamaConfig({ model: modelNames[0] });
        }
      }
    };

    checkConnection();
    const interval = setInterval(checkConnection, 30000);
    return () => clearInterval(interval);
  }, []);

  // 检查数据库连接并加载会话
  useEffect(() => {
    const initDb = async () => {
      setDbStatus("checking");
      const connected = await checkDbHealth();
      setDbStatus(connected ? "connected" : "disconnected");

      if (connected) {
        setIsLoadingSessions(true);
        const sessionList = await fetchSessions();
        setSessions(sessionList);
        setIsLoadingSessions(false);
      }
    };

    initDb();
  }, []);

  // 自动滚动到最新消息
  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [messages]);

  // ==================== 会话管理 ====================

  /** 创建新会话 */
  const handleCreateSession = useCallback(async () => {
    const sessionId = generateId();
    setCurrentSessionId(sessionId);
    setMessages([]);
    setChartsByMessageId(new Map());
    setReport(null);
    setOverviewCharts([]);

    if (dbStatus === "connected") {
      await createDbSession(sessionId, "新对话", dataset?.fileName);
      const sessionList = await fetchSessions();
      setSessions(sessionList);
    }
  }, [dbStatus, dataset]);

  /** 选择历史会话 */
  const handleSelectSession = useCallback(
    async (sessionId: string) => {
      setCurrentSessionId(sessionId);
      setActiveTab("chat");

      if (dbStatus === "connected") {
        const { messages: loadedMsgs, chartsMap } = await fetchMessages(sessionId);
        setMessages(loadedMsgs);
        setChartsByMessageId(chartsMap);
      }
    },
    [dbStatus]
  );

  /** 删除会话 */
  const handleDeleteSession = useCallback(
    async (sessionId: string) => {
      if (dbStatus === "connected") {
        await deleteDbSession(sessionId);
        const sessionList = await fetchSessions();
        setSessions(sessionList);

        if (currentSessionId === sessionId) {
          setCurrentSessionId(null);
          setMessages([]);
          setChartsByMessageId(new Map());
        }
      }
    },
    [dbStatus, currentSessionId]
  );

  // ==================== 文件上传 ====================

  /** 处理文件上传 — 支持多数据集 */
  const handleFileAccepted = useCallback(
    async (file: File) => {
      setIsParsingFile(true);
      setParseError(null);

      try {
        const parsed = await parseFile(file);
        const entryId = generateId();

        // 添加到数据集列表
        const newEntry: DatasetEntry = {
          id: entryId,
          dataset: parsed,
          isActive: true,
          addedAt: new Date().toISOString(),
        };
        setDatasets((prev) => [
          ...prev.map((d) => ({ ...d, isActive: false })),
          newEntry,
        ]);
        setActiveDatasetId(entryId);

        // 自动生成概览图表
        const charts = generateOverviewCharts(parsed);
        setOverviewCharts(charts);

        // 创建新会话或更新现有会话
        let sessionId = currentSessionId;
        if (!sessionId) {
          sessionId = generateId();
          setCurrentSessionId(sessionId);
          if (dbStatus === "connected") {
            await createDbSession(sessionId, `分析: ${parsed.fileName}`, parsed.fileName);
            const sessionList = await fetchSessions();
            setSessions(sessionList);
          }
        } else if (dbStatus === "connected") {
          await updateDbSessionTitle(sessionId, `分析: ${parsed.fileName}`);
        }

        // 添加系统消息
        const welcomeMsg: ChatMessage = {
          id: generateId(),
          role: "assistant",
          content: `✅ 数据文件 **${parsed.fileName}** 已成功加载！\n\n📊 共 ${parsed.totalRows} 行 × ${parsed.totalColumns} 列数据。\n\n您可以直接输入自然语言来分析这份数据，例如：\n- "帮我做一个数据概览分析"\n- "各个类别的分布情况如何？"\n- "有没有异常数据？"\n- "生成一份完整的分析报告"`,
          timestamp: new Date().toISOString(),
        };

        setMessages([welcomeMsg]);
        setChartsByMessageId(new Map());
        setReport(null);
        setActiveTab("chat");

        // 持久化消息
        if (dbStatus === "connected" && sessionId) {
          await saveDbMessage(welcomeMsg.id, sessionId, welcomeMsg.role, welcomeMsg.content);
        }
      } catch (err) {
        setParseError(
          err instanceof Error ? err.message : "文件解析失败，请重试"
        );
      } finally {
        setIsParsingFile(false);
      }
    },
    [currentSessionId, dbStatus]
  );

  // ==================== 数据集管理 ====================

  /** 切换激活的数据集 */
  const handleSwitchDataset = useCallback(
    (datasetId: string) => {
      setDatasets((prev) =>
        prev.map((d) => ({ ...d, isActive: d.id === datasetId }))
      );
      setActiveDatasetId(datasetId);

      const entry = datasets.find((d) => d.id === datasetId);
      if (entry) {
        const charts = generateOverviewCharts(entry.dataset);
        setOverviewCharts(charts);
      }
    },
    [datasets]
  );

  /** 移除数据集 */
  const handleRemoveDataset = useCallback(
    (datasetId: string) => {
      setDatasets((prev) => {
        const remaining = prev.filter((d) => d.id !== datasetId);
        if (activeDatasetId === datasetId && remaining.length > 0) {
          remaining[remaining.length - 1].isActive = true;
          setActiveDatasetId(remaining[remaining.length - 1].id);
        } else if (remaining.length === 0) {
          setActiveDatasetId(null);
        }
        return remaining;
      });
    },
    [activeDatasetId]
  );

  /** 数据清洗更新 */
  const handleDatasetUpdate = useCallback(
    (updatedDataset: ParsedDataset) => {
      setDatasets((prev) =>
        prev.map((d) =>
          d.id === activeDatasetId ? { ...d, dataset: updatedDataset } : d
        )
      );
      // 重新生成概览图表
      const charts = generateOverviewCharts(updatedDataset);
      setOverviewCharts(charts);
    },
    [activeDatasetId]
  );

  // ==================== 消息发送（流式响应） ====================

  /** 处理用户发送消息 */
  const handleSendMessage = useCallback(
    async (content: string) => {
      if (!dataset) return;

      // 添加用户消息
      const userMsg: ChatMessage = {
        id: generateId(),
        role: "user",
        content,
        timestamp: new Date().toISOString(),
      };

      // 添加 assistant 占位消息
      const assistantMsgId = generateId();

      setMessages((prev) => [
        ...prev,
        userMsg,
        {
          id: assistantMsgId,
          role: "assistant",
          content: "",
          timestamp: new Date().toISOString(),
          isLoading: true,
        },
      ]);
      setIsAnalyzing(true);

      // 持久化用户消息
      if (dbStatus === "connected" && currentSessionId) {
        saveDbMessage(userMsg.id, currentSessionId, userMsg.role, userMsg.content);
        // 用首次消息内容更新会话标题
        if (messages.length <= 1) {
          updateDbSessionTitle(currentSessionId, content.slice(0, 50));
        }
      }

      try {
        // 检查是否是生成报告的请求
        const isReportRequest =
          content.includes("报告") || content.includes("report");

        if (isReportRequest) {
          setIsGeneratingReport(true);
          const generatedReport = await generateReport(
            dataset,
            ollamaStatus === "connected"
          );
          setReport(generatedReport);
          setIsGeneratingReport(false);

          const reportContent = `📋 **分析报告已生成！**\n\n报告标题：${generatedReport.title}\n\n包含 ${generatedReport.sections.length} 个章节：\n${generatedReport.sections.map((s) => `- ${s.title}`).join("\n")}\n\n点击右上角「报告」标签查看完整报告。`;

          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? { ...m, content: reportContent, isLoading: false }
                : m
            )
          );

          if (dbStatus === "connected" && currentSessionId) {
            saveDbMessage(assistantMsgId, currentSessionId, "assistant", reportContent);
          }
          return;
        }

        // ========== 流式响应逻辑 ==========
        if (ollamaStatus === "connected") {
          // 先进行快速的本地分析获取基础数据和图表
          const localResult = await analyzeWithNaturalLanguage(
            content,
            dataset,
            false // 先不用LLM
          );

          // 如果本地分析有图表，先展示
          if (localResult.charts.length > 0) {
            setChartsByMessageId((prev) => {
              const next = new Map(prev);
              next.set(assistantMsgId, localResult.charts);
              return next;
            });
          }

          // 使用 LLM 流式生成增强回复
          try {
            const dataSummary = getDataSummary(dataset);
            const systemPrompt = buildSystemPrompt(dataSummary);
            const enhancedPrompt = localResult.text
              ? `用户问题: ${content}\n\n基础分析结果:\n${localResult.text}\n\n请基于以上分析结果，提供更详细的解读和建议。`
              : content;

            // 切换到流式状态
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      content: localResult.text
                        ? localResult.text + "\n\n---\n\n### 🤖 AI 洞察\n\n"
                        : "",
                      isLoading: false,
                      isStreaming: true,
                    }
                  : m
              )
            );

            let streamedContent = localResult.text
              ? localResult.text + "\n\n---\n\n### 🤖 AI 洞察\n\n"
              : "";

            // 流式接收 LLM 回复
            const stream = streamOllamaChat(
              [
                { role: "system", content: systemPrompt },
                { role: "user", content: enhancedPrompt },
              ],
              (token: string) => {
                streamedContent += token;
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId
                      ? { ...m, content: streamedContent }
                      : m
                  )
                );
              }
            );

            // 消费完整个流
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            for await (const _token of stream) {
              // token 已在 onToken 回调中处理
            }

            // 流式结束，更新状态
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, content: streamedContent, isStreaming: false }
                  : m
              )
            );

            // 持久化完整的 assistant 消息
            if (dbStatus === "connected" && currentSessionId) {
              saveDbMessage(
                assistantMsgId,
                currentSessionId,
                "assistant",
                streamedContent,
                localResult.charts.length > 0 ? localResult.charts : undefined
              );
            }
          } catch {
            // LLM 流式失败，降级使用本地结果
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      content: localResult.text || "分析完成，请查看图表。",
                      isLoading: false,
                      isStreaming: false,
                    }
                  : m
              )
            );

            if (dbStatus === "connected" && currentSessionId) {
              saveDbMessage(
                assistantMsgId,
                currentSessionId,
                "assistant",
                localResult.text,
                localResult.charts.length > 0 ? localResult.charts : undefined
              );
            }
          }
        } else {
          // ========== 非流式（无 LLM）===========
          const result = await analyzeWithNaturalLanguage(content, dataset, false);

          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? { ...m, content: result.text, isLoading: false }
                : m
            )
          );

          if (result.charts.length > 0) {
            setChartsByMessageId((prev) => {
              const next = new Map(prev);
              next.set(assistantMsgId, result.charts);
              return next;
            });
          }

          if (dbStatus === "connected" && currentSessionId) {
            saveDbMessage(
              assistantMsgId,
              currentSessionId,
              "assistant",
              result.text,
              result.charts.length > 0 ? result.charts : undefined
            );
          }
        }
      } catch (err) {
        const errorContent = `❌ 分析出错：${err instanceof Error ? err.message : "未知错误"}，请重试。`;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? { ...m, content: errorContent, isLoading: false, isStreaming: false }
              : m
          )
        );
      } finally {
        setIsAnalyzing(false);
        setIsGeneratingReport(false);
      }
    },
    [dataset, ollamaStatus, dbStatus, currentSessionId, messages.length]
  );

  // ==================== 模型管理 ====================

  const handleRefreshModels = useCallback(async () => {
    const models = await listOllamaModels();
    setAvailableModels(models.map((m) => m.name));
  }, []);

  const handleModelChange = useCallback((model: string) => {
    setOllamaModel(model);
    updateOllamaConfig({ model });
  }, []);

  // ==================== UI 配置 ====================

  const TAB_CONFIG = [
    { key: "chat" as const, label: "对话分析", icon: MessageSquare },
    { key: "data" as const, label: "数据预览", icon: Table },
    { key: "charts" as const, label: "图表总览", icon: BarChart3 },
    { key: "report" as const, label: "分析报告", icon: FileText },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* ==================== 顶部导航栏 ==================== */}
      <header className="bg-white/80 dark:bg-dark-900/80 backdrop-blur-md border-b border-dark-200 dark:border-dark-700 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-500 to-violet-600 flex items-center justify-center shadow-lg shadow-primary-200 dark:shadow-primary-900/30">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-dark-900 dark:text-dark-100">
                  AI 数据分析
                </h1>
                <p className="text-xs text-dark-400">
                  智能数据分析 · Agent Skill 驱动
                </p>
              </div>
            </div>

            {/* 标签页切换 */}
            {dataset && (
              <nav className="flex items-center gap-1 bg-dark-100 dark:bg-dark-800 rounded-xl p-1">
                {TAB_CONFIG.map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.key}
                      onClick={() => {
                        if (tab.key === "report" && report) {
                          setShowReport(true);
                        } else {
                          setActiveTab(tab.key);
                        }
                      }}
                      tabIndex={0}
                      aria-label={tab.label}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                        activeTab === tab.key
                          ? "bg-white dark:bg-dark-700 text-primary-700 dark:text-primary-400 shadow-sm"
                          : "text-dark-500 hover:text-dark-700 dark:hover:text-dark-300"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span className="hidden sm:inline">{tab.label}</span>
                      {tab.key === "report" && report && (
                        <span className="w-2 h-2 rounded-full bg-green-500" />
                      )}
                    </button>
                  );
                })}
              </nav>
            )}

            {/* 右侧工具栏 */}
            <div className="flex items-center gap-2">
              {/* 暗色主题切换 */}
              <ThemeToggle />

              {/* 数据文件信息 */}
              {dataset && (
                <div className="hidden md:flex items-center gap-2 text-xs text-dark-500">
                  <Table className="w-3.5 h-3.5" />
                  <span>{dataset.fileName}</span>
                  <span className="text-dark-300 dark:text-dark-600">|</span>
                  <span>
                    {dataset.totalRows} × {dataset.totalColumns}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* ==================== 主内容区域 ==================== */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6">
        {!dataset ? (
          /* ========== 未上传数据 - 欢迎页面 ========== */
          <div className="flex flex-col items-center justify-center min-h-[70vh] gap-8">
            <div className="text-center space-y-4">
              <div className="w-20 h-20 mx-auto rounded-2xl bg-gradient-to-br from-primary-500 to-violet-600 flex items-center justify-center shadow-xl shadow-primary-200/50 dark:shadow-primary-900/20 animate-pulse-slow">
                <Sparkles className="w-10 h-10 text-white" />
              </div>
              <h2 className="text-3xl font-bold text-dark-900 dark:text-dark-100">
                AI 数据分析助手
              </h2>
              <p className="text-dark-500 dark:text-dark-400 max-w-md">
                上传数据文件，用自然语言提问。AI Agent
                将自动分析数据、生成图表、检测异常、预测趋势，并为您生成完整的分析报告。
              </p>
            </div>

            <div className="w-full max-w-xl">
              <FileUpload
                onFileAccepted={handleFileAccepted}
                isLoading={isParsingFile}
              />

              {isParsingFile && (
                <div className="mt-4 flex items-center justify-center gap-2 text-primary-600">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span className="text-sm">正在解析数据文件...</span>
                </div>
              )}

              {parseError && (
                <div className="mt-4 flex items-center gap-2 text-red-600 bg-red-50 dark:bg-red-950/30 px-4 py-3 rounded-xl">
                  <AlertTriangle className="w-5 h-5 flex-shrink-0" />
                  <span className="text-sm">{parseError}</span>
                </div>
              )}
            </div>

            {/* 历史会话列表 */}
            <div className="w-full max-w-xl">
              <SessionList
                sessions={sessions}
                currentSessionId={currentSessionId}
                dbStatus={dbStatus}
                onSelectSession={handleSelectSession}
                onCreateSession={handleCreateSession}
                onDeleteSession={handleDeleteSession}
                isLoading={isLoadingSessions}
              />
            </div>

            {/* Agent 技能展示 */}
            <div className="w-full max-w-xl">
              <SkillPanel
                ollamaStatus={ollamaStatus}
                ollamaModel={ollamaModel}
                onModelChange={handleModelChange}
                availableModels={availableModels}
                onRefreshModels={handleRefreshModels}
              />
            </div>

            {/* 特性卡片 */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full max-w-3xl">
              {[
                {
                  icon: "📊",
                  title: "智能可视化",
                  desc: "自动推荐最适合的图表类型，一键生成 ECharts 精美图表",
                },
                {
                  icon: "🤖",
                  title: "自然语言分析",
                  desc: "用日常语言提问，AI 自动理解并执行数据分析操作",
                },
                {
                  icon: "📋",
                  title: "一键报告",
                  desc: "自动整合统计、异常检测、趋势预测，生成完整分析报告",
                },
              ].map((feat) => (
                <div
                  key={feat.title}
                  className="bg-white/70 dark:bg-dark-800/70 rounded-2xl border border-dark-200 dark:border-dark-700 p-5 text-center hover:shadow-lg hover:-translate-y-1 transition-all"
                >
                  <span className="text-3xl">{feat.icon}</span>
                  <h3 className="text-sm font-semibold text-dark-800 dark:text-dark-200 mt-3">
                    {feat.title}
                  </h3>
                  <p className="text-xs text-dark-400 mt-1">{feat.desc}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* ========== 已上传数据 - 工作区 ========== */
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 h-[calc(100vh-8rem)]">
            {/* 左侧面板 */}
            <div className="lg:col-span-1 space-y-4 overflow-y-auto scrollbar-thin">
              {/* 会话列表 */}
              <SessionList
                sessions={sessions}
                currentSessionId={currentSessionId}
                dbStatus={dbStatus}
                onSelectSession={handleSelectSession}
                onCreateSession={handleCreateSession}
                onDeleteSession={handleDeleteSession}
                isLoading={isLoadingSessions}
              />

              {/* 多数据集管理 */}
              {datasets.length > 0 && (
                <div className="bg-white dark:bg-dark-800 rounded-2xl border border-dark-200 dark:border-dark-700 p-3">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-semibold text-dark-700 dark:text-dark-200">
                      数据集 ({datasets.length})
                    </h3>
                  </div>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto scrollbar-thin">
                    {datasets.map((entry) => (
                      <div
                        key={entry.id}
                        className={`group flex items-center gap-2 px-2.5 py-1.5 rounded-lg cursor-pointer transition-all text-xs ${
                          entry.id === activeDatasetId
                            ? "bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 border border-primary-200 dark:border-primary-800"
                            : "hover:bg-dark-50 dark:hover:bg-dark-700 text-dark-600 dark:text-dark-400"
                        }`}
                      >
                        <button
                          onClick={() => handleSwitchDataset(entry.id)}
                          className="flex-1 text-left truncate"
                          tabIndex={0}
                          aria-label={`切换到 ${entry.dataset.fileName}`}
                        >
                          <span className="font-medium">{entry.dataset.fileName}</span>
                          <span className="text-dark-400 ml-1">
                            {entry.dataset.totalRows}行
                          </span>
                        </button>
                        {datasets.length > 1 && (
                          <button
                            onClick={() => handleRemoveDataset(entry.id)}
                            tabIndex={0}
                            aria-label="移除数据集"
                            className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-red-50 dark:hover:bg-red-900/30 text-red-500 transition-all"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Agent 技能面板 */}
              <SkillPanel
                ollamaStatus={ollamaStatus}
                ollamaModel={ollamaModel}
                onModelChange={handleModelChange}
                availableModels={availableModels}
                onRefreshModels={handleRefreshModels}
              />

              {/* 数据清洗面板 */}
              <ErrorBoundary fallbackTitle="数据清洗组件出错">
                <DataCleaner
                  dataset={dataset}
                  onDatasetUpdate={handleDatasetUpdate}
                />
              </ErrorBoundary>

              {/* 导出面板 */}
              <ExportPanel
                dataset={dataset}
                overviewCharts={overviewCharts}
              />

              {/* 快速上传新文件 */}
              <div className="bg-white dark:bg-dark-800 rounded-2xl border border-dark-200 dark:border-dark-700 p-4">
                <h3 className="text-sm font-semibold text-dark-700 dark:text-dark-200 mb-3 flex items-center gap-2">
                  <Plus className="w-4 h-4" />
                  添加数据源
                </h3>
                <FileUpload
                  onFileAccepted={handleFileAccepted}
                  isLoading={isParsingFile}
                />
              </div>
            </div>

            {/* 右侧主内容区域 */}
            <div className="lg:col-span-3 flex flex-col overflow-hidden bg-white/50 dark:bg-dark-800/50 rounded-2xl border border-dark-200 dark:border-dark-700">
              <ErrorBoundary fallbackTitle="内容区域渲染出错">
                {activeTab === "chat" && (
                  <div className="flex flex-col flex-1 overflow-hidden">
                    {/* 消息列表 */}
                    <div
                      ref={chatContainerRef}
                      className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-4"
                    >
                      <ErrorBoundary fallbackTitle="消息渲染出错">
                        <ChatMessageList
                          messages={messages}
                          chartsByMessageId={chartsByMessageId}
                        />
                      </ErrorBoundary>
                    </div>

                    {/* 输入框 */}
                    <div className="border-t border-dark-200 dark:border-dark-700 p-4 bg-white/80 dark:bg-dark-800/80 backdrop-blur-sm">
                      <ChatInput
                        onSend={handleSendMessage}
                        isLoading={isAnalyzing}
                        disabled={!dataset}
                      />
                    </div>
                  </div>
                )}

                {activeTab === "data" && (
                  <div className="flex-1 overflow-auto p-4">
                    <ErrorBoundary fallbackTitle="数据表格渲染出错">
                      <DataPreview dataset={dataset} />
                    </ErrorBoundary>
                  </div>
                )}

                {activeTab === "charts" && (
                  <div className="flex-1 overflow-auto p-4">
                    <ErrorBoundary fallbackTitle="图表渲染出错">
                      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                        {overviewCharts.map((chart, index) => (
                          <ChartRenderer
                            key={index}
                            option={chart}
                            height={380}
                          />
                        ))}
                      </div>
                      {overviewCharts.length === 0 && (
                        <div className="flex flex-col items-center justify-center h-64 text-dark-400">
                          <BarChart3 className="w-12 h-12 mb-3 opacity-50" />
                          <p>暂无图表，请通过对话生成图表</p>
                        </div>
                      )}
                    </ErrorBoundary>
                  </div>
                )}
              </ErrorBoundary>
            </div>
          </div>
        )}
      </main>

      {/* 报告弹窗 */}
      {showReport && (
        <ReportViewer report={report} onClose={() => setShowReport(false)} />
      )}
    </div>
  );
};

export default HomePage;
