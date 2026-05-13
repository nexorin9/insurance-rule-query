/**
 * 配置文件管理
 * 支持多层路径查找：用户主目录 .insurance-rule-query.json > 当前目录
 */

import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { ConfigError } from './errors.js';

/**
 * 配置项类型定义
 */
export interface AppConfig {
  /** 规则文件路径 */
  ruleFilePath?: string;
  /** 规则目录路径 */
  ruleDirPath?: string;
  /** 日志级别 */
  logLevel?: 'error' | 'warn' | 'info' | 'debug';
  /** 默认输出格式 */
  defaultOutputFormat?: 'text' | 'json' | 'yaml';
  /** 是否启用文件日志 */
  enableFileLog?: boolean;
  /** 历史记录文件路径 */
  historyFilePath?: string;
  /** 查询超时时间（毫秒） */
  queryTimeout?: number;
  /** 最大历史记录条数 */
  maxHistoryRecords?: number;
  /** 是否启用模糊匹配 */
  enableFuzzyMatch?: boolean;
  /** 默认语言 */
  defaultLanguage?: 'zh' | 'en';
}

/**
 * 默认配置
 */
const DEFAULT_CONFIG: Required<AppConfig> = {
  ruleFilePath: './data/sample-rules.json',
  ruleDirPath: './data',
  logLevel: 'info',
  defaultOutputFormat: 'text',
  enableFileLog: true,
  historyFilePath: './logs/query-history.jsonl',
  queryTimeout: 30000,
  maxHistoryRecords: 100,
  enableFuzzyMatch: false,
  defaultLanguage: 'zh'
};

/**
 * 配置文件名
 */
const CONFIG_FILE_NAME = '.insurance-rule-query.json';

/**
 * 获取用户主目录
 */
function getUserHomeDir(): string {
  return os.homedir();
}

/**
 * 获取用户配置路径
 */
function getUserConfigPath(): string {
  return path.join(getUserHomeDir(), CONFIG_FILE_NAME);
}

/**
 * 获取当前目录配置路径
 */
function getCurrentDirConfigPath(): string {
  return path.join(process.cwd(), CONFIG_FILE_NAME);
}

/**
 * 配置文件是否存在的检查函数
 */
function fileExists(filePath: string): boolean {
  try {
    return fs.existsSync(filePath) && fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

/**
 * 加载配置文件
 * @param configPath 可选的指定配置文件路径
 * @returns 合并后的配置对象
 */
export function loadConfig(configPath?: string): Required<AppConfig> {
  const config = { ...DEFAULT_CONFIG };

  // 如果指定了配置文件路径，优先使用
  if (configPath) {
    if (!fileExists(configPath)) {
      throw new ConfigError(`配置文件不存在: ${configPath}`, configPath);
    }
    try {
      const userConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      Object.assign(config, userConfig);
      return config;
    } catch (error) {
      throw new ConfigError(
        `配置文件解析失败: ${configPath}, 错误: ${error}`,
        configPath
      );
    }
  }

  // 多层路径查找
  const searchPaths = [
    getUserConfigPath(),   // 用户主目录
    getCurrentDirConfigPath()  // 当前目录
  ];

  // 从第一个存在的配置文件加载
  for (const searchPath of searchPaths) {
    if (fileExists(searchPath)) {
      try {
        const userConfig = JSON.parse(fs.readFileSync(searchPath, 'utf-8'));
        Object.assign(config, userConfig);
        return config;
      } catch (error) {
        throw new ConfigError(
          `配置文件解析失败: ${searchPath}, 错误: ${error}`,
          searchPath
        );
      }
    }
  }

  // 没有找到配置文件，返回默认配置
  return config;
}

/**
 * 获取配置（不抛出异常）
 */
export function tryLoadConfig(configPath?: string): Required<AppConfig> {
  try {
    return loadConfig(configPath);
  } catch {
    // 返回默认配置（静默失败）
    return { ...DEFAULT_CONFIG };
  }
}

/**
 * 保存配置到文件
 */
export function saveConfig(config: AppConfig, configPath?: string): void {
  const targetPath = configPath || getCurrentDirConfigPath();
  const dirPath = path.dirname(targetPath);

  // 确保目录存在
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }

  // 合并默认配置（只保存用户自定义的配置）
  const configToSave = { ...config };
  fs.writeFileSync(targetPath, JSON.stringify(configToSave, null, 2), 'utf-8');
}

/**
 * 生成默认配置文件内容
 */
export function generateDefaultConfig(): AppConfig {
  return {
    ruleFilePath: DEFAULT_CONFIG.ruleFilePath,
    ruleDirPath: DEFAULT_CONFIG.ruleDirPath,
    logLevel: DEFAULT_CONFIG.logLevel,
    defaultOutputFormat: DEFAULT_CONFIG.defaultOutputFormat,
    enableFileLog: DEFAULT_CONFIG.enableFileLog,
    historyFilePath: DEFAULT_CONFIG.historyFilePath,
    queryTimeout: DEFAULT_CONFIG.queryTimeout,
    maxHistoryRecords: DEFAULT_CONFIG.maxHistoryRecords,
    enableFuzzyMatch: DEFAULT_CONFIG.enableFuzzyMatch,
    defaultLanguage: DEFAULT_CONFIG.defaultLanguage
  };
}

/**
 * 检查配置是否存在
 */
export function configExists(configPath?: string): boolean {
  if (configPath) {
    return fileExists(configPath);
  }
  return fileExists(getUserConfigPath()) || fileExists(getCurrentDirConfigPath());
}

/**
 * 获取配置路径（用于显示给用户）
 */
export function getConfigPathHint(): string {
  const userPath = getUserConfigPath();
  const currentPath = getCurrentDirConfigPath();
  return `用户主目录: ${userPath}\n当前目录: ${currentPath}`;
}

/**
 * 验证配置项
 */
export function validateConfig(config: AppConfig): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // 验证日志级别
  if (config.logLevel !== undefined) {
    const validLogLevels = ['error', 'warn', 'info', 'debug'];
    if (!validLogLevels.includes(config.logLevel)) {
      errors.push(`无效的日志级别: ${config.logLevel}, 有效值为: ${validLogLevels.join(', ')}`);
    }
  }

  // 验证输出格式
  if (config.defaultOutputFormat !== undefined) {
    const validFormats = ['text', 'json', 'yaml'];
    if (!validFormats.includes(config.defaultOutputFormat)) {
      errors.push(`无效的输出格式: ${config.defaultOutputFormat}, 有效值为: ${validFormats.join(', ')}`);
    }
  }

  // 验证超时时间
  if (config.queryTimeout !== undefined) {
    if (typeof config.queryTimeout !== 'number' || config.queryTimeout < 0) {
      errors.push(`无效的查询超时时间: ${config.queryTimeout}, 必须为非负数字`);
    }
  }

  // 验证历史记录条数
  if (config.maxHistoryRecords !== undefined) {
    if (typeof config.maxHistoryRecords !== 'number' || config.maxHistoryRecords < 0) {
      errors.push(`无效的最大历史记录条数: ${config.maxHistoryRecords}, 必须为非负数字`);
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

export default loadConfig;