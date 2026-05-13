/**
 * 日志工具 - 使用 chalk 实现彩色控制台输出
 */

import chalk from 'chalk';

// 日志级别枚举
export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
  SILENT = 4
}

// 当前日志级别
let currentLogLevel = LogLevel.INFO;

// 是否启用文件日志
let fileLoggingEnabled = false;

// 日志文件路径
let logFilePath: string | null = null;

// 消息前缀
const prefixes: Record<number, ReturnType<typeof chalk.gray>> = {
  [LogLevel.DEBUG]: chalk.gray('[DEBUG]'),
  [LogLevel.INFO]: chalk.blue('[INFO]'),
  [LogLevel.WARN]: chalk.yellow('[WARN]'),
  [LogLevel.ERROR]: chalk.red('[ERROR]')
};

/**
 * 设置日志级别
 */
export function setLogLevel(level: LogLevel): void {
  currentLogLevel = level;
}

/**
 * 获取当前日志级别
 */
export function getLogLevel(): LogLevel {
  return currentLogLevel;
}

/**
 * 启用文件日志
 */
export function enableFileLogging(path: string): void {
  fileLoggingEnabled = true;
  logFilePath = path;
}

/**
 * 禁用文件日志
 */
export function disableFileLogging(): void {
  fileLoggingEnabled = false;
  logFilePath = null;
}

/**
 * 获取日志级别名称
 */
function getLevelName(level: LogLevel): string {
  switch (level) {
    case LogLevel.DEBUG: return 'DEBUG';
    case LogLevel.INFO: return 'INFO';
    case LogLevel.WARN: return 'WARN';
    case LogLevel.ERROR: return 'ERROR';
    default: return 'UNKNOWN';
  }
}

/**
 * 写入文件日志
 */
async function writeToFile(message: string, level: LogLevel): Promise<void> {
  if (!fileLoggingEnabled || !logFilePath) {
    return;
  }

  try {
    const fs = await import('fs');
    const path = await import('path');

    const timestamp = new Date().toISOString();
    const logEntry = `[${timestamp}] [${getLevelName(level)}] ${message}\n`;

    const logDir = path.dirname(logFilePath);
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }

    fs.appendFileSync(logFilePath, logEntry);
  } catch {
    // 静默处理文件写入错误
  }
}

/**
 * 格式化日志消息
 */
function formatMessage(level: LogLevel, message: string, ...args: unknown[]): string {
  const prefix = prefixes[level];
  const formattedArgs = args.length > 0
    ? ' ' + args.map(arg => typeof arg === 'object' ? JSON.stringify(arg) : String(arg)).join(' ')
    : '';

  return `${prefix} ${message}${formattedArgs}`;
}

/**
 * Debug 级别日志
 */
export function debug(message: string, ...args: unknown[]): void {
  if (currentLogLevel <= LogLevel.DEBUG) {
    const formatted = formatMessage(LogLevel.DEBUG, message, ...args);
    console.log(chalk.gray(formatted));
    writeToFile(formatted, LogLevel.DEBUG);
  }
}

/**
 * Info 级别日志
 */
export function info(message: string, ...args: unknown[]): void {
  if (currentLogLevel <= LogLevel.INFO) {
    const formatted = formatMessage(LogLevel.INFO, message, ...args);
    console.log(formatted);
    writeToFile(formatted, LogLevel.INFO);
  }
}

/**
 * Warn 级别日志
 */
export function warn(message: string, ...args: unknown[]): void {
  if (currentLogLevel <= LogLevel.WARN) {
    const formatted = formatMessage(LogLevel.WARN, message, ...args);
    console.warn(chalk.yellow(formatted));
    writeToFile(formatted, LogLevel.WARN);
  }
}

/**
 * Error 级别日志
 */
export function error(message: string, ...args: unknown[]): void {
  if (currentLogLevel <= LogLevel.ERROR) {
    const formatted = formatMessage(LogLevel.ERROR, message, ...args);
    console.error(chalk.red(formatted));
    writeToFile(formatted, LogLevel.ERROR);
  }
}

/**
 * 成功消息（绿色）
 */
export function success(message: string, ...args: unknown[]): void {
  if (currentLogLevel <= LogLevel.INFO) {
    const formatted = `${chalk.green('[SUCCESS]')} ${message}`;
    const formattedArgs = args.length > 0
      ? ' ' + args.map(arg => typeof arg === 'object' ? JSON.stringify(arg) : String(arg)).join(' ')
      : '';
    console.log(`${formatted}${formattedArgs}`);
  }
}

/**
 * 带标题的信息日志
 */
export function infoTitle(title: string, message: string): void {
  if (currentLogLevel <= LogLevel.INFO) {
    console.log(chalk.blue(`\n━━━ ${title} ━━━`));
    console.log(message);
    console.log();
  }
}

/**
 * 分隔线
 */
export function divider(): void {
  if (currentLogLevel <= LogLevel.INFO) {
    console.log(chalk.gray('─'.repeat(50)));
  }
}

/**
 * 列表输出
 */
export function list(items: string[], color: typeof chalk.white = chalk.white): void {
  if (currentLogLevel <= LogLevel.INFO) {
    items.forEach(item => {
      console.log(`  ${chalk.gray('•')} ${color(item)}`);
    });
  }
}

/**
 * 表格头部
 */
export function tableHeader(columns: string[]): void {
  if (currentLogLevel <= LogLevel.INFO) {
    const header = columns.map(col => chalk.bold.white(col)).join(' | ');
    console.log(header);
    console.log(chalk.gray('─'.repeat(header.length)));
  }
}

/**
 * 表格行
 */
export function tableRow(values: (string | number)[], colors?: typeof chalk.white[]): void {
  if (currentLogLevel <= LogLevel.INFO) {
    const row = values.map((val, i) => {
      const color = colors && colors[i] ? colors[i] : chalk.white;
      return color(String(val));
    }).join(' | ');
    console.log(row);
  }
}

/**
 * 进度条
 */
export function progress(current: number, total: number, label?: string): void {
  if (currentLogLevel <= LogLevel.INFO) {
    const width = 30;
    const percent = Math.floor((current / total) * 100);
    const filled = Math.floor((current / total) * width);
    const empty = width - filled;

    const bar = chalk.green('█'.repeat(filled)) + chalk.gray('░'.repeat(empty));
    const percentText = chalk.bold(`${percent}%`);
    const labelText = label ? ` ${label}` : '';

    process.stdout.write(`\r${bar} ${percentText}${labelText}`);

    if (current === total) {
      process.stdout.write('\n');
    }
  }
}

/**
 * 安静模式（静默所有输出）
 */
export function silent<T>(fn: () => T): T {
  const previousLevel = currentLogLevel;
  currentLogLevel = LogLevel.SILENT;
  const result = fn();
  currentLogLevel = previousLevel;
  return result;
}

/**
 * 临时设置日志级别
 */
export function withLevel<T>(level: LogLevel, fn: () => T): T {
  const previousLevel = currentLogLevel;
  currentLogLevel = level;
  const result = fn();
  currentLogLevel = previousLevel;
  return result;
}
