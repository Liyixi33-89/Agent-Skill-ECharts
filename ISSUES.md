# AI 数据分析桌面工具 - 问题记录

> 本文档记录项目开发过程中遇到的问题、根因分析及修复方案。

---

## 问题 1：默认 LLM 模型配置错误

**发现时间**：项目初始化后  
**严重程度**：🟡 中  
**状态**：✅ 已修复

### 问题描述

项目初始创建时，默认 LLM 模型配置为 `qwen2.5:7b`，但实际使用环境需要连接 `gpt-oss:120b-cloud` 模型。

### 影响范围

- `src/skills/llm-provider.ts` — `DEFAULT_CONFIG.model`
- `src/app/page.tsx` — `ollamaModel` 状态初始值

### 修复方案

将两处默认模型名从 `qwen2.5:7b` 统一修改为 `gpt-oss:120b-cloud`：

```typescript
// llm-provider.ts
const DEFAULT_CONFIG: OllamaConfig = {
  baseUrl: "http://localhost:11434",
  model: "gpt-oss:120b-cloud",  // ← 修改前为 "qwen2.5:7b"
  temperature: 0.3,
  maxTokens: 4096,
};

// page.tsx
const [ollamaModel, setOllamaModel] = useState("gpt-oss:120b-cloud");
```

---

## 问题 2：前端 Markdown 渲染异常 — ECharts JSON 配置原样显示

**发现时间**：LLM 返回含图表配置的响应后  
**严重程度**：🔴 高  
**状态**：✅ 已修复

### 问题描述

当 LLM 返回的消息中包含 ECharts 图表 JSON 配置时（如双轴柱状+折线图、词云配置），前端不会将其渲染为图表，而是直接以原始 JSON 文本形式显示在聊天消息中。

例如 LLM 返回如下内容：

```
图表数据双轴柱状+折线图（按地铁站聚合）
{
  "title": { "text": "深圳各地铁站餐饮概览" },
  "series": [...]
}
```

前端直接将 JSON 原文显示给用户，而非渲染为 ECharts 图表。

### 根因分析

**根因 1：`extractEChartsConfig` 识别范围过窄**

`text-to-code.ts` 中的 `extractEChartsConfig` 函数仅能识别 `` ```echarts `` 格式的代码块：

```typescript
// 原始代码 — 仅匹配 ```echarts
const regex = /```echarts\s*([\s\S]*?)```/g;
```

但 LLM 实际返回的图表配置可能是以下任一格式：
- `` ```json ... `` `` — JSON 代码块
- `` ``` ... `` `` — 无语言标识的代码块
- 裸 JSON — 直接嵌在文本中

**根因 2：`ReactMarkdown` 使用默认渲染器**

`ChatMessageList.tsx` 中 `ReactMarkdown` 使用默认的 `code` 渲染器，将所有代码块渲染为 `<pre><code>` HTML 元素，没有识别 ECharts 配置并转为图表的逻辑。

**根因 3：缺少 GFM 支持**

未安装 `remark-gfm` 插件，导致表格、删除线等 GitHub Flavored Markdown 语法无法正确渲染。

### 修复方案

#### 修改 1：增强 `text-to-code.ts` 的 ECharts 配置提取

新增 `isEChartsConfig` 辅助函数，通过 `series`/`xAxis`/`tooltip`/`legend` 等特征字段智能判断 JSON 是否为 ECharts 配置：

```typescript
const isEChartsConfig = (obj: Record<string, unknown>): boolean => {
  if (obj.series) return true;
  if ((obj.xAxis || obj.yAxis) && obj.title) return true;
  if (obj.tooltip && obj.legend) return true;
  return false;
};
```

重写 `extractEChartsConfig`，支持 4 种格式的识别：
1. `` ```echarts ... `` `` 代码块
2. `` ```json ... `` `` 代码块（通过 `isEChartsConfig` 判断）
3. 裸代码块（无语言标识，通过 JSON 解析 + 特征判断）
4. 非代码块中的裸 JSON（包含 `"series"` 关键字）

同时修复清理逻辑，使已被提取为图表的 JSON 代码块从消息文本中移除，避免重复显示。

#### 修改 2：重写 `ChatMessageList.tsx` 的 Markdown 渲染

- 安装 `remark-gfm` 和 `rehype-highlight` 插件
- 自定义 `code` 渲染器组件 `CodeBlock`，自动检测 JSON 代码块中的 ECharts 配置并渲染为图表
- 实现 `tryParseEChartsFromCode` 函数，兼容处理：
  - 含 JavaScript 函数的非标准 JSON（如 `color: function() {...}`）
  - 含尾注释的 JSON（如 `// ... 其余词`）
  - 含尾逗号的 JSON
