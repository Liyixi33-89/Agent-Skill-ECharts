/** 数据列信息 */
export interface ColumnInfo {
  name: string;
  type: "string" | "number" | "date" | "boolean" | "unknown";
  sampleValues: (string | number | boolean | null)[];
  nullCount: number;
  uniqueCount: number;
}

/** 解析后的数据集 */
export interface ParsedDataset {
  fileName: string;
  fileType: "csv" | "excel" | "json";
  columns: ColumnInfo[];
  rows: Record<string, unknown>[];
  totalRows: number;
  totalColumns: number;
  parsedAt: string;
}

/** 图表类型 */
export type ChartType =
  | "bar"
  | "line"
  | "pie"
  | "scatter"
  | "heatmap"
  | "radar"
  | "boxplot"
  | "funnel"
  | "gauge";

/** 图表配置 */
export interface ChartConfig {
  type: ChartType;
  title: string;
  xAxis?: string;
  yAxis?: string;
  series: SeriesConfig[];
  options?: Record<string, unknown>;
}

/** 系列配置 */
export interface SeriesConfig {
  name: string;
  dataKey: string;
  type?: ChartType;
  color?: string;
}

/** 分析结果 */
export interface AnalysisResult {
  id: string;
  query: string;
  timestamp: string;
  summary: string;
  charts: ChartConfig[];
  insights: string[];
  rawData?: Record<string, unknown>[];
  code?: string;
}

/** 对话消息 */
export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: string;
  analysis?: AnalysisResult;
  isLoading?: boolean;
  /** 是否正在流式输出 */
  isStreaming?: boolean;
}

/** Ollama 模型信息 */
export interface OllamaModel {
  name: string;
  size: number;
  digest: string;
  modified_at: string;
}

/** Ollama 请求配置 */
export interface OllamaConfig {
  baseUrl: string;
  model: string;
  temperature: number;
  maxTokens: number;
}

/** 异常检测结果 */
export interface AnomalyResult {
  column: string;
  index: number;
  value: number;
  expectedRange: [number, number];
  severity: "low" | "medium" | "high";
  description: string;
}

/** 趋势预测结果 */
export interface TrendPrediction {
  column: string;
  trend: "increasing" | "decreasing" | "stable" | "fluctuating";
  slope: number;
  r2: number;
  predictions: { x: number; y: number }[];
  description: string;
}

/** 报告内容 */
export interface Report {
  id: string;
  title: string;
  createdAt: string;
  dataset: string;
  sections: ReportSection[];
}

/** 报告章节 */
export interface ReportSection {
  title: string;
  content: string;
  charts?: ChartConfig[];
  type: "overview" | "analysis" | "anomaly" | "trend" | "conclusion";
}

/** Agent 技能枚举 */
export type AgentSkill =
  | "data-parsing"
  | "text-to-code"
  | "chart-generation"
  | "data-analysis"
  | "llm-provider"
  | "report-generation";

/** Agent 技能状态 */
export interface SkillStatus {
  skill: AgentSkill;
  name: string;
  description: string;
  isActive: boolean;
  icon: string;
}

/** 多数据集管理 */
export interface DatasetEntry {
  id: string;
  dataset: ParsedDataset;
  isActive: boolean;
  addedAt: string;
}

/** 数据库会话 */
export interface DbSession {
  id: string;
  title: string;
  dataset_name: string | null;
  created_at: string;
  updated_at: string;
}

/** 数据库消息 */
export interface DbMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: string;
  charts?: Record<string, unknown>[];
}
