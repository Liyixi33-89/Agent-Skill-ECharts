/**
 * Data Parsing 技能
 * 负责解析 CSV、Excel、JSON 文件，提取数据结构信息
 */
import Papa from "papaparse";
import * as XLSX from "xlsx";
import type { ParsedDataset, ColumnInfo } from "@/types";

/** 检测列的数据类型 */
const detectColumnType = (
  values: unknown[]
): "string" | "number" | "date" | "boolean" | "unknown" => {
  const nonNullValues = values.filter(
    (v) => v !== null && v !== undefined && v !== ""
  );

  if (nonNullValues.length === 0) return "unknown";

  const sampleSize = Math.min(nonNullValues.length, 100);
  const sample = nonNullValues.slice(0, sampleSize);

  // 检测布尔类型
  const boolCount = sample.filter(
    (v) =>
      typeof v === "boolean" ||
      v === "true" ||
      v === "false" ||
      v === "0" ||
      v === "1"
  ).length;
  if (boolCount / sampleSize > 0.8) return "boolean";

  // 检测数字类型
  const numberCount = sample.filter((v) => {
    if (typeof v === "number") return true;
    const num = Number(v);
    return !isNaN(num) && String(v).trim() !== "";
  }).length;
  if (numberCount / sampleSize > 0.8) return "number";

  // 检测日期类型
  const dateCount = sample.filter((v) => {
    if (v instanceof Date) return true;
    const dateStr = String(v);
    const datePatterns = [
      /^\d{4}-\d{2}-\d{2}/, // YYYY-MM-DD
      /^\d{2}\/\d{2}\/\d{4}/, // MM/DD/YYYY
      /^\d{4}\/\d{2}\/\d{2}/, // YYYY/MM/DD
    ];
    return datePatterns.some((p) => p.test(dateStr));
  }).length;
  if (dateCount / sampleSize > 0.8) return "date";

  return "string";
};

/** 提取列信息 */
const extractColumnInfo = (
  columnName: string,
  rows: Record<string, unknown>[]
): ColumnInfo => {
  const values = rows.map((row) => row[columnName]);
  const type = detectColumnType(values);
  const nonNullValues = values.filter(
    (v) => v !== null && v !== undefined && v !== ""
  );
  const uniqueValues = new Set(nonNullValues);

  return {
    name: columnName,
    type,
    sampleValues: nonNullValues.slice(0, 5) as (
      | string
      | number
      | boolean
      | null
    )[],
    nullCount: values.length - nonNullValues.length,
    uniqueCount: uniqueValues.size,
  };
};

/** 解析 CSV 文件 */
export const parseCSV = (file: File): Promise<ParsedDataset> => {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      dynamicTyping: true,
      skipEmptyLines: true,
      complete: (results) => {
        const rows = results.data as Record<string, unknown>[];
        const columnNames = results.meta.fields || [];
        const columns = columnNames.map((name) =>
          extractColumnInfo(name, rows)
        );

        resolve({
          fileName: file.name,
          fileType: "csv",
          columns,
          rows,
          totalRows: rows.length,
          totalColumns: columns.length,
          parsedAt: new Date().toISOString(),
        });
      },
      error: (error) => {
        reject(new Error(`CSV 解析失败: ${error.message}`));
      },
    });
  });
};

/** 解析 Excel 文件 */
export const parseExcel = (file: File): Promise<ParsedDataset> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const firstSheet = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheet];
        const rows = XLSX.utils.sheet_to_json(worksheet) as Record<
          string,
          unknown
        >[];

        if (rows.length === 0) {
          reject(new Error("Excel 文件为空"));
          return;
        }

        const columnNames = Object.keys(rows[0]);
        const columns = columnNames.map((name) =>
          extractColumnInfo(name, rows)
        );

        resolve({
          fileName: file.name,
          fileType: "excel",
          columns,
          rows,
          totalRows: rows.length,
          totalColumns: columns.length,
          parsedAt: new Date().toISOString(),
        });
      } catch (err) {
        reject(
          new Error(
            `Excel 解析失败: ${err instanceof Error ? err.message : "未知错误"}`
          )
        );
      }
    };
    reader.onerror = () => reject(new Error("文件读取失败"));
    reader.readAsArrayBuffer(file);
  });
};

/** 解析 JSON 文件 */
export const parseJSON = (file: File): Promise<ParsedDataset> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const jsonData = JSON.parse(e.target?.result as string);
        const rows = Array.isArray(jsonData) ? jsonData : [jsonData];

        if (rows.length === 0) {
          reject(new Error("JSON 文件为空"));
          return;
        }

        const columnNames = Object.keys(rows[0]);
        const columns = columnNames.map((name) =>
          extractColumnInfo(name, rows)
        );

        resolve({
          fileName: file.name,
          fileType: "json",
          columns,
          rows,
          totalRows: rows.length,
          totalColumns: columns.length,
          parsedAt: new Date().toISOString(),
        });
      } catch (err) {
        reject(
          new Error(
            `JSON 解析失败: ${err instanceof Error ? err.message : "未知错误"}`
          )
        );
      }
    };
    reader.onerror = () => reject(new Error("文件读取失败"));
    reader.readAsText(file);
  });
};

/** 根据文件类型自动选择解析器 */
export const parseFile = (file: File): Promise<ParsedDataset> => {
  const extension = file.name.split(".").pop()?.toLowerCase();

  switch (extension) {
    case "csv":
      return parseCSV(file);
    case "xlsx":
    case "xls":
      return parseExcel(file);
    case "json":
      return parseJSON(file);
    default:
      return Promise.reject(
        new Error(`不支持的文件格式: .${extension}，请使用 CSV、Excel 或 JSON 文件`)
      );
  }
};

/** 获取数据摘要信息（用于发送给 LLM） */
export const getDataSummary = (dataset: ParsedDataset): string => {
  const columnDescriptions = dataset.columns
    .map(
      (col) =>
        `  - ${col.name} (${col.type}): ${col.uniqueCount} 个唯一值, ${col.nullCount} 个空值, 样例: ${col.sampleValues.slice(0, 3).join(", ")}`
    )
    .join("\n");

  return `数据集: ${dataset.fileName}
总行数: ${dataset.totalRows}
总列数: ${dataset.totalColumns}
列信息:
${columnDescriptions}`;
};
