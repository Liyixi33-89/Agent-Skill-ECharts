/**
 * Ollama 代理 API 路由
 * 转发请求到本地 Ollama 服务，避免 CORS 问题
 */
import { NextRequest, NextResponse } from "next/server";

const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || "http://localhost:11434";

export const POST = async (request: NextRequest) => {
  try {
    const body = await request.json();
    const { action, ...params } = body;

    let url = "";
    let method = "POST";

    switch (action) {
      case "chat":
        url = `${OLLAMA_BASE_URL}/api/chat`;
        break;
      case "tags":
        url = `${OLLAMA_BASE_URL}/api/tags`;
        method = "GET";
        break;
      case "health":
        url = `${OLLAMA_BASE_URL}/api/tags`;
        method = "GET";
        break;
      default:
        return NextResponse.json(
          { error: "未知操作" },
          { status: 400 }
        );
    }

    const fetchOptions: RequestInit = {
      method,
      headers: { "Content-Type": "application/json" },
    };

    if (method === "POST") {
      fetchOptions.body = JSON.stringify(params);
    }

    const response = await fetch(url, fetchOptions);

    if (!response.ok) {
      return NextResponse.json(
        { error: `Ollama 服务响应错误: ${response.statusText}` },
        { status: response.status }
      );
    }

    // 处理流式响应
    if (params.stream) {
      const readable = response.body;
      if (!readable) {
        return NextResponse.json(
          { error: "无法读取响应流" },
          { status: 500 }
        );
      }

      return new NextResponse(readable, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
        },
      });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      {
        error: `连接 Ollama 服务失败: ${error instanceof Error ? error.message : "未知错误"}`,
        hint: "请确保 Ollama 已安装并正在运行 (ollama serve)",
      },
      { status: 503 }
    );
  }
};

export const GET = async () => {
  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
      signal: AbortSignal.timeout(5000),
    });

    if (response.ok) {
      const data = await response.json();
      return NextResponse.json({
        status: "connected",
        models: data.models || [],
      });
    }

    return NextResponse.json(
      { status: "error", message: "Ollama 服务未响应" },
      { status: 503 }
    );
  } catch {
    return NextResponse.json(
      {
        status: "disconnected",
        message: "无法连接到 Ollama 服务，请确保已启动",
      },
      { status: 503 }
    );
  }
};
