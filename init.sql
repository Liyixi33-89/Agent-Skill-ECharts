-- AI 数据分析工具 - MySQL 数据库初始化脚本
-- 使用方式: mysql -u root -p < init.sql

-- 创建数据库
CREATE DATABASE IF NOT EXISTS ai_data_analyst
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE ai_data_analyst;

-- 创建会话表
CREATE TABLE IF NOT EXISTS sessions (
  id VARCHAR(64) PRIMARY KEY COMMENT '会话唯一ID',
  title VARCHAR(255) NOT NULL DEFAULT '新对话' COMMENT '会话标题',
  dataset_name VARCHAR(255) DEFAULT NULL COMMENT '关联的数据集文件名',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间'
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci COMMENT='对话会话表';

-- 创建消息表
CREATE TABLE IF NOT EXISTS messages (
  id VARCHAR(64) PRIMARY KEY COMMENT '消息唯一ID',
  session_id VARCHAR(64) NOT NULL COMMENT '所属会话ID',
  role ENUM('user', 'assistant', 'system') NOT NULL COMMENT '消息角色',
  content TEXT NOT NULL COMMENT '消息内容（支持Markdown）',
  charts_json LONGTEXT DEFAULT NULL COMMENT 'ECharts图表配置JSON',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  INDEX idx_session_id (session_id),
  FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci COMMENT='对话消息表';
