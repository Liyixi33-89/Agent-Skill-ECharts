/**
 * LLM Provider 技能
 * 对接 Ollama 本地 LLM，提供自然语言理解能力
 */
import type { OllamaConfig, OllamaModel } from "@/types";

const DEFAULT_CONFIG: OllamaConfig = {
  baseUrl: "http://localhost:11434",
  model: "gpt-oss:120b-cloud",
  temperature: 0.3,
  maxTokens: 4096,
};

let currentConfig: OllamaConfig = { ...DEFAULT_CONFIG };

/** 更新 Ollama 配置 */
export const updateOllamaConfig = (config: Partial<OllamaConfig>): void => {
  currentConfig = { ...currentConfig, ...config };
};

/** 获取当前 Ollama 配置 */
export const getOllamaConfig = (): OllamaConfig => ({ ...currentConfig });

/** 检查 Ollama 服务是否可用 */
export const checkOllamaHealth = async (): Promise<boolean> => {
  try {
    const response = await fetch(`${currentConfig.baseUrl}/api/tags`, {
      method: "GET",
      signal: AbortSignal.timeout(5000),
    });
    return response.ok;
  } catch {
    return false;
  }
};

/** 获取可用模型列表 */
export const listOllamaModels = async (): Promise<OllamaModel[]> => {
  try {
    const response = await fetch(`${currentConfig.baseUrl}/api/tags`);
    if (!response.ok) throw new Error("获取模型列表失败");
    const data = await response.json();
    return data.models || [];
  } catch {
    return [];
  }
};

/** 流式调用 Ollama 生成接口 */
export const streamOllamaChat = async function* (
  messages: { role: string; content: string }[],
  onToken?: (token: string) => void
): AsyncGenerator<string, void, unknown> {
  const response = await fetch(`${currentConfig.baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: currentConfig.model,
      messages,
      stream: true,
      options: {
        temperature: currentConfig.temperature,
        num_predict: currentConfig.maxTokens,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Ollama 调用失败: ${response.statusText}`);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error("无法读取响应流");

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const json = JSON.parse(line);
        if (json.message?.content) {
          const token = json.message.content;
          onToken?.(token);
          yield token;
        }
      } catch {
        // 忽略解析错误
      }
    }
  }
};

/** 非流式调用 Ollama */
export const callOllama = async (
  messages: { role: string; content: string }[]
): Promise<string> => {
  const response = await fetch(`${currentConfig.baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: currentConfig.model,
      messages,
      stream: false,
      options: {
        temperature: currentConfig.temperature,
        num_predict: currentConfig.maxTokens,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Ollama 调用失败: ${response.statusText}`);
  }

  const data = await response.json();
  return data.message?.content || "";
};

/** 构建系统提示词 */
export const buildSystemPrompt = (dataSummary: string): string => {
  return `你是一个专业的数据分析 AI 助手。你可以帮助用户分析数据、生成图表和发现洞察。

当前数据集信息:
${dataSummary}

你的能力包括:
1. 数据分析：统计摘要、分组聚合、排序筛选
2. 图表生成：根据数据特征推荐并生成合适的 ECharts 图表配置
3. 异常检测：识别数据中的异常值和离群点
4. 趋势预测：分析时间序列趋势并进行预测
5. 报告生成：整合分析结果生成分析报告

回复格式要求:
- 用中文回复
- 如果需要生成图表，请在回复中包含 JSON 格式的 ECharts 配置，用 \`\`\`echarts 和 \`\`\` 包裹
- 如果需要执行数据操作，请用 \`\`\`analysis 和 \`\`\` 包裹 JSON 格式的操作指令
- 提供清晰的分析结论和可行建议`;
};
