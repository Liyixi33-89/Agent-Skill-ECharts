/**
 * Chart Generation 技能
 * 根据数据特征自动生成 ECharts 图表配置
 */
import type { ParsedDataset, ChartConfig, ChartType, ColumnInfo } from "@/types";

/** ECharts 主题色板 */
const THEME_COLORS = [
  "#3b82f6", "#ef4444", "#10b981", "#f59e0b", "#8b5cf6",
  "#ec4899", "#06b6d4", "#84cc16", "#f97316", "#6366f1",
];

/** 根据数据自动推荐图表类型 */
export const recommendChartType = (
  dataset: ParsedDataset,
  xColumn?: string,
  yColumn?: string
): ChartType => {
  const numericCols = dataset.columns.filter((c) => c.type === "number");
  const stringCols = dataset.columns.filter((c) => c.type === "string");
  const dateCols = dataset.columns.filter((c) => c.type === "date");

  // 如果有日期列，推荐折线图
  if (dateCols.length > 0 && numericCols.length > 0) return "line";

  // 如果有分类列和数值列
  if (stringCols.length > 0 && numericCols.length > 0) {
    const categoricalCol = xColumn
      ? dataset.columns.find((c) => c.name === xColumn)
      : stringCols[0];
    if (categoricalCol && categoricalCol.uniqueCount <= 8) return "pie";
    return "bar";
  }

  // 如果有两个数值列，推荐散点图
  if (numericCols.length >= 2) return "scatter";

  return "bar";
};

/** 根据列信息自动选择合适的 X/Y 轴 */
const autoSelectAxes = (
  columns: ColumnInfo[]
): { xAxis: string; yAxis: string } => {
  const dateCols = columns.filter((c) => c.type === "date");
  const stringCols = columns.filter((c) => c.type === "string");
  const numericCols = columns.filter((c) => c.type === "number");

  const xAxis =
    dateCols[0]?.name || stringCols[0]?.name || columns[0]?.name || "";
  const yAxis = numericCols[0]?.name || columns[1]?.name || "";

  return { xAxis, yAxis };
};

/** 聚合数据 */
const aggregateData = (
  rows: Record<string, unknown>[],
  groupBy: string,
  valueCol: string,
  method: "sum" | "avg" | "count" = "sum"
): { categories: string[]; values: number[] } => {
  const grouped = new Map<string, number[]>();

  for (const row of rows) {
    const key = String(row[groupBy] ?? "未知");
    const value = Number(row[valueCol]) || 0;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(value);
  }

  const categories: string[] = [];
  const values: number[] = [];

  for (const [key, vals] of grouped) {
    categories.push(key);
    switch (method) {
      case "sum":
        values.push(vals.reduce((a, b) => a + b, 0));
        break;
      case "avg":
        values.push(vals.reduce((a, b) => a + b, 0) / vals.length);
        break;
      case "count":
        values.push(vals.length);
        break;
    }
  }

  return { categories, values };
};

/** 生成柱状图配置 */
export const generateBarChart = (
  dataset: ParsedDataset,
  xCol?: string,
  yCol?: string,
  title?: string
): Record<string, unknown> => {
  const { xAxis, yAxis } = xCol && yCol ? { xAxis: xCol, yAxis: yCol } : autoSelectAxes(dataset.columns);
  const { categories, values } = aggregateData(dataset.rows, xAxis, yAxis);

  return {
    title: {
      text: title || `${yAxis} 按 ${xAxis} 分布`,
      left: "center",
      textStyle: { fontSize: 16, fontWeight: "bold", color: "#1e293b" },
    },
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    grid: { left: "3%", right: "4%", bottom: "3%", containLabel: true },
    xAxis: {
      type: "category",
      data: categories,
      axisLabel: { rotate: categories.length > 8 ? 45 : 0, fontSize: 12 },
    },
    yAxis: { type: "value" },
    series: [
      {
        name: yAxis,
        type: "bar",
        data: values,
        itemStyle: {
          color: {
            type: "linear",
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: THEME_COLORS[0] },
              { offset: 1, color: "#93c5fd" },
            ],
          },
          borderRadius: [4, 4, 0, 0],
        },
        emphasis: { itemStyle: { shadowBlur: 10, shadowColor: "rgba(0,0,0,0.2)" } },
      },
    ],
    animationDuration: 800,
    animationEasing: "cubicOut",
  };
};

/** 生成折线图配置 */
export const generateLineChart = (
  dataset: ParsedDataset,
  xCol?: string,
  yCols?: string[],
  title?: string
): Record<string, unknown> => {
  const { xAxis } = xCol ? { xAxis: xCol } : autoSelectAxes(dataset.columns);
  const numericCols = yCols || dataset.columns.filter((c) => c.type === "number").map((c) => c.name).slice(0, 4);

  const xData = dataset.rows.map((row) => String(row[xAxis] ?? ""));

  const series = numericCols.map((col, i) => ({
    name: col,
    type: "line",
    data: dataset.rows.map((row) => Number(row[col]) || 0),
    smooth: true,
    lineStyle: { width: 2 },
    itemStyle: { color: THEME_COLORS[i % THEME_COLORS.length] },
    areaStyle: numericCols.length === 1 ? {
      color: {
        type: "linear",
        x: 0, y: 0, x2: 0, y2: 1,
        colorStops: [
          { offset: 0, color: THEME_COLORS[i % THEME_COLORS.length] + "40" },
          { offset: 1, color: THEME_COLORS[i % THEME_COLORS.length] + "05" },
        ],
      },
    } : undefined,
  }));

  return {
    title: {
      text: title || `${numericCols.join(" / ")} 趋势`,
      left: "center",
      textStyle: { fontSize: 16, fontWeight: "bold", color: "#1e293b" },
    },
    tooltip: { trigger: "axis" },
    legend: { data: numericCols, bottom: 0 },
    grid: { left: "3%", right: "4%", bottom: "15%", containLabel: true },
    xAxis: {
      type: "category",
      data: xData,
      boundaryGap: false,
      axisLabel: { rotate: xData.length > 15 ? 45 : 0 },
    },
    yAxis: { type: "value" },
    series,
    animationDuration: 1000,
  };
};

