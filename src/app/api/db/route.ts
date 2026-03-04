/**
 * 数据库 API 路由
 * 会话和消息的 CRUD 操作
 */
import { NextRequest, NextResponse } from "next/server";
import { getPool, initDatabase } from "@/lib/db";
import type { RowDataPacket } from "mysql2";

/** 确保数据库已初始化 */
let dbInitialized = false;
const ensureDb = async () => {
  if (!dbInitialized) {
    try {
      await initDatabase();
      dbInitialized = true;
    } catch (error) {
      console.error("数据库初始化失败:", error);
      throw error;
    }
  }
};

/** GET - 查询会话列表或指定会话的消息 */
export const GET = async (request: NextRequest) => {
  try {
    await ensureDb();
    const db = getPool();
    const { searchParams } = new URL(request.url);
    const action = searchParams.get("action");

    // 获取所有会话列表
    if (action === "sessions") {
      const [rows] = await db.execute<RowDataPacket[]>(
        "SELECT id, title, dataset_name, created_at, updated_at FROM sessions ORDER BY updated_at DESC"
      );
      return NextResponse.json({ sessions: rows });
    }

    // 获取指定会话的消息
    if (action === "messages") {
      const sessionId = searchParams.get("session_id");
      if (!sessionId) {
        return NextResponse.json({ error: "缺少 session_id" }, { status: 400 });
      }
      const [rows] = await db.execute<RowDataPacket[]>(
        "SELECT id, session_id, role, content, charts_json, created_at FROM messages WHERE session_id = ? ORDER BY created_at ASC",
        [sessionId]
      );
      // 解析 charts_json
      const messages = (rows as RowDataPacket[]).map((row) => ({
        id: row.id,
        role: row.role,
        content: row.content,
        timestamp: row.created_at,
        charts: row.charts_json ? JSON.parse(row.charts_json) : undefined,
      }));
      return NextResponse.json({ messages });
    }

    // 检查数据库连接
    if (action === "health") {
      await db.execute("SELECT 1");
      return NextResponse.json({ status: "connected" });
    }

    return NextResponse.json({ error: "未知操作" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: `数据库操作失败: ${error instanceof Error ? error.message : "未知错误"}` },
      { status: 500 }
    );
  }
};

/** POST - 创建会话或消息 */
export const POST = async (request: NextRequest) => {
  try {
    await ensureDb();
    const db = getPool();
    const body = await request.json();
    const { action } = body;

    // 创建新会话
    if (action === "create_session") {
      const { id, title, dataset_name } = body;
      await db.execute(
        "INSERT INTO sessions (id, title, dataset_name) VALUES (?, ?, ?)",
        [id, title || "新对话", dataset_name || null]
      );
      return NextResponse.json({ success: true, id });
    }

    // 保存消息
    if (action === "save_message") {
      const { id, session_id, role, content, charts_json } = body;
      await db.execute(
        "INSERT INTO messages (id, session_id, role, content, charts_json) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE content = VALUES(content), charts_json = VALUES(charts_json)",
        [id, session_id, role, content, charts_json || null]
      );
      // 更新会话的 updated_at
      await db.execute(
        "UPDATE sessions SET updated_at = NOW() WHERE id = ?",
        [session_id]
      );
      return NextResponse.json({ success: true });
    }

    // 更新会话标题
    if (action === "update_session") {
      const { id, title } = body;
      await db.execute(
        "UPDATE sessions SET title = ? WHERE id = ?",
        [title, id]
      );
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "未知操作" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: `数据库操作失败: ${error instanceof Error ? error.message : "未知错误"}` },
      { status: 500 }
    );
  }
};

/** DELETE - 删除会话 */
export const DELETE = async (request: NextRequest) => {
  try {
    await ensureDb();
    const db = getPool();
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("session_id");

    if (!sessionId) {
      return NextResponse.json({ error: "缺少 session_id" }, { status: 400 });
    }

    await db.execute("DELETE FROM sessions WHERE id = ?", [sessionId]);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: `删除失败: ${error instanceof Error ? error.message : "未知错误"}` },
      { status: 500 }
    );
  }
};
