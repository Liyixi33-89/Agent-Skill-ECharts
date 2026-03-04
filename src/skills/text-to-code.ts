/**
 * Text-to-Code 技能
 * 将自然语言查询转换为数据分析操作指令
 */
import type { ParsedDataset, ChartType } from "@/types";
import { callOllama, buildSystemPrompt } from "./llm-provider";
import { getDataSummary } from "./data-parsing";
import {
  generateChartByType,
  generateOverviewCharts,
} from "./chart-generation";
import {
  calculateDatasetStats,
  detectAnomalies,
  predictTrends,
  calculateCorrelation,
  generateAnalysisSummary,
} from "./data-analysis";

/** 分析指令类型 */
interface AnalysisCommand {
  action:
    | "chart"
    | "stats"
    | "anomaly"
    | "trend"
    | "correlation"
    | "overview"
    | "filter"
    | "summary";
  chartType?: ChartType;
  xColumn?: string;
  yColumn?: string;
  title?: string;
  filterCondition?: string;
}

/** 判断一个 JSON 对象是否像 ECharts 配置 */
const isEChartsConfig = (obj: Record<string, unknown>): boolean => {
  // 包含 series 字段是最强信号
  if (obj.series) return true;
  // 包含 xAxis/yAxis + title 也可以
  if ((obj.xAxis || obj.yAxis) && obj.title) return true;
  // 包含 tooltip + legend
  if (obj.tooltip && obj.legend) return true;
  return false;
};

/** 解析 LLM 返回内容中的图表配置（支持多种格式） */
const extractEChartsConfig = (
  content: string
): Record<string, unknown>[] => {
  const configs: Record<string, unknown>[] = [];

  // 1. 匹配 ```echarts ... ``` 格式
  const echartsRegex = /```echarts\s*([\s\S]*?)```/g;
  let match;
  while ((match = echartsRegex.exec(content)) !== null) {
    try {
      const config = JSON.parse(match[1].trim());
      if (typeof config === "object" && config !== null) {
        configs.push(config as Record<string, unknown>);
      }
    } catch {
      // 解析失败时忽略
    }
  }

  // 2. 匹配 ```json ... ``` 格式，并判断是否为 ECharts 配置
  const jsonRegex = /```json\s*([\s\S]*?)```/g;
  while ((match = jsonRegex.exec(content)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      if (
        typeof parsed === "object" &&
        parsed !== null &&
        !Array.isArray(parsed) &&
        isEChartsConfig(parsed as Record<string, unknown>)
      ) {
        configs.push(parsed as Record<string, unknown>);
      }
    } catch {
      // 解析失败时忽略
    }
  }

  // 3. 匹配裸的 ``` ... ``` 代码块（无语言标识），尝试解析为 ECharts
  const bareRegex = /```\s*\n([\s\S]*?)```/g;
  while ((match = bareRegex.exec(content)) !== null) {
    const text = match[1].trim();
    // 排除已被前面匹配过的
    if (text.startsWith("{")) {
      try {
        const parsed = JSON.parse(text);
        if (
          typeof parsed === "object" &&
          parsed !== null &&
          !Array.isArray(parsed) &&
          isEChartsConfig(parsed as Record<string, unknown>)
        ) {
          // 避免重复添加
          const isDuplicate = configs.some(
            (c) => JSON.stringify(c) === JSON.stringify(parsed)
          );
          if (!isDuplicate) {
            configs.push(parsed as Record<string, unknown>);
          }
        }
      } catch {
        // 不是 JSON，忽略
      }
    }
  }

  // 4. 尝试匹配非代码块中的裸 JSON（花括号开头且包含 "series"）
  const bareJsonRegex = /(?:^|\n)\s*(\{[\s\S]*?"series"[\s\S]*?\})\s*(?:\n|$)/g;
  while ((match = bareJsonRegex.exec(content)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      if (
        typeof parsed === "object" &&
        parsed !== null &&
        isEChartsConfig(parsed as Record<string, unknown>)
      ) {
        const isDuplicate = configs.some(
          (c) => JSON.stringify(c) === JSON.stringify(parsed)
        );
        if (!isDuplicate) {
          configs.push(parsed as Record<string, unknown>);
        }
      }
    } catch {
      // 不是合法 JSON
    }
  }

  return configs;
};

/** 解析分析指令 */
const extractAnalysisCommands = (content: string): AnalysisCommand[] => {
  const commands: AnalysisCommand[] = [];
  const regex = /```analysis\s*([\s\S]*?)```/g;
  let match;

  while ((match = regex.exec(content)) !== null) {
    try {
      const cmd = JSON.parse(match[1].trim());
      commands.push(cmd);
    } catch {
      // 解析失败时忽略
    }
  }

  return commands;
};

