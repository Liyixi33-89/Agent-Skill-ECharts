"use client";

/**
 * 导出面板组件
 * 支持导出 CSV、Excel、PNG 图表
 */
import React, { useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import type { ParsedDataset } from "@/types";
import {
  Download,
  FileText,
  FileSpreadsheet,
  Image,
  ChevronDown,
  ChevronUp,
  CheckCircle,
  Loader2,
} from "lucide-react";
import * as XLSX from "xlsx";

interface ExportPanelProps {
  dataset: ParsedDataset | null;
  overviewCharts: Record<string, unknown>[];
  className?: string;
}

const ExportPanel: React.FC<ExportPanelProps> = ({
  dataset,
  overviewCharts,
  className,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const [lastExport, setLastExport] = useState<string | null>(null);

  /** 导出为 CSV */
  const handleExportCSV = useCallback(() => {
    if (!dataset) return;
    setExporting("csv");

    try {
      const headers = dataset.columns.map((c) => c.name);
      const csvRows = [
        headers.join(","),
        ...dataset.rows.map((row) =>
          headers
            .map((h) => {
              const val = row[h];
              if (val === null || val === undefined) return "";
              const str = String(val);
              // 包含逗号、引号或换行时用引号包裹
              if (str.includes(",") || str.includes('"') || str.includes("\n")) {
                return `"${str.replace(/"/g, '""')}"`;
              }
              return str;
            })
            .join(",")
        ),
      ];

      const blob = new Blob(["\uFEFF" + csvRows.join("\n")], {
        type: "text/csv;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.download = `${dataset.fileName.replace(/\.\w+$/, "")}_export.csv`;
      link.href = url;
      link.click();
      URL.revokeObjectURL(url);
      setLastExport("csv");
    } finally {
      setExporting(null);
    }
  }, [dataset]);

  /** 导出为 Excel */
  const handleExportExcel = useCallback(() => {
    if (!dataset) return;
    setExporting("excel");

    try {
      const wsData = [
        dataset.columns.map((c) => c.name),
        ...dataset.rows.map((row) =>
          dataset.columns.map((c) => {
            const val = row[c.name];
            return val === null || val === undefined ? "" : val;
          })
        ),
      ];

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(wsData as unknown[][]);

      // 设置列宽
      ws["!cols"] = dataset.columns.map((c) => ({
        wch: Math.max(c.name.length + 2, 15),
      }));

      XLSX.utils.book_append_sheet(wb, ws, "数据");
      XLSX.writeFile(
        wb,
        `${dataset.fileName.replace(/\.\w+$/, "")}_export.xlsx`
      );
      setLastExport("excel");
    } finally {
      setExporting(null);
    }
  }, [dataset]);

  /** 批量导出所有图表为 PNG */
  const handleExportChartsPNG = useCallback(() => {
    setExporting("png");

    try {
      // 获取页面中所有 echarts 实例的 canvas
      const canvasList = document.querySelectorAll("canvas");
      if (canvasList.length === 0) {
        alert("当前页面没有图表可导出");
        setExporting(null);
        return;
      }

      canvasList.forEach((canvas, index) => {
        try {
          const url = canvas.toDataURL("image/png", 1.0);
          const link = document.createElement("a");
          link.download = `chart_${index + 1}_${Date.now()}.png`;
          link.href = url;
          link.click();
        } catch {
          // CORS 或其他限制导致无法导出
        }
      });

      setLastExport("png");
    } finally {
      setExporting(null);
    }
  }, []);

  return (
    <div
      className={cn(
        "bg-white dark:bg-dark-800 rounded-2xl border border-dark-200 dark:border-dark-700 overflow-hidden",
        className
      )}
    >
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        tabIndex={0}
        aria-label="展开/收起导出面板"
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-dark-50 dark:hover:bg-dark-750 transition-colors"
      >
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-green-600 flex items-center justify-center">
            <Download className="w-4 h-4 text-white" />
          </div>
          <div className="text-left">
            <h3 className="text-sm font-semibold text-dark-800 dark:text-dark-200">数据导出</h3>
            <p className="text-xs text-dark-400">CSV · Excel · 图表PNG</p>
          </div>
        </div>
        {isExpanded ? (
          <ChevronUp className="w-4 h-4 text-dark-400" />
        ) : (
          <ChevronDown className="w-4 h-4 text-dark-400" />
        )}
      </button>

      {isExpanded && (
        <div className="border-t border-dark-100 dark:border-dark-700 p-4 space-y-2 animate-slide-up">
          {/* CSV 导出 */}
          <button
            onClick={handleExportCSV}
            disabled={!dataset || exporting === "csv"}
            tabIndex={0}
            aria-label="导出CSV"
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-dark-50 dark:hover:bg-dark-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FileText className="w-5 h-5 text-green-600" />
            <div className="text-left flex-1">
              <p className="text-sm font-medium text-dark-700 dark:text-dark-200">导出为 CSV</p>
              <p className="text-xs text-dark-400">逗号分隔文件，兼容性最佳</p>
            </div>
            {exporting === "csv" ? (
              <Loader2 className="w-4 h-4 animate-spin text-dark-400" />
            ) : lastExport === "csv" ? (
              <CheckCircle className="w-4 h-4 text-green-500" />
            ) : null}
          </button>

          {/* Excel 导出 */}
          <button
            onClick={handleExportExcel}
            disabled={!dataset || exporting === "excel"}
            tabIndex={0}
            aria-label="导出Excel"
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-dark-50 dark:hover:bg-dark-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FileSpreadsheet className="w-5 h-5 text-blue-600" />
            <div className="text-left flex-1">
              <p className="text-sm font-medium text-dark-700 dark:text-dark-200">导出为 Excel</p>
              <p className="text-xs text-dark-400">.xlsx 格式，支持 Office 打开</p>
            </div>
            {exporting === "excel" ? (
              <Loader2 className="w-4 h-4 animate-spin text-dark-400" />
            ) : lastExport === "excel" ? (
              <CheckCircle className="w-4 h-4 text-green-500" />
            ) : null}
          </button>

          {/* PNG 图表导出 */}
          <button
            onClick={handleExportChartsPNG}
            disabled={exporting === "png"}
            tabIndex={0}
            aria-label="批量导出图表PNG"
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-dark-50 dark:hover:bg-dark-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Image className="w-5 h-5 text-purple-600" />
            <div className="text-left flex-1">
              <p className="text-sm font-medium text-dark-700 dark:text-dark-200">导出图表 PNG</p>
              <p className="text-xs text-dark-400">批量导出当前页面所有图表</p>
            </div>
            {exporting === "png" ? (
              <Loader2 className="w-4 h-4 animate-spin text-dark-400" />
            ) : lastExport === "png" ? (
              <CheckCircle className="w-4 h-4 text-green-500" />
            ) : null}
          </button>
        </div>
      )}
    </div>
  );
};

export default ExportPanel;