/** 生成饼图配置 */
export const generatePieChart = (
  dataset: ParsedDataset,
  categoryCol?: string,
  valueCol?: string,
  title?: string
): Record<string, unknown> => {
  const { xAxis, yAxis } = categoryCol && valueCol
    ? { xAxis: categoryCol, yAxis: valueCol }
    : autoSelectAxes(dataset.columns);
  const { categories, values } = aggregateData(dataset.rows, xAxis, yAxis);

  const pieData = categories.map((name, i) => ({
    name,
    value: values[i],
    itemStyle: { color: THEME_COLORS[i % THEME_COLORS.length] },
  }));

  return {
    title: {
      text: title || `${yAxis} 按 ${xAxis} 占比`,
      left: "center",
      textStyle: { fontSize: 16, fontWeight: "bold", color: "#1e293b" },
    },
    tooltip: {
      trigger: "item",
      formatter: "{b}: {c} ({d}%)",
    },
    legend: { orient: "vertical", left: "left", top: "middle" },
    series: [
      {
        type: "pie",
        radius: ["40%", "70%"],
        center: ["55%", "50%"],
        avoidLabelOverlap: true,
        itemStyle: { borderRadius: 8, borderColor: "#fff", borderWidth: 2 },
        label: { show: true, formatter: "{b}\n{d}%" },
        emphasis: {
          label: { show: true, fontSize: 16, fontWeight: "bold" },
          itemStyle: { shadowBlur: 10, shadowColor: "rgba(0,0,0,0.2)" },
        },
        data: pieData,
      },
    ],
    animationType: "scale",
    animationDuration: 800,
  };
};

/** 生成散点图配置 */
export const generateScatterChart = (
  dataset: ParsedDataset,
  xCol?: string,
  yCol?: string,
  title?: string
): Record<string, unknown> => {
  const numericCols = dataset.columns.filter((c) => c.type === "number");
  const xAxis = xCol || numericCols[0]?.name || "";
  const yAxis = yCol || numericCols[1]?.name || "";

  const scatterData = dataset.rows.map((row) => [
    Number(row[xAxis]) || 0,
    Number(row[yAxis]) || 0,
  ]);

  return {
    title: {
      text: title || `${xAxis} vs ${yAxis}`,
      left: "center",
      textStyle: { fontSize: 16, fontWeight: "bold", color: "#1e293b" },
    },
    tooltip: {
      trigger: "item",
      formatter: (params: { value: number[] }) =>
        `${xAxis}: ${params.value[0]}<br/>${yAxis}: ${params.value[1]}`,
    },
    xAxis: { type: "value", name: xAxis },
    yAxis: { type: "value", name: yAxis },
    series: [
      {
        type: "scatter",
        data: scatterData,
        symbolSize: 8,
        itemStyle: { color: THEME_COLORS[0], opacity: 0.7 },
        emphasis: { itemStyle: { color: THEME_COLORS[1], opacity: 1 } },
      },
    ],
    animationDuration: 600,
  };
};

/** 根据 LLM 返回的图表类型自动生成配置 */
export const generateChartByType = (
  dataset: ParsedDataset,
  chartType: ChartType,
  xCol?: string,
  yCol?: string,
  title?: string
): Record<string, unknown> => {
  switch (chartType) {
    case "bar":
      return generateBarChart(dataset, xCol, yCol, title);
    case "line":
      return generateLineChart(dataset, xCol, yCol ? [yCol] : undefined, title);
    case "pie":
      return generatePieChart(dataset, xCol, yCol, title);
    case "scatter":
      return generateScatterChart(dataset, xCol, yCol, title);
    default:
      return generateBarChart(dataset, xCol, yCol, title);
  }
};

/** 自动为数据集生成概览图表 */
export const generateOverviewCharts = (
  dataset: ParsedDataset
): Record<string, unknown>[] => {
  const charts: Record<string, unknown>[] = [];
  const numericCols = dataset.columns.filter((c) => c.type === "number");
  const stringCols = dataset.columns.filter((c) => c.type === "string");
  const dateCols = dataset.columns.filter((c) => c.type === "date");

  // 如果有分类列 + 数值列 → 柱状图
  if (stringCols.length > 0 && numericCols.length > 0) {
    charts.push(
      generateBarChart(dataset, stringCols[0].name, numericCols[0].name)
    );
  }

  // 如果有日期列 + 数值列 → 折线图
  if (dateCols.length > 0 && numericCols.length > 0) {
    charts.push(
      generateLineChart(
        dataset,
        dateCols[0].name,
        numericCols.slice(0, 3).map((c) => c.name)
      )
    );
  }

  // 如果有分类列且唯一值不多 → 饼图
  if (stringCols.length > 0 && numericCols.length > 0) {
    const catCol = stringCols.find((c) => c.uniqueCount <= 10);
    if (catCol) {
      charts.push(
        generatePieChart(dataset, catCol.name, numericCols[0].name)
      );
    }
  }

  // 如果有两个数值列 → 散点图
  if (numericCols.length >= 2) {
    charts.push(
      generateScatterChart(
        dataset,
        numericCols[0].name,
        numericCols[1].name
      )
    );
  }

  return charts.length > 0 ? charts : [generateBarChart(dataset)];
};
