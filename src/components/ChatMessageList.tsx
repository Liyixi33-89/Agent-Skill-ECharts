"use client";

/**
 * 聊天消息列表组件
 * 支持 Markdown 渲染 + 自动识别 ECharts JSON 配置并渲染为图表
 */
import React, { useMemo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Components } from "react-markdown";
import type { ChatMessage as ChatMessageType } from "@/types";
import ChartRenderer from "./ChartRenderer";
import { cn, formatTime } from "@/lib/utils";
import { Bot, User, Loader2, Copy, Check } from "lucide-react";

/** 判断一个 JSON 对象是否像 ECharts 配置 */
const isEChartsConfig = (obj: Record<string, unknown>): boolean => {
  if (obj.series) return true;
  if ((obj.xAxis || obj.yAxis) && obj.title) return true;
  if (obj.tooltip && obj.legend) return true;
  return false;
};

/** 尝试从代码字符串中解析 ECharts 配置 */
const tryParseEChartsFromCode = (
  code: string
): Record<string, unknown> | null => {
  const trimmed = code.trim();
  if (!trimmed.startsWith("{")) return null;

  try {
    const parsed = JSON.parse(trimmed);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      !Array.isArray(parsed) &&
      isEChartsConfig(parsed as Record<string, unknown>)
    ) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // 尝试清理 JavaScript 函数后再解析（如 function() {...}）
    try {
      // 移除 JS 函数（如 color: function() {...}），替换为字符串
      const cleaned = trimmed.replace(
        /:\s*function\s*\([^)]*\)\s*\{[^}]*\}/g,
        ': "#5470c6"'
      );
      const parsed = JSON.parse(cleaned);
      if (
        typeof parsed === "object" &&
        parsed !== null &&
        !Array.isArray(parsed) &&
        isEChartsConfig(parsed as Record<string, unknown>)
      ) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // 不是合法 JSON
    }

    // 尝试移除尾部注释 (// ...) 后再解析
    try {
      const noComments = trimmed
        .replace(/\/\/[^\n]*/g, "")
        .replace(/,\s*([\]}])/g, "$1"); // 移除尾逗号
      const parsed = JSON.parse(noComments);
      if (
        typeof parsed === "object" &&
        parsed !== null &&
        !Array.isArray(parsed) &&
        isEChartsConfig(parsed as Record<string, unknown>)
      ) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // 真的无法解析
    }
  }

  return null;
};

/** 复制按钮组件 */
const CopyButton: React.FC<{ text: string }> = ({ text }) => {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // 忽略
    }
  };

  return (
    <button
      onClick={handleCopy}
      aria-label="复制代码"
      tabIndex={0}
      className="absolute top-2 right-2 p-1.5 rounded-md bg-dark-700 hover:bg-dark-600 text-dark-300 hover:text-white transition-colors opacity-0 group-hover:opacity-100"
    >
      {copied ? (
        <Check className="w-3.5 h-3.5 text-green-400" />
      ) : (
        <Copy className="w-3.5 h-3.5" />
      )}
    </button>
  );
};

/** 自定义 Markdown 代码块渲染器 */
const CodeBlock: React.FC<{
  className?: string;
  children?: React.ReactNode;
}> = ({ className, children }) => {
  const codeString = String(children).replace(/\n$/, "");
  const language = className?.replace("language-", "") || "";

  // 如果是 echarts 语言标识，直接渲染图表
  if (language === "echarts") {
    const config = tryParseEChartsFromCode(codeString);
    if (config) {
      return (
        <div className="my-4">
          <ChartRenderer option={config} height={380} />
        </div>
      );
    }
  }

  // 如果是 json 语言标识，尝试识别 ECharts 配置
  if (language === "json" || language === "" || language === "javascript") {
    const config = tryParseEChartsFromCode(codeString);
    if (config) {
      return (
        <div className="my-4">
          <ChartRenderer option={config} height={380} />
        </div>
      );
    }
  }

  // 普通代码块渲染
  return (
    <div className="relative group my-3">
      {language && (
        <div className="absolute top-0 left-0 px-3 py-1 text-[10px] font-mono text-dark-400 bg-dark-800 rounded-br-md rounded-tl-md">
          {language}
        </div>
      )}
      <CopyButton text={codeString} />
      <pre className="bg-dark-900 text-dark-100 rounded-xl p-4 pt-8 overflow-x-auto text-sm leading-relaxed scrollbar-thin">
        <code className={className}>{codeString}</code>
      </pre>
    </div>
  );
};