/** 基于关键词的快速意图识别（不依赖 LLM） */
const quickIntentDetection = (
  query: string
): AnalysisCommand | null => {
  const lowerQuery = query.toLowerCase();

  // 概览类
  if (
    lowerQuery.includes("概览") ||
    lowerQuery.includes("总览") ||
    lowerQuery.includes("overview")
  ) {
    return { action: "overview" };
  }

  // 统计类
  if (
    lowerQuery.includes("统计") ||
    lowerQuery.includes("平均") ||
    lowerQuery.includes("均值") ||
    lowerQuery.includes("标准差")
  ) {
    return { action: "stats" };
  }

  // 异常类
  if (
    lowerQuery.includes("异常") ||
    lowerQuery.includes("离群") ||
    lowerQuery.includes("outlier") ||
    lowerQuery.includes("anomal")
  ) {
    return { action: "anomaly" };
  }

  // 趋势类
  if (
    lowerQuery.includes("趋势") ||
    lowerQuery.includes("预测") ||
    lowerQuery.includes("trend") ||
    lowerQuery.includes("forecast")
  ) {
    return { action: "trend" };
  }

  // 相关性
  if (
    lowerQuery.includes("相关") ||
    lowerQuery.includes("关联") ||
    lowerQuery.includes("correlation")
  ) {
    return { action: "correlation" };
  }

  // 图表类
  if (lowerQuery.includes("柱状图") || lowerQuery.includes("bar")) {
    return { action: "chart", chartType: "bar" };
  }
  if (
    lowerQuery.includes("折线图") ||
    lowerQuery.includes("线图") ||
    lowerQuery.includes("line")
  ) {
    return { action: "chart", chartType: "line" };
  }
  if (lowerQuery.includes("饼图") || lowerQuery.includes("pie")) {
    return { action: "chart", chartType: "pie" };
  }
  if (lowerQuery.includes("散点图") || lowerQuery.includes("scatter")) {
    return { action: "chart", chartType: "scatter" };
  }

  // 报告/摘要
  if (
    lowerQuery.includes("报告") ||
    lowerQuery.includes("摘要") ||
    lowerQuery.includes("report") ||
    lowerQuery.includes("summary")
  ) {
    return { action: "summary" };
  }

  return null;
};

/** 执行分析命令并返回结果 */
const executeCommand = (
  command: AnalysisCommand,
  dataset: ParsedDataset
): {
  text: string;
  charts: Record<string, unknown>[];
} => {
  const charts: Record<string, unknown>[] = [];
  let text = "";

  switch (command.action) {
    case "overview": {
      text = generateAnalysisSummary(dataset);
      charts.push(...generateOverviewCharts(dataset));
      break;
    }
    case "stats": {
      const stats = calculateDatasetStats(dataset);
      text = "## 📊 统计分析结果\n\n";
      for (const s of stats) {
        text += `**${s.column}**: 均值=${s.mean}, 中位数=${s.median}, 标准差=${s.stdDev}, 范围=[${s.min}, ${s.max}]\n\n`;
      }
      break;
    }
    case "anomaly": {
      const anomalies = detectAnomalies(dataset);
      text = `## ⚠️ 异常检测结果\n\n共发现 **${anomalies.length}** 个异常值\n\n`;
      for (const a of anomalies.slice(0, 10)) {
        const icon =
          a.severity === "high"
            ? "🔴"
            : a.severity === "medium"
              ? "🟡"
              : "🟢";
        text += `${icon} ${a.description}\n\n`;
      }
      break;
    }
    case "trend": {
      const trends = predictTrends(dataset);
      text = "## 📈 趋势预测结果\n\n";
      for (const t of trends) {
        const icon =
          t.trend === "increasing"
            ? "📈"
            : t.trend === "decreasing"
              ? "📉"
              : t.trend === "fluctuating"
                ? "📊"
                : "➡️";
        text += `${icon} ${t.description} (拟合优度 R²=${t.r2})\n\n`;
      }
      break;
    }
    case "correlation": {
      const corr = calculateCorrelation(dataset);
      text = "## 🔗 相关性分析\n\n";
      text += "| | " + corr.columns.join(" | ") + " |\n";
      text += "| --- |" + corr.columns.map(() => " --- ").join("|") + "|\n";
      corr.matrix.forEach((row, i) => {
        text +=
          `| **${corr.columns[i]}** | ` +
          row.map((v) => v.toFixed(3)).join(" | ") +
          " |\n";
      });
      break;
    }
    case "chart": {
      const chartType = command.chartType || "bar";
      charts.push(
        generateChartByType(
          dataset,
          chartType,
          command.xColumn,
          command.yColumn,
          command.title
        )
      );
      text = `已生成 ${chartType} 图表`;
      break;
    }
    case "summary": {
      text = generateAnalysisSummary(dataset);
      charts.push(...generateOverviewCharts(dataset));
      break;
    }
  }

  return { text, charts };
};

