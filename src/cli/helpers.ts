/**
 * CLI 帮助函数
 * 提供命令间共享的辅助功能
 */

import chalk from 'chalk';
import * as fs from 'fs';
import * as path from 'path';

/**
 * 全局 verbose 模式
 */
let verboseMode = false;

/**
 * 设置 verbose 模式
 */
export function setVerboseMode(enabled: boolean): void {
  verboseMode = enabled;
}

/**
 * 获取 verbose 模式状态
 */
export function isVerboseMode(): boolean {
  return verboseMode;
}

/**
 * 打印错误信息
 */
export function printError(message: string, error?: Error | unknown): void {
  console.error(chalk.red(`❌ 错误: ${message}`));
  if (verboseMode && error) {
    const errorMessage = error instanceof Error ? error.stack || error.message : String(error);
    console.error(chalk.gray(errorMessage));
  }
}

/**
 * 打印详细错误信息（带上下文）
 */
export function printDetailedError(context: string, message: string, error?: Error | unknown): void {
  console.error(chalk.red(`❌ [${context}] ${message}`));
  if (verboseMode && error) {
    const errorMessage = error instanceof Error ? error.stack || error.message : String(error);
    console.error(chalk.gray(`   详细错误: ${errorMessage}`));
  }
}

/**
 * 打印成功信息
 */
export function printSuccess(message: string): void {
  console.log(chalk.green(`✅ ${message}`));
}

/**
 * 打印警告信息
 */
export function printWarning(message: string): void {
  console.log(chalk.yellow(`⚠️ 警告: ${message}`));
}

/**
 * 打印信息
 */
export function printInfo(message: string): void {
  console.log(chalk.blue('ℹ️ ') + message);
}

/**
 * 检查文件是否存在
 */
export function fileExists(filePath: string): boolean {
  try {
    return fs.existsSync(filePath);
  } catch {
    return false;
  }
}

/**
 * 检查目录是否存在
 */
export function directoryExists(dirPath: string): boolean {
  try {
    return fs.existsSync(dirPath) && fs.statSync(dirPath).isDirectory();
  } catch {
    return false;
  }
}

/**
 * 确保目录存在
 */
export function ensureDirectory(dirPath: string): void {
  if (!directoryExists(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

/**
 * 获取文件扩展名
 */
export function getFileExtension(filePath: string): string {
  return path.extname(filePath).toLowerCase();
}

/**
 * 读取 JSON 文件
 */
export function readJsonFile<T>(filePath: string): T | null {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(content) as T;
  } catch {
    return null;
  }
}

/**
 * 写入 JSON 文件
 */
export function writeJsonFile(filePath: string, data: unknown): boolean {
  try {
    const dir = path.dirname(filePath);
    ensureDirectory(dir);
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch {
    return false;
  }
}

/**
 * 打印分隔线
 */
export function printSeparator(): void {
  console.log(chalk.gray('─'.repeat(50)));
}

/**
 * 打印标题
 */
export function printTitle(title: string): void {
  console.log(chalk.bold.cyan(title));
}

/**
 * 打印子标题
 */
export function printSubtitle(title: string): void {
  console.log(chalk.bold.yellow(title));
}

/**
 * 格式化时间戳
 */
export function formatTimestamp(date: Date = new Date()): string {
  return date.toISOString().replace('T', ' ').substring(0, 19);
}

/**
 * 打印加载进度
 */
export function printLoading(message: string): void {
  process.stdout.write(chalk.gray(`⏳ ${message}...`));
}

/**
 * 清除加载进度
 */
export function clearLoading(): void {
  process.stdout.write('\r' + ' '.repeat(50) + '\r');
}