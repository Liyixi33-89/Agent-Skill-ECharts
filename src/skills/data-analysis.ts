/**
 * Data Analysis 技能
 * 提供统计分析、异常检测、趋势预测等能力
 */
import type { ParsedDataset, AnomalyResult, TrendPrediction } from "@/types";

/** 基础统计信息 */
export interface StatsSummary {
  column: string;
  count: number;
  mean: number;
  median: number;
  mode: number | string;
  stdDev: number;
  min: number;
  max: number;
  q1: number;
  q3: number;
  skewness: number;
}

/** 计算中位数 */
const calcMedian = (sorted: number[]): number => {
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
};

/** 计算单列统计信息 */
export const calculateColumnStats = (
  values: number[]
): Omit<StatsSummary, "column"> => {
  const filtered = values.filter((v) => !isNaN(v) && isFinite(v));
  if (filtered.length === 0) {
    return {
      count: 0, mean: 0, median: 0, mode: 0,
      stdDev: 0, min: 0, max: 0, q1: 0, q3: 0, skewness: 0,
    };
  }

  const sorted = [...filtered].sort((a, b) => a - b);
  const count = filtered.length;
  const sum = filtered.reduce((a, b) => a + b, 0);
  const mean = sum / count;
  const median = calcMedian(sorted);

  // 众数
  const freq = new Map<number, number>();
  for (const v of filtered) {
    freq.set(v, (freq.get(v) || 0) + 1);
  }
  let mode = filtered[0];
  let maxFreq = 0;
  for (const [val, f] of freq) {
    if (f > maxFreq) {
      maxFreq = f;
      mode = val;
    }
  }

  // 标准差
  const variance =
    filtered.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / count;
  const stdDev = Math.sqrt(variance);

  // 四分位数
  const lowerHalf = sorted.slice(0, Math.floor(count / 2));
  const upperHalf = sorted.slice(Math.ceil(count / 2));
  const q1 = lowerHalf.length > 0 ? calcMedian(lowerHalf) : sorted[0];
  const q3 =
    upperHalf.length > 0 ? calcMedian(upperHalf) : sorted[sorted.length - 1];

  // 偏度
  const skewness =
    count > 2
      ? (filtered.reduce((acc, v) => acc + Math.pow((v - mean) / stdDev, 3), 0) *
          count) /
        ((count - 1) * (count - 2))
      : 0;

  return {
    count,
    mean: Math.round(mean * 1000) / 1000,
    median: Math.round(median * 1000) / 1000,
    mode,
    stdDev: Math.round(stdDev * 1000) / 1000,
    min: sorted[0],
    max: sorted[sorted.length - 1],
    q1: Math.round(q1 * 1000) / 1000,
    q3: Math.round(q3 * 1000) / 1000,
    skewness: Math.round(skewness * 1000) / 1000,
  };
};

/** 计算数据集中所有数值列的统计信息 */
export const calculateDatasetStats = (
  dataset: ParsedDataset
): StatsSummary[] => {
  return dataset.columns
    .filter((col) => col.type === "number")
    .map((col) => {
      const values = dataset.rows.map((row) => Number(row[col.name]));
      return {
        column: col.name,
        ...calculateColumnStats(values),
      };
    });
};

/** IQR 异常检测 */
export const detectAnomalies = (
  dataset: ParsedDataset,
  sensitivity: number = 1.5
): AnomalyResult[] => {
  const anomalies: AnomalyResult[] = [];

  for (const col of dataset.columns) {
    if (col.type !== "number") continue;

    const values = dataset.rows.map((row) => Number(row[col.name]));
    const stats = calculateColumnStats(values);
    const iqr = stats.q3 - stats.q1;
    const lowerBound = stats.q1 - sensitivity * iqr;
    const upperBound = stats.q3 + sensitivity * iqr;

    values.forEach((value, index) => {
      if (isNaN(value) || !isFinite(value)) return;
      if (value < lowerBound || value > upperBound) {
        const deviation = Math.abs(value - stats.mean) / (stats.stdDev || 1);
        let severity: "low" | "medium" | "high" = "low";
        if (deviation > 3) severity = "high";
        else if (deviation > 2) severity = "medium";

        anomalies.push({
          column: col.name,
          index,
          value,
          expectedRange: [
            Math.round(lowerBound * 100) / 100,
            Math.round(upperBound * 100) / 100,
          ],
          severity,
          description: `${col.name} 第 ${index + 1} 行的值 ${value} 超出正常范围 [${lowerBound.toFixed(2)}, ${upperBound.toFixed(2)}]`,
        });
      }
    });
  }

  return anomalies.sort((a, b) => {
    const severityOrder = { high: 0, medium: 1, low: 2 };
    return severityOrder[a.severity] - severityOrder[b.severity];
  });
};

/** 简单线性回归 */
const linearRegression = (
  xValues: number[],
  yValues: number[]
): { slope: number; intercept: number; r2: number } => {
  const n = xValues.length;
  if (n === 0) return { slope: 0, intercept: 0, r2: 0 };

  const sumX = xValues.reduce((a, b) => a + b, 0);
  const sumY = yValues.reduce((a, b) => a + b, 0);
  const sumXY = xValues.reduce((acc, x, i) => acc + x * yValues[i], 0);
  const sumX2 = xValues.reduce((acc, x) => acc + x * x, 0);
  const sumY2 = yValues.reduce((acc, y) => acc + y * y, 0);

  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;

  // R² 计算
  const ssRes = yValues.reduce(
    (acc, y, i) => acc + Math.pow(y - (slope * xValues[i] + intercept), 2),
    0
  );
  const ssTot = yValues.reduce(
    (acc, y) => acc + Math.pow(y - sumY / n, 2),
    0
  );
  const r2 = ssTot === 0 ? 0 : 1 - ssRes / ssTot;

  return {
    slope: Math.round(slope * 10000) / 10000,
    intercept: Math.round(intercept * 10000) / 10000,
    r2: Math.round(r2 * 10000) / 10000,
  };
};

