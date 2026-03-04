"use client";

/**
 * 聊天输入框组件
 */
import React, { useState, useRef, useEffect } from "react";
import { Send, Sparkles, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface ChatInputProps {
  onSend: (message: string) => void;
  isLoading?: boolean;
  disabled?: boolean;
  placeholder?: string;
}

const QUICK_PROMPTS = [
  "📊 数据概览分析",
  "📈 显示趋势变化",
  "⚠️ 检测异常值",
  "🔗 相关性分析",
  "📋 生成分析报告",
  "📉 各列统计摘要",
];

const ChatInput: React.FC<ChatInputProps> = ({
  onSend,
  isLoading = false,
  disabled = false,
  placeholder = "输入自然语言提问，例如：各个类别的销售额分布如何？",
}) => {
  const [input, setInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // 自动调整文本框高度
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height =
        Math.min(textareaRef.current.scrollHeight, 150) + "px";
    }
  }, [input]);

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed || isLoading || disabled) return;

    onSend(trimmed);
    setInput("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleQuickPrompt = (prompt: string) => {
    // 去掉 emoji 前缀
    const cleanPrompt = prompt.replace(/^[^\w\u4e00-\u9fff]+/, "").trim();
    onSend(cleanPrompt);
  };

  return (
    <div className="space-y-3">
      {/* 快捷操作 */}
      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            onClick={() => handleQuickPrompt(prompt)}
            disabled={isLoading || disabled}
            tabIndex={0}
            aria-label={prompt}
            className={cn(
              "px-3 py-1.5 text-xs rounded-full border transition-all",
              "hover:bg-primary-50 hover:border-primary-300 hover:text-primary-700",
              "active:scale-95",
              disabled
                ? "opacity-40 cursor-not-allowed border-dark-200 dark:border-dark-700 text-dark-400"
                : "border-dark-200 dark:border-dark-600 text-dark-600 dark:text-dark-300 bg-white dark:bg-dark-800"
            )}
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* 输入框 */}
      <div
        className={cn(
          "flex items-end gap-2 bg-white dark:bg-dark-800 rounded-2xl border transition-all px-4 py-3",
          disabled
            ? "border-dark-200 dark:border-dark-700 opacity-60"
            : "border-dark-300 dark:border-dark-600 focus-within:border-primary-400 focus-within:ring-2 focus-within:ring-primary-100 dark:focus-within:ring-primary-900"
        )}
      >
        <Sparkles className="w-5 h-5 text-primary-400 flex-shrink-0 mb-0.5" />
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={isLoading || disabled}
          rows={1}
          className="flex-1 resize-none outline-none text-sm text-dark-800 dark:text-dark-200 placeholder-dark-400 bg-transparent max-h-[150px]"
          aria-label="数据分析问题输入框"
        />
        <button
          onClick={handleSend}
          disabled={!input.trim() || isLoading || disabled}
          aria-label="发送消息"
          tabIndex={0}
          className={cn(
            "flex-shrink-0 p-2 rounded-xl transition-all",
            input.trim() && !isLoading && !disabled
              ? "bg-primary-600 text-white hover:bg-primary-700 active:scale-95"
              : "bg-dark-100 text-dark-400 cursor-not-allowed"
          )}
        >
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
        </button>
      </div>
    </div>
  );
};

export default ChatInput;
