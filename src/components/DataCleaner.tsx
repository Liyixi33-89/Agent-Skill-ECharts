"use client";

/**
 * 数据清洗面板组件
 * 提供缺失值填充、去重、类型转换、列删除等 ETL 功能
 */
import React, { useState, useCallback } from "react";
import type { ParsedDataset, ColumnInfo } from "@/types";
import { cn } from "@/lib/utils";
import {
  Eraser,
  Trash2,
  Replace,
  Filter,
  CheckCircle,
  AlertCircle,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

interface DataCleanerProps {
  dataset: ParsedDataset;
  onDatasetUpdate: (dataset: ParsedDataset) => void;
}

/** 清洗操作日志 */
interface CleanLog {
  action: string;
  detail: string;
  affectedRows: number;
  timestamp: string;
}

const DataCleaner: React.FC<DataCleanerProps> = ({
  dataset,
  onDatasetUpdate,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [logs, setLogs] = useState<CleanLog[]>([]);
  const [selectedColumn, setSelectedColumn] = useState<string>(
    dataset.columns[0]?.name || ""
  );
  const [fillValue, setFillValue] = useState("");
  const [renameValue, setRenameValue] = useState("");

  /** 添加操作日志 */
  const addLog = useCallback((action: string, detail: string, affectedRows: number) => {
    setLogs((prev) => [
      {
        action,
        detail,
        affectedRows,
        timestamp: new Date().toISOString(),
      },
      ...prev,
    ]);
  }, []);

  /** 缺失值填充 */
  const handleFillMissing = useCallback(() => {
    if (!selectedColumn) return;
    const col = dataset.columns.find((c) => c.name === selectedColumn);
    if (!col) return;

    let affected = 0;
    const newRows = dataset.rows.map((row) => {
      if (row[selectedColumn] === null || row[selectedColumn] === undefined || row[selectedColumn] === "") {
        affected++;
        const value =
          fillValue !== ""
            ? col.type === "number"
              ? Number(fillValue)
              : fillValue
            : col.type === "number"
              ? 0
              : "N/A";
        return { ...row, [selectedColumn]: value };
      }
      return row;
    });

    if (affected === 0) return;

    const newColumns = dataset.columns.map((c) =>
      c.name === selectedColumn ? { ...c, nullCount: 0 } : c
    );

    onDatasetUpdate({
      ...dataset,
      rows: newRows,
      columns: newColumns,
    });

    addLog("缺失值填充", `列 "${selectedColumn}" 填充了 ${affected} 个空值`, affected);
    setFillValue("");
  }, [dataset, selectedColumn, fillValue, onDatasetUpdate, addLog]);

  /** 去除重复行 */
  const handleRemoveDuplicates = useCallback(() => {
    const seen = new Set<string>();
    const newRows = dataset.rows.filter((row) => {
      const key = JSON.stringify(row);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const removed = dataset.rows.length - newRows.length;
    if (removed === 0) {
      addLog("去重", "数据中没有重复行", 0);
      return;
    }

    onDatasetUpdate({
      ...dataset,
      rows: newRows,
      totalRows: newRows.length,
    });

    addLog("去重", `移除了 ${removed} 行重复数据`, removed);
  }, [dataset, onDatasetUpdate, addLog]);

  /** 删除指定列 */
  const handleDeleteColumn = useCallback(() => {
    if (!selectedColumn || dataset.columns.length <= 1) return;

    const newColumns = dataset.columns.filter((c) => c.name !== selectedColumn);
    const newRows = dataset.rows.map((row) => {
      const newRow = { ...row };
      delete newRow[selectedColumn];
      return newRow;
    });

    onDatasetUpdate({
      ...dataset,
      columns: newColumns,
      rows: newRows,
      totalColumns: newColumns.length,
    });

    addLog("删除列", `删除了列 "${selectedColumn}"`, dataset.totalRows);
    setSelectedColumn(newColumns[0]?.name || "");
  }, [dataset, selectedColumn, onDatasetUpdate, addLog]);

  /** 列重命名 */
  const handleRenameColumn = useCallback(() => {
    if (!selectedColumn || !renameValue.trim()) return;
    const trimmed = renameValue.trim();
    // 避免与已有列名冲突
    if (dataset.columns.some((c) => c.name === trimmed)) return;

    const newColumns = dataset.columns.map((c) =>
      c.name === selectedColumn ? { ...c, name: trimmed } : c
    );
    const newRows = dataset.rows.map((row) => {
      const newRow: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(row)) {
        newRow[key === selectedColumn ? trimmed : key] = value;
      }
      return newRow;
    });

    onDatasetUpdate({
      ...dataset,
      columns: newColumns,
      rows: newRows,
    });

    addLog("列重命名", `"${selectedColumn}" → "${trimmed}"`, 0);
    setSelectedColumn(trimmed);
    setRenameValue("");
  }, [dataset, selectedColumn, renameValue, onDatasetUpdate, addLog]);

  /** 移除包含空值的行 */
  const handleDropNullRows = useCallback(() => {
    if (!selectedColumn) return;

    const newRows = dataset.rows.filter((row) => {
      const val = row[selectedColumn];
      return val !== null && val !== undefined && val !== "";
    });

    const removed = dataset.rows.length - newRows.length;
    if (removed === 0) {
      addLog("删除空值行", `列 "${selectedColumn}" 没有空值行`, 0);
      return;
    }

    const newColumns = dataset.columns.map((c) =>
      c.name === selectedColumn ? { ...c, nullCount: 0 } : c
    );

    onDatasetUpdate({
      ...dataset,
      rows: newRows,
      totalRows: newRows.length,
      columns: newColumns,
    });

    addLog("删除空值行", `删除了列 "${selectedColumn}" 中 ${removed} 行含空值的数据`, removed);
  }, [dataset, selectedColumn, onDatasetUpdate, addLog]);

  /** 获取列的缺失值数量 */
  const getNullCount = (colName: string): number => {
    const col = dataset.columns.find((c) => c.name === colName);
    return col?.nullCount || 0;
  };

  return (
    <div className="bg-white dark:bg-dark-800 rounded-2xl border border-dark-200 dark:border-dark-700 overflow-hidden">
      {/* 头部 */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        tabIndex={0}
        aria-label="展开/收起数据清洗面板"
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-dark-50 dark:hover:bg-dark-750 transition-colors"
      >
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center">
            <Eraser className="w-4 h-4 text-white" />
          </div>
          <div className="text-left">
            <h3 className="text-sm font-semibold text-dark-800 dark:text-dark-200">数据清洗 / ETL</h3>
            <p className="text-xs text-dark-400">
              缺失值填充 · 去重 · 列管理
            </p>
          </div>
        </div>
        {isExpanded ? (
          <ChevronUp className="w-4 h-4 text-dark-400" />
        ) : (
          <ChevronDown className="w-4 h-4 text-dark-400" />
        )}
      </button>

      {isExpanded && (
        <div className="border-t border-dark-100 dark:border-dark-700 p-4 space-y-4 animate-slide-up">
          {/* 列选择器 */}
          <div>
            <label htmlFor="clean-col-select" className="block text-xs text-dark-500 dark:text-dark-400 mb-1">
              选择操作列
            </label>
            <select
              id="clean-col-select"
              value={selectedColumn}
              onChange={(e) => setSelectedColumn(e.target.value)}
              className="w-full text-xs border border-dark-200 dark:border-dark-600 rounded-lg px-2 py-1.5 bg-white dark:bg-dark-700 dark:text-dark-200 outline-none focus:border-primary-400"
            >
              {dataset.columns.map((col) => (
                <option key={col.name} value={col.name}>
                  {col.name} ({col.type}) {getNullCount(col.name) > 0 ? `⚠️ ${getNullCount(col.name)}空值` : ""}
                </option>
              ))}
            </select>
          </div>

          {/* 操作按钮组 */}
          <div className="grid grid-cols-2 gap-2">
            {/* 缺失值填充 */}
            <div className="col-span-2 flex gap-2">
              <input
                type="text"
                value={fillValue}
                onChange={(e) => setFillValue(e.target.value)}
                placeholder="填充值（空则用默认值）"
                className="flex-1 text-xs border border-dark-200 dark:border-dark-600 rounded-lg px-2 py-1.5 bg-white dark:bg-dark-700 dark:text-dark-200 outline-none focus:border-primary-400"
              />
              <button
                onClick={handleFillMissing}
                tabIndex={0}
                aria-label="填充缺失值"
                className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
              >
                <Replace className="w-3 h-3" />
                填充空值
              </button>
            </div>

            {/* 列重命名 */}
            <div className="col-span-2 flex gap-2">
              <input
                type="text"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                placeholder="新列名"
                className="flex-1 text-xs border border-dark-200 dark:border-dark-600 rounded-lg px-2 py-1.5 bg-white dark:bg-dark-700 dark:text-dark-200 outline-none focus:border-primary-400"
              />
              <button
                onClick={handleRenameColumn}
                disabled={!renameValue.trim()}
                tabIndex={0}
                aria-label="重命名列"
                className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap"
              >
                重命名
              </button>
            </div>

            <button
              onClick={handleRemoveDuplicates}
              tabIndex={0}
              aria-label="去除重复行"
              className="flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 dark:text-amber-400 dark:bg-amber-900/30 dark:hover:bg-amber-900/50 border border-amber-200 dark:border-amber-800 rounded-lg transition-colors"
            >
              <Filter className="w-3 h-3" />
              去除重复行
            </button>

            <button
              onClick={handleDropNullRows}
              tabIndex={0}
              aria-label="删除空值行"
              className="flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium text-orange-700 bg-orange-50 hover:bg-orange-100 dark:text-orange-400 dark:bg-orange-900/30 dark:hover:bg-orange-900/50 border border-orange-200 dark:border-orange-800 rounded-lg transition-colors"
            >
              <Eraser className="w-3 h-3" />
              删除空值行
            </button>

            <button
              onClick={handleDeleteColumn}
              disabled={dataset.columns.length <= 1}
              tabIndex={0}
              aria-label="删除当前列"
              className="col-span-2 flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 dark:text-red-400 dark:bg-red-900/30 dark:hover:bg-red-900/50 border border-red-200 dark:border-red-800 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Trash2 className="w-3 h-3" />
              删除列 &quot;{selectedColumn}&quot;
            </button>
          </div>

          {/* 操作日志 */}
          {logs.length > 0 && (
            <div className="mt-3 space-y-1.5 max-h-32 overflow-y-auto scrollbar-thin">
              <p className="text-xs font-medium text-dark-500 dark:text-dark-400">操作记录</p>
              {logs.map((log, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2 text-xs text-dark-600 dark:text-dark-300 bg-dark-50 dark:bg-dark-700 rounded-lg px-3 py-1.5"
                >
                  <CheckCircle className="w-3 h-3 text-green-500 flex-shrink-0 mt-0.5" />
                  <span>
                    <strong>{log.action}</strong>: {log.detail}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DataCleaner;