- 增强 Markdown 样式（表格、引用、标题、代码高亮）
- 添加代码块复制按钮
- 消息中同时从 `charts` 属性和内容文本中提取图表，去重合并渲染

### 涉及文件

| 文件 | 修改内容 |
|------|----------|
| `src/skills/text-to-code.ts` | 新增 `isEChartsConfig`，重写 `extractEChartsConfig`（4 种格式），修复清理逻辑 |
| `src/components/ChatMessageList.tsx` | 全面重写，自定义 Markdown 渲染器，ECharts 自动识别 + 图表渲染 |
| `package.json` | 新增 `remark-gfm`、`rehype-highlight` 依赖 |

### 修复后的渲染流程

```
LLM 返回消息
  ↓
text-to-code 层提取 ECharts 配置（4 种格式）
  ↓
清理消息文本（移除已提取的 JSON 代码块）
  ↓
前端 ReactMarkdown + remark-gfm 渲染
  ↓
自定义 code 渲染器判断代码块内容
  ├─ 是 ECharts JSON → ChartRenderer 渲染图表
  └─ 普通代码 → 代码高亮 + 复制按钮
  ↓
合并去重 charts 属性图表 + 内嵌图表
  ↓
最终展示
```

---

## 问题 3：`src/lib/utils.ts` 文件丢失

**发现时间**：项目初始化阶段  
**严重程度**：🔴 高  
**状态**：✅ 已修复

### 问题描述

在项目创建过程中，`src/lib/utils.ts` 文件在首次创建后丢失（可能是目录创建时机问题），导致多个组件（`FileUpload`、`ChatInput`、`ChatMessageList` 等）的 import 报错，项目无法编译。

### 修复方案

重新创建 `src/lib/utils.ts` 文件，包含以下工具函数：
- `cn()` — Tailwind 类名合并（clsx + tailwind-merge）
- `generateId()` — 唯一 ID 生成
- `formatFileSize()` — 文件大小格式化
- `formatTime()` — 时间格式化

---

## 问题 4：LLM 返回含 JavaScript 函数的非标准 JSON 无法解析

**发现时间**：LLM 返回词云图表配置时  
**严重程度**：🟡 中  
**状态**：✅ 已修复（在问题 2 中一并修复）

### 问题描述

LLM 返回的词云（wordCloud）图表配置中包含 JavaScript 函数：

```json
{
  "textStyle": {
    "normal": {
      "color": function () {
        return 'rgb(' + [...].join(',') + ')'
      }
    }
  }
}
```

这不是合法的 JSON，导致 `JSON.parse()` 失败，图表配置无法被提取和渲染。

### 修复方案

在 `ChatMessageList.tsx` 的 `tryParseEChartsFromCode` 函数中添加多层 fallback 解析：

1. 先尝试直接 `JSON.parse()`
2. 失败后移除 JavaScript 函数（正则替换为默认颜色值），再次解析
3. 再失败后移除注释和尾逗号，再次解析

```typescript
// 移除 JS 函数，替换为字符串默认值
const cleaned = trimmed.replace(
  /:\s*function\s*\([^)]*\)\s*\{[^}]*\}/g,
  ': "#5470c6"'
);
```

---

## 问题汇总表

| # | 问题 | 严重程度 | 涉及文件 | 状态 |
|---|------|----------|----------|------|
| 1 | 默认 LLM 模型配置错误 | 🟡 中 | `llm-provider.ts`, `page.tsx` | ✅ 已修复 |
| 2 | Markdown 渲染异常 — ECharts JSON 原样显示 | 🔴 高 | `text-to-code.ts`, `ChatMessageList.tsx` | ✅ 已修复 |
| 3 | `utils.ts` 文件丢失导致编译失败 | 🔴 高 | `src/lib/utils.ts` | ✅ 已修复 |
| 4 | 含 JS 函数的非标准 JSON 无法解析 | 🟡 中 | `ChatMessageList.tsx` | ✅ 已修复 |
