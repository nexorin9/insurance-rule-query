/**
 * 查询历史记录模块
 * 保存每次查询记录到本地 JSON Lines 文件
 */

import * as fs from 'fs';
import * as path from 'path';
import { QueryResult } from '../models/rule.js';

export interface HistoryEntry {
  /** 查询时间 */
  timestamp: string;
  /** 查询参数 */
  query: {
    diagnosis?: string;
    surgery?: string;
    item?: string;
  };
  /** 查询结果数量 */
  resultCount: number;
  /** 命中的规则 ID 列表 */
  hitRuleIds: string[];
  /** 输出格式 */
  format: string;
}

/**
 * 获取历史文件路径
 */
function getHistoryFilePath(): string {
  const logsDir = path.join(process.cwd(), 'logs');
  return path.join(logsDir, 'query-history.jsonl');
}

/**
 * 确保 logs 目录存在
 */
function ensureLogsDir(): void {
  const logsDir = path.join(process.cwd(), 'logs');
  if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
  }
}

/**
 * 追加历史记录
 */
export function appendHistory(entry: HistoryEntry): void {
  try {
    ensureLogsDir();
    const filePath = getHistoryFilePath();
    const line = JSON.stringify(entry) + '\n';
    fs.appendFileSync(filePath, line, 'utf-8');
  } catch (error) {
    // 静默失败，不影响主流程
    console.error('保存查询历史失败:', error);
  }
}

/**
 * 读取所有历史记录
 */
export function loadHistory(): HistoryEntry[] {
  try {
    const filePath = getHistoryFilePath();
    if (!fs.existsSync(filePath)) {
      return [];
    }
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split('\n').filter(line => line.trim());
    return lines.map(line => JSON.parse(line));
  } catch (error) {
    console.error('读取查询历史失败:', error);
    return [];
  }
}

/**
 * 获取最近 N 条历史记录
 */
export function getRecentHistory(count: number = 20): HistoryEntry[] {
  const allHistory = loadHistory();
  return allHistory.slice(-count);
}

/**
 * 清除所有历史记录
 */
export function clearHistory(): void {
  try {
    const filePath = getHistoryFilePath();
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (error) {
    console.error('清除查询历史失败:', error);
  }
}

/**
 * 将查询结果转换为历史记录条目
 */
export function createHistoryEntry(
  query: { diagnosis?: string; surgery?: string; item?: string },
  results: QueryResult[],
  format: string = 'text'
): HistoryEntry {
  return {
    timestamp: new Date().toISOString(),
    query,
    resultCount: results.length,
    hitRuleIds: results.filter(r => r.hit).map(r => r.matchedRule.id),
    format,
  };
}