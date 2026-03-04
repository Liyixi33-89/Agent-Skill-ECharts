"use client";

/**
 * 数据预览表格组件
 */
import React, { useState, useMemo } from "react";
import type { ParsedDataset } from "@/types";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight, Database, Hash, Type, Calendar } from "lucide-react";

interface DataPreviewProps {
  dataset: ParsedDataset;
}

const PAGE_SIZE = 15;

const TYPE_ICONS: Record<string, React.ReactNode> = {
  number: <Hash className="w-3 h-3 text-blue-500" />,
  string: <Type className="w-3 h-3 text-green-500" />,
  date: <Calendar className="w-3 h-3 text-purple-500" />,
  boolean: <Database className="w-3 h-3 text-amber-500" />,
  unknown: <Database className="w-3 h-3 text-dark-400" />,
};

const DataPreview: React.FC<DataPreviewProps> = ({ dataset }) => {
  const [currentPage, setCurrentPage] = useState(0);

  const totalPages = Math.ceil(dataset.totalRows / PAGE_SIZE);
  const pageRows = useMemo(
    () =>
      dataset.rows.slice(
        currentPage * PAGE_SIZE,
        (currentPage + 1) * PAGE_SIZE
      ),
    [dataset.rows, currentPage]
  );

  const handlePrevPage = () => {
    setCurrentPage((prev) => Math.max(0, prev - 1));
  };

  const handleNextPage = () => {
    setCurrentPage((prev) => Math.min(totalPages - 1, prev + 1));
  };

  return (
    <div className="bg-white dark:bg-dark-800 rounded-2xl border border-dark-200 dark:border-dark-700 overflow-hidden">
      {/* 表头信息 */}
      <div className="px-4 py-3 bg-dark-50 dark:bg-dark-900 border-b border-dark-200 dark:border-dark-700 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-primary-600" />
          <span className="text-sm font-medium text-dark-700 dark:text-dark-200">
            {dataset.fileName}
          </span>
          <span className="text-xs text-dark-400">
            {dataset.totalRows} 行 × {dataset.totalColumns} 列
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handlePrevPage}
            disabled={currentPage === 0}
            aria-label="上一页"
            tabIndex={0}
            className="p-1 rounded hover:bg-dark-200 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs text-dark-500">
            {currentPage + 1} / {totalPages}
          </span>
          <button
            onClick={handleNextPage}
            disabled={currentPage >= totalPages - 1}
            aria-label="下一页"
            tabIndex={0}
            className="p-1 rounded hover:bg-dark-200 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 表格 */}
      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-dark-50/50 dark:bg-dark-900/50">
              <th className="px-3 py-2 text-left text-xs font-medium text-dark-400 w-12">
                #
              </th>
              {dataset.columns.map((col) => (
                <th
                  key={col.name}
                  className="px-3 py-2 text-left text-xs font-medium text-dark-600 dark:text-dark-300 min-w-[100px]"
                >
                  <div className="flex items-center gap-1">
                    {TYPE_ICONS[col.type] || TYPE_ICONS.unknown}
                    <span>{col.name}</span>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row, rowIndex) => (
              <tr
                key={rowIndex}
                className={cn(
                  "border-t border-dark-100 dark:border-dark-700 hover:bg-primary-50/30 dark:hover:bg-primary-900/20 transition-colors",
                  rowIndex % 2 === 0 ? "bg-white dark:bg-dark-800" : "bg-dark-50/20 dark:bg-dark-900/30"
                )}
              >
                <td className="px-3 py-2 text-xs text-dark-400">
                  {currentPage * PAGE_SIZE + rowIndex + 1}
                </td>
                {dataset.columns.map((col) => (
                  <td
                    key={col.name}
                    className="px-3 py-2 text-dark-700 dark:text-dark-300 max-w-[200px] truncate"
                    title={String(row[col.name] ?? "")}
                  >
                    {row[col.name] === null || row[col.name] === undefined ? (
                      <span className="text-dark-300 italic">null</span>
                    ) : (
                      String(row[col.name])
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default DataPreview;