/** Markdown 渲染器的自定义组件 */
const markdownComponents: Components = {
  // 代码块：自动识别 ECharts
  code: ({ className, children, ...props }) => {
    const isInline = !className && typeof children === "string" && !children.includes("\n");

    if (isInline) {
      return (
        <code
          className="px-1.5 py-0.5 rounded-md bg-primary-50 text-primary-700 text-sm font-mono border border-primary-100"
          {...props}
        >
          {children}
        </code>
      );
    }

    return <CodeBlock className={className}>{children}</CodeBlock>;
  },
  // pre 标签直接透传子元素（避免双层 pre 嵌套）
  pre: ({ children }) => <>{children}</>,
  // 表格样式
  table: ({ children }) => (
    <div className="overflow-x-auto my-4 rounded-xl border border-dark-200">
      <table className="min-w-full divide-y divide-dark-200 text-sm">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-dark-50">{children}</thead>
  ),
  th: ({ children }) => (
    <th className="px-4 py-2.5 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="px-4 py-2.5 text-dark-700 border-t border-dark-100">
      {children}
    </td>
  ),
  // 链接
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-primary-600 hover:text-primary-700 underline decoration-primary-300 hover:decoration-primary-500 transition-colors"
    >
      {children}
    </a>
  ),
  // 列表
  ul: ({ children }) => (
    <ul className="list-disc list-inside space-y-1 my-2 text-dark-700">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal list-inside space-y-1 my-2 text-dark-700">
      {children}
    </ol>
  ),
  // 引用
  blockquote: ({ children }) => (
    <blockquote className="border-l-4 border-primary-300 bg-primary-50/50 pl-4 py-2 my-3 text-dark-600 italic rounded-r-lg">
      {children}
    </blockquote>
  ),
  // 标题
  h1: ({ children }) => (
    <h1 className="text-xl font-bold text-dark-900 mt-4 mb-2">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 className="text-lg font-bold text-dark-800 mt-3 mb-2">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="text-base font-semibold text-dark-800 mt-2 mb-1">{children}</h3>
  ),
  // 分割线
  hr: () => <hr className="my-4 border-dark-200" />,
  // 段落
  p: ({ children }) => <p className="my-1.5 leading-relaxed">{children}</p>,
  // 加粗
  strong: ({ children }) => (
    <strong className="font-semibold text-dark-900">{children}</strong>
  ),
};

interface ChatMessageProps {
  message: ChatMessageType;
  charts?: Record<string, unknown>[];
}

const ChatMessage: React.FC<ChatMessageProps> = ({ message, charts }) => {
  const isUser = message.role === "user";

  /** 从消息内容中提取内嵌的 ECharts 配置 */
  const inlineCharts = useMemo(() => {
    if (isUser || message.isLoading) return [];

    const extracted: Record<string, unknown>[] = [];
    const content = message.content;

    // 匹配所有代码块中的 JSON
    const codeBlockRegex = /```(?:json|echarts|javascript)?\s*\n?([\s\S]*?)```/g;
    let match;
    while ((match = codeBlockRegex.exec(content)) !== null) {
      const config = tryParseEChartsFromCode(match[1]);
      if (config) {
        extracted.push(config);
      }
    }

    return extracted;
  }, [message.content, isUser, message.isLoading]);

  /** 所有需要渲染的图表（合并传入的 charts 和内嵌图表） */
  const allCharts = useMemo(() => {
    const result = [...(charts || [])];
    // 只添加不重复的内嵌图表
    for (const ic of inlineCharts) {
      const isDuplicate = result.some(
        (c) => JSON.stringify(c) === JSON.stringify(ic)
      );
      if (!isDuplicate) {
        result.push(ic);
      }
    }
    return result;
  }, [charts, inlineCharts]);

  return (
    <div
      className={cn(
        "flex gap-3 animate-slide-up",
        isUser ? "flex-row-reverse" : "flex-row"
      )}
    >
      {/* 头像 */}
      <div
        className={cn(
          "w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0",
          isUser
            ? "bg-primary-600"
            : "bg-gradient-to-br from-violet-500 to-purple-600"
        )}
      >
        {isUser ? (
          <User className="w-4 h-4 text-white" />
        ) : (
          <Bot className="w-4 h-4 text-white" />
        )}
      </div>

      {/* 消息内容 */}
      <div
        className={cn(
          "max-w-[80%] rounded-2xl px-4 py-3",
          isUser
            ? "bg-primary-600 text-white"
            : "bg-white dark:bg-dark-800 border border-dark-200 dark:border-dark-700"
        )}
      >
        {message.isLoading ? (
          <div className="flex items-center gap-2 text-dark-500 dark:text-dark-400">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span className="text-sm">正在分析中...</span>
          </div>
        ) : (
          <>
            <div
              className={cn(
                "prose prose-sm max-w-none",
                isUser ? "prose-invert" : "prose-slate"
              )}
            >
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={isUser ? undefined : markdownComponents}
              >
                {message.content}
              </ReactMarkdown>
              {/* 流式输出打字光标 */}
              {message.isStreaming && (
                <span className="inline-block w-2 h-4 ml-0.5 bg-primary-500 animate-pulse rounded-sm" />
              )}
            </div>

            {/* 额外传入的图表（非内嵌） */}
            {allCharts.length > 0 && !isUser && (
              <div className="mt-4 space-y-4">
                {allCharts.map((chart, index) => (
                  <ChartRenderer
                    key={`chart-${index}`}
                    option={chart}
                    height={380}
                    className="border-none shadow-none"
                  />
                ))}
              </div>
            )}

            <p
              className={cn(
                "text-[10px] mt-2",
                isUser ? "text-primary-200" : "text-dark-400"
              )}
            >
              {formatTime(message.timestamp)}
            </p>
          </>
        )}
      </div>
    </div>
  );
};

interface ChatMessageListProps {
  messages: ChatMessageType[];
  chartsByMessageId?: Map<string, Record<string, unknown>[]>;
}

const ChatMessageList: React.FC<ChatMessageListProps> = ({
  messages,
  chartsByMessageId,
}) => {
  return (
    <div className="space-y-4 px-1">
      {messages.map((msg) => (
        <ChatMessage
          key={msg.id}
          message={msg}
          charts={chartsByMessageId?.get(msg.id)}
        />
      ))}
    </div>
  );
};

export default ChatMessageList;