/** 趋势预测 */
export const predictTrends = (
  dataset: ParsedDataset,
  predictionSteps: number = 5
): TrendPrediction[] => {
  const predictions: TrendPrediction[] = [];

  for (const col of dataset.columns) {
    if (col.type !== "number") continue;

    const values = dataset.rows.map((row) => Number(row[col.name]));
    const validValues = values.filter((v) => !isNaN(v) && isFinite(v));

    if (validValues.length < 3) continue;

    const xValues = validValues.map((_, i) => i);
    const { slope, intercept, r2 } = linearRegression(xValues, validValues);

    // 判断趋势类型
    let trend: TrendPrediction["trend"] = "stable";
    const relativeSlope = Math.abs(slope) / (Math.abs(intercept) || 1);

    if (relativeSlope > 0.05) {
      trend = slope > 0 ? "increasing" : "decreasing";
    }

    // 判断波动性
    const stats = calculateColumnStats(validValues);
    const cv = stats.stdDev / (Math.abs(stats.mean) || 1); // 变异系数
    if (cv > 0.5 && r2 < 0.3) {
      trend = "fluctuating";
    }

    // 生成预测值
    const futurePoints = Array.from({ length: predictionSteps }, (_, i) => ({
      x: validValues.length + i,
      y:
        Math.round(
          (slope * (validValues.length + i) + intercept) * 100
        ) / 100,
    }));

    let trendDesc = "";
    switch (trend) {
      case "increasing":
        trendDesc = `${col.name} 呈上升趋势，每步约增长 ${slope.toFixed(4)}`;
        break;
      case "decreasing":
        trendDesc = `${col.name} 呈下降趋势，每步约下降 ${Math.abs(slope).toFixed(4)}`;
        break;
      case "stable":
        trendDesc = `${col.name} 整体保持稳定`;
        break;
      case "fluctuating":
        trendDesc = `${col.name} 波动较大，变异系数为 ${cv.toFixed(2)}`;
        break;
    }

    predictions.push({
      column: col.name,
      trend,
      slope,
      r2,
      predictions: futurePoints,
      description: trendDesc,
    });
  }

  return predictions;
};

/** 计算相关性矩阵 */
export const calculateCorrelation = (
  dataset: ParsedDataset
): { columns: string[]; matrix: number[][] } => {
  const numericCols = dataset.columns.filter((c) => c.type === "number");
  const colNames = numericCols.map((c) => c.name);
  const colData = numericCols.map((col) =>
    dataset.rows.map((row) => Number(row[col.name]) || 0)
  );

  const matrix = colNames.map((_, i) =>
    colNames.map((_, j) => {
      if (i === j) return 1;
      const x = colData[i];
      const y = colData[j];
      const n = x.length;
      const sumX = x.reduce((a, b) => a + b, 0);
      const sumY = y.reduce((a, b) => a + b, 0);
      const sumXY = x.reduce((acc, xi, k) => acc + xi * y[k], 0);
      const sumX2 = x.reduce((acc, xi) => acc + xi * xi, 0);
      const sumY2 = y.reduce((acc, yi) => acc + yi * yi, 0);

      const numerator = n * sumXY - sumX * sumY;
      const denominator = Math.sqrt(
        (n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY)
      );

      return denominator === 0
        ? 0
        : Math.round((numerator / denominator) * 1000) / 1000;
    })
  );

  return { columns: colNames, matrix };
};

/** 生成分析摘要文本 */
export const generateAnalysisSummary = (
  dataset: ParsedDataset
): string => {
  const stats = calculateDatasetStats(dataset);
  const anomalies = detectAnomalies(dataset);
  const trends = predictTrends(dataset);

  let summary = `## 📊 数据概览\n`;
  summary += `- 数据集: **${dataset.fileName}**\n`;
  summary += `- 总行数: **${dataset.totalRows}** 行\n`;
  summary += `- 总列数: **${dataset.totalColumns}** 列\n\n`;

  if (stats.length > 0) {
    summary += `## 📈 统计摘要\n`;
    for (const s of stats) {
      summary += `### ${s.column}\n`;
      summary += `- 均值: ${s.mean} | 中位数: ${s.median} | 标准差: ${s.stdDev}\n`;
      summary += `- 范围: [${s.min}, ${s.max}] | 四分位: [${s.q1}, ${s.q3}]\n\n`;
    }
  }

  if (anomalies.length > 0) {
    summary += `## ⚠️ 异常检测\n`;
    summary += `发现 **${anomalies.length}** 个异常值\n`;
    const highAnomalies = anomalies.filter((a) => a.severity === "high");
    if (highAnomalies.length > 0) {
      summary += `其中 **${highAnomalies.length}** 个高严重度异常:\n`;
      for (const a of highAnomalies.slice(0, 5)) {
        summary += `- ${a.description}\n`;
      }
    }
    summary += "\n";
  }

  if (trends.length > 0) {
    summary += `## 📉 趋势分析\n`;
    for (const t of trends) {
      summary += `- ${t.description} (R²=${t.r2})\n`;
    }
  }

  return summary;
};
