/**
 * Report Generation 技能
 * 自动整合分析结果生成完整报告
 */
import type { ParsedDataset, Report, ReportSection } from "@/types";
import { generateAnalysisSummary, calculateDatasetStats, detectAnomalies, predictTrends } from "./data-analysis";
import { generateOverviewCharts } from "./chart-generation";
import { callOllama, buildSystemPrompt } from "./llm-provider";
import { getDataSummary } from "./data-parsing";

/** 生成唯一 ID */
const generateId = (): string =>
  `report_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

/** 生成概览章节 */
const generateOverviewSection = (dataset: ParsedDataset): ReportSection => {
  const stats = calculateDatasetStats(dataset);

  let content = `本报告基于数据集 **${dataset.fileName}** 自动生成。\n\n`;
  content += `### 数据基本信息\n`;
  content += `- 数据量：${dataset.totalRows} 行 × ${dataset.totalColumns} 列\n`;
  content += `- 数据类型分布：\n`;

  const typeCount = dataset.columns.reduce(
    (acc, col) => {
      acc[col.type] = (acc[col.type] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  for (const [type, count] of Object.entries(typeCount)) {
    content += `  - ${type}：${count} 列\n`;
  }

  content += `\n### 数值列统计概览\n\n`;
  if (stats.length > 0) {
    content += `| 列名 | 均值 | 中位数 | 标准差 | 最小值 | 最大值 |\n`;
    content += `| --- | --- | --- | --- | --- | --- |\n`;
    for (const s of stats) {
      content += `| ${s.column} | ${s.mean} | ${s.median} | ${s.stdDev} | ${s.min} | ${s.max} |\n`;
    }
  }

  return {
    title: "数据概览",
    content,
    type: "overview",
  };
};

/** 生成异常检测章节 */
const generateAnomalySection = (dataset: ParsedDataset): ReportSection => {
  const anomalies = detectAnomalies(dataset);

  let content = "";
  if (anomalies.length === 0) {
    content = "未检测到明显的异常值，数据质量良好。✅\n";
  } else {
    content = `共检测到 **${anomalies.length}** 个异常值。\n\n`;

    const highCount = anomalies.filter((a) => a.severity === "high").length;
    const medCount = anomalies.filter((a) => a.severity === "medium").length;
    const lowCount = anomalies.filter((a) => a.severity === "low").length;

    content += `- 🔴 高严重度：${highCount} 个\n`;
    content += `- 🟡 中严重度：${medCount} 个\n`;
    content += `- 🟢 低严重度：${lowCount} 个\n\n`;

    content += `### 主要异常详情\n\n`;
    for (const a of anomalies.slice(0, 10)) {
      const icon =
        a.severity === "high" ? "🔴" : a.severity === "medium" ? "🟡" : "🟢";
      content += `${icon} ${a.description}\n\n`;
    }

    if (anomalies.length > 10) {
      content += `\n> 更多异常值未全部展示，共 ${anomalies.length - 10} 个省略。\n`;
    }
  }

  return {
    title: "异常检测",
    content,
    type: "anomaly",
  };
};

/** 生成趋势分析章节 */
const generateTrendSection = (dataset: ParsedDataset): ReportSection => {
  const trends = predictTrends(dataset);

  let content = "";
  if (trends.length === 0) {
    content = "数据中未发现明确的时间序列趋势。\n";
  } else {
    content = `对 ${trends.length} 个数值列进行了趋势分析：\n\n`;

    for (const t of trends) {
      const icon =
        t.trend === "increasing"
          ? "📈"
          : t.trend === "decreasing"
            ? "📉"
            : t.trend === "fluctuating"
              ? "📊"
              : "➡️";

      content += `### ${icon} ${t.column}\n\n`;
      content += `- 趋势：**${
        t.trend === "increasing"
          ? "上升"
          : t.trend === "decreasing"
            ? "下降"
            : t.trend === "fluctuating"
              ? "波动"
              : "平稳"
      }**\n`;
      content += `- 斜率：${t.slope}\n`;
      content += `- 拟合优度 (R²)：${t.r2}\n`;
      content += `- ${t.description}\n\n`;

      if (t.predictions.length > 0) {
        content += `**预测值：** `;
        content += t.predictions
          .map((p) => `步骤${p.x}: ${p.y}`)
          .join("，");
        content += "\n\n";
      }
    }
  }

  return {
    title: "趋势分析与预测",
    content,
    type: "trend",
  };
};

/** 生成结论章节（可选使用 LLM） */
const generateConclusionSection = async (
  dataset: ParsedDataset,
  useLLM: boolean = true
): Promise<ReportSection> => {
  const summary = generateAnalysisSummary(dataset);

  if (useLLM) {
    try {
      const dataSummary = getDataSummary(dataset);
      const systemPrompt = buildSystemPrompt(dataSummary);
      const response = await callOllama([
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: `基于以下分析结果，请写一段结论性的总结和建议（200-400字）:\n\n${summary}`,
        },
      ]);

      return {
        title: "总结与建议",
        content: response,
        type: "conclusion",
      };
    } catch {
      // LLM 不可用时使用基础结论
    }
  }

  return {
    title: "总结与建议",
    content: `基于对 ${dataset.fileName} 的自动分析，数据集包含 ${dataset.totalRows} 条记录和 ${dataset.totalColumns} 个字段。建议进一步结合业务场景进行深入分析，关注异常值和趋势变化。`,
    type: "conclusion",
  };
};

/** 生成完整分析报告 */
export const generateReport = async (
  dataset: ParsedDataset,
  useLLM: boolean = true
): Promise<Report> => {
  const overviewSection = generateOverviewSection(dataset);
  const anomalySection = generateAnomalySection(dataset);
  const trendSection = generateTrendSection(dataset);
  const conclusionSection = await generateConclusionSection(dataset, useLLM);

  // 为概览添加图表
  const overviewCharts = generateOverviewCharts(dataset);
  const analysisSection: ReportSection = {
    title: "可视化分析",
    content: "以下图表展示了数据的多维度可视化分析结果：",
    charts: overviewCharts.map((chart, i) => ({
      type: "bar" as const,
      title: String((chart as Record<string, unknown>).title || `图表 ${i + 1}`),
      series: [],
    })),
    type: "analysis",
  };

  return {
    id: generateId(),
    title: `${dataset.fileName} 数据分析报告`,
    createdAt: new Date().toISOString(),
    dataset: dataset.fileName,
    sections: [
      overviewSection,
      analysisSection,
      anomalySection,
      trendSection,
      conclusionSection,
    ],
  };
};

/** 将报告导出为 Markdown 格式 */
export const exportReportAsMarkdown = (report: Report): string => {
  let markdown = `# ${report.title}\n\n`;
  markdown += `> 生成时间：${new Date(report.createdAt).toLocaleString("zh-CN")}\n`;
  markdown += `> 数据源：${report.dataset}\n\n---\n\n`;

  for (const section of report.sections) {
    markdown += `## ${section.title}\n\n`;
    markdown += section.content + "\n\n";

    if (section.charts && section.charts.length > 0) {
      markdown += `> 📊 本节包含 ${section.charts.length} 个可视化图表\n\n`;
    }

    markdown += "---\n\n";
  }

  markdown += `\n*本报告由 AI 数据分析工具自动生成*\n`;
  return markdown;
};
