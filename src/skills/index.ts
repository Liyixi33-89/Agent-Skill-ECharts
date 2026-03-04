/**
 * Agent Skills 统一导出
 */

// Data Parsing 技能
export {
  parseFile,
  parseCSV,
  parseExcel,
  parseJSON,
  getDataSummary,
} from "./data-parsing";

// LLM Provider 技能
export {
  callOllama,
  streamOllamaChat,
  checkOllamaHealth,
  listOllamaModels,
  updateOllamaConfig,
  getOllamaConfig,
  buildSystemPrompt,
} from "./llm-provider";

// Chart Generation 技能
export {
  recommendChartType,
  generateBarChart,
  generateLineChart,
  generatePieChart,
  generateScatterChart,
  generateChartByType,
  generateOverviewCharts,
} from "./chart-generation";

// Data Analysis 技能
export {
  calculateColumnStats,
  calculateDatasetStats,
  detectAnomalies,
  predictTrends,
  calculateCorrelation,
  generateAnalysisSummary,
} from "./data-analysis";

// Text-to-Code 技能
export { analyzeWithNaturalLanguage } from "./text-to-code";

// Report Generation 技能
export {
  generateReport,
  exportReportAsMarkdown,
} from "./report-generation";
