"use client";

/**
 * 报告查看器组件
 */
import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import type { Report } from "@/types";
import { cn } from "@/lib/utils";
import {
  FileText,
  Download,
  ChevronRight,
  Clock,
  X,
} from "lucide-react";
import { exportReportAsMarkdown } from "@/skills/report-generation";

interface ReportViewerProps {
  report: Report | null;
  onClose: () => void;
}

const SECTION_ICONS: Record<string, string> = {
  overview: "📋",
  analysis: "📊",
  anomaly: "⚠️",
  trend: "📈",
  conclusion: "💡",
};

const ReportViewer: React.FC<ReportViewerProps> = ({ report, onClose }) => {
  const [activeSection, setActiveSection] = useState(0);

  if (!report) return null;

  /** 导出报告 */
  const handleExport = () => {
    const markdown = exportReportAsMarkdown(report);
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.download = `${report.title}.md`;
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-white dark:bg-dark-800 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* 报告头部 */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-dark-200 dark:border-dark-700">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center">
              <FileText className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-dark-800 dark:text-dark-100">
                {report.title}
              </h2>
              <p className="text-xs text-dark-400 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {new Date(report.createdAt).toLocaleString("zh-CN")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExport}
              tabIndex={0}
              aria-label="导出报告"
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-primary-600 border border-primary-200 rounded-lg hover:bg-primary-50 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              导出 Markdown
            </button>
            <button
              onClick={onClose}
              tabIndex={0}
              aria-label="关闭报告"
              className="p-1.5 rounded-lg hover:bg-dark-100 transition-colors"
            >
              <X className="w-5 h-5 text-dark-500" />
            </button>
          </div>
        </div>

        {/* 报告内容 */}
        <div className="flex flex-1 overflow-hidden">
          {/* 侧边导航 */}
          <nav className="w-48 border-r border-dark-100 dark:border-dark-700 p-3 space-y-1 bg-dark-50/50 dark:bg-dark-900/50">
            {report.sections.map((section, index) => (
              <button
                key={index}
                onClick={() => setActiveSection(index)}
                tabIndex={0}
                aria-label={section.title}
                className={cn(
                  "w-full flex items-center gap-2 px-3 py-2 rounded-xl text-left text-sm transition-colors",
                  activeSection === index
                    ? "bg-primary-100 dark:bg-primary-900/40 text-primary-700 dark:text-primary-300 font-medium"
                    : "text-dark-600 dark:text-dark-400 hover:bg-dark-100 dark:hover:bg-dark-700"
                )}
              >
                <span>{SECTION_ICONS[section.type] || "📄"}</span>
                <span className="truncate">{section.title}</span>
                {activeSection === index && (
                  <ChevronRight className="w-3 h-3 ml-auto" />
                )}
              </button>
            ))}
          </nav>

          {/* 正文内容 */}
          <div className="flex-1 overflow-y-auto scrollbar-thin p-6">
            <article className="prose prose-sm max-w-none prose-slate dark:prose-invert">
              <h2>
                {SECTION_ICONS[report.sections[activeSection].type]}{" "}
                {report.sections[activeSection].title}
              </h2>
              <ReactMarkdown>
                {report.sections[activeSection].content}
              </ReactMarkdown>
            </article>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReportViewer;
