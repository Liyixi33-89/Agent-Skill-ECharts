"use client";

/**
 * 会话列表组件
 * 从 MySQL 加载历史对话会话
 */
import React, { useState, useCallback } from "react";
import { cn, formatTime } from "@/lib/utils";
import {
  MessageSquare,
  Plus,
  Trash2,
  Clock,
  Database,
  WifiOff,
  Loader2,
} from "lucide-react";

/** 会话数据结构 */
export interface Session {
  id: string;
  title: string;
  dataset_name: string | null;
  created_at: string;
  updated_at: string;
}

interface SessionListProps {
  sessions: Session[];
  currentSessionId: string | null;
  dbStatus: "connected" | "disconnected" | "checking";
  onSelectSession: (sessionId: string) => void;
  onCreateSession: () => void;
  onDeleteSession: (sessionId: string) => void;
  isLoading?: boolean;
}

const SessionList: React.FC<SessionListProps> = ({
  sessions,
  currentSessionId,
  dbStatus,
  onSelectSession,
  onCreateSession,
  onDeleteSession,
  isLoading = false,
}) => {
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDelete = useCallback(
    async (e: React.MouseEvent, sessionId: string) => {
      e.stopPropagation();
      if (!confirm("确定删除该对话？")) return;
      setDeletingId(sessionId);
      try {
        await onDeleteSession(sessionId);
      } finally {
        setDeletingId(null);
      }
    },
    [onDeleteSession]
  );

  return (
    <div className="bg-white dark:bg-dark-800 rounded-2xl border border-dark-200 dark:border-dark-700 overflow-hidden">
      {/* 头部 */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-dark-100 dark:border-dark-700">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-primary-600" />
          <h3 className="text-sm font-semibold text-dark-800 dark:text-dark-200">
            对话历史
          </h3>
          {/* 数据库状态 */}
          <span
            className={cn(
              "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px]",
              dbStatus === "connected"
                ? "bg-green-50 text-green-600 dark:bg-green-900/30 dark:text-green-400"
                : dbStatus === "checking"
                  ? "bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400"
                  : "bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-400"
            )}
          >
            {dbStatus === "connected" ? (
              <Database className="w-2.5 h-2.5" />
            ) : (
              <WifiOff className="w-2.5 h-2.5" />
            )}
            {dbStatus === "connected" ? "MySQL" : dbStatus === "checking" ? "..." : "离线"}
          </span>
        </div>
        <button
          onClick={onCreateSession}
          tabIndex={0}
          aria-label="新建对话"
          className="p-1.5 rounded-lg hover:bg-primary-50 dark:hover:bg-primary-900/30 text-primary-600 transition-colors"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* 会话列表 */}
      <div className="max-h-64 overflow-y-auto scrollbar-thin">
        {isLoading ? (
          <div className="flex items-center justify-center py-8 text-dark-400">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        ) : sessions.length === 0 ? (
          <div className="flex flex-col items-center py-6 text-dark-400">
            <MessageSquare className="w-8 h-8 mb-2 opacity-40" />
            <p className="text-xs">暂无对话记录</p>
          </div>
        ) : (
          <div className="p-2 space-y-1">
            {sessions.map((session) => (
              <button
                key={session.id}
                onClick={() => onSelectSession(session.id)}
                tabIndex={0}
                aria-label={`切换到会话: ${session.title}`}
                className={cn(
                  "w-full group flex items-center gap-2 px-3 py-2 rounded-xl text-left transition-all",
                  currentSessionId === session.id
                    ? "bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 border border-primary-200 dark:border-primary-800"
                    : "hover:bg-dark-50 dark:hover:bg-dark-700 text-dark-700 dark:text-dark-300"
                )}
              >
                <MessageSquare className="w-3.5 h-3.5 flex-shrink-0 opacity-60" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate">{session.title}</p>
                  <p className="text-[10px] text-dark-400 flex items-center gap-1 mt-0.5">
                    <Clock className="w-2.5 h-2.5" />
                    {formatTime(session.updated_at)}
                    {session.dataset_name && (
                      <span className="text-primary-500">· {session.dataset_name}</span>
                    )}
                  </p>
                </div>
                <button
                  onClick={(e) => handleDelete(e, session.id)}
                  tabIndex={0}
                  aria-label="删除该对话"
                  className="flex-shrink-0 p-1 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-red-50 dark:hover:bg-red-900/30 text-red-500 transition-all"
                >
                  {deletingId === session.id ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Trash2 className="w-3 h-3" />
                  )}
                </button>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default SessionList;