/** 主要分析入口：将自然语言转换为分析结果 */
export const analyzeWithNaturalLanguage = async (
  query: string,
  dataset: ParsedDataset,
  useLLM: boolean = true
): Promise<{
  text: string;
  charts: Record<string, unknown>[];
}> => {
  // 1. 快速意图识别
  const quickIntent = quickIntentDetection(query);

  if (quickIntent) {
    const result = executeCommand(quickIntent, dataset);
    
    // 如果使用 LLM，增强回复
    if (useLLM) {
      try {
        const dataSummary = getDataSummary(dataset);
        const systemPrompt = buildSystemPrompt(dataSummary);
        const enhancedPrompt = `用户问题: ${query}\n\n我已经完成了基础分析，结果如下:\n${result.text}\n\n请基于以上分析结果，用自然语言提供更详细的解读和建议。不需要重复数据，只提供洞察。`;
        
        const llmResponse = await callOllama([
          { role: "system", content: systemPrompt },
          { role: "user", content: enhancedPrompt },
        ]);

        return {
          text: result.text + "\n\n---\n\n### 🤖 AI 洞察\n\n" + llmResponse,
          charts: result.charts,
        };
      } catch {
        // LLM 不可用时返回基础结果
        return result;
      }
    }

    return result;
  }

  // 2. 使用 LLM 进行复杂分析
  if (useLLM) {
    try {
      const dataSummary = getDataSummary(dataset);
      const systemPrompt = buildSystemPrompt(dataSummary);

      const llmResponse = await callOllama([
        { role: "system", content: systemPrompt },
        { role: "user", content: query },
      ]);

      // 解析 LLM 返回的图表配置
      const echartsConfigs = extractEChartsConfig(llmResponse);
      const analysisCommands = extractAnalysisCommands(llmResponse);

      // 执行分析命令
      let charts: Record<string, unknown>[] = [...echartsConfigs];
      let additionalText = "";

      for (const cmd of analysisCommands) {
        const cmdResult = executeCommand(cmd, dataset);
        charts.push(...cmdResult.charts);
        additionalText += cmdResult.text + "\n";
      }

      // 清理 LLM 返回内容中的代码块（已提取为图表的部分）
      let cleanedResponse = llmResponse
        .replace(/```echarts[\s\S]*?```/g, "")
        .replace(/```analysis[\s\S]*?```/g, "");

      // 清理已被识别为 ECharts 配置的 json 代码块
      cleanedResponse = cleanedResponse.replace(
        /```json\s*([\s\S]*?)```/g,
        (_match, jsonStr: string) => {
          try {
            const parsed = JSON.parse(jsonStr.trim());
            if (
              typeof parsed === "object" &&
              parsed !== null &&
              !Array.isArray(parsed) &&
              isEChartsConfig(parsed as Record<string, unknown>)
            ) {
              return ""; // 移除已提取的图表配置
            }
          } catch {
            // 不是合法 JSON，保留原样
          }
          return _match;
        }
      );

      // 清理裸代码块中的 ECharts 配置
      cleanedResponse = cleanedResponse.replace(
        /```\s*\n([\s\S]*?)```/g,
        (_match, codeStr: string) => {
          const text = codeStr.trim();
          if (text.startsWith("{")) {
            try {
              const parsed = JSON.parse(text);
              if (
                typeof parsed === "object" &&
                parsed !== null &&
                isEChartsConfig(parsed as Record<string, unknown>)
              ) {
                return "";
              }
            } catch {
              // 保留原样
            }
          }
          return _match;
        }
      );

      cleanedResponse = cleanedResponse.trim();

      return {
        text: cleanedResponse + (additionalText ? "\n\n" + additionalText : ""),
        charts,
      };
    } catch (error) {
      // LLM 不可用时的降级处理
      const fallbackResult = executeCommand({ action: "overview" }, dataset);
      return {
        text:
          `⚠️ AI 模型暂时不可用 (${error instanceof Error ? error.message : "连接失败"})，已为您生成基础分析：\n\n` +
          fallbackResult.text,
        charts: fallbackResult.charts,
      };
    }
  }

  // 3. 无 LLM 时的默认分析
  return executeCommand({ action: "overview" }, dataset);
};
