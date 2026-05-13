/**
 * 统一数据加载器
 * 支持从本地 JSON/YAML 文件或指定目录批量加载医保规则数据
 */

import * as fs from 'fs';
import * as path from 'path';
import { Rule, Action } from '../models/rule.js';
import { MedicalInsuranceParser } from '../parsers/medicalInsuranceParser.js';
import {
  CliError,
  ErrorCode,
  createFileNotFoundError,
  createFileReadError,
  createFileParseError,
  createInvalidFormatError,
  createDataValidationError,
  createEmptyDataError,
} from './cliErrors.js';
import { debug, info, warn } from './logger.js';

/**
 * 加载选项
 */
export interface DataLoaderOptions {
  /** 是否自动校验规则 */
  autoValidate?: boolean;
  /** 是否允许重复规则 ID */
  allowDuplicateId?: boolean;
  /** 编码前缀映射 */
  codePrefixes?: Record<string, string>;
  /** 默认报销比例 */
  defaultReimbursementRate?: number;
}

/**
 * 加载结果
 */
export interface LoadResult {
  /** 加载的规则数组 */
  rules: Rule[];
  /** 加载失败的文件及错误 */
  errors: Array<{ file: string; error: string }>;
  /** 统计信息 */
  stats: {
    totalFiles: number;
    successFiles: number;
    failedFiles: number;
    totalRules: number;
    duplicateRules: number;
  };
}

/**
 * 统一数据加载器
 */
export class DataLoader {
  private options: Required<DataLoaderOptions>;
  private parser: MedicalInsuranceParser;
  private loadedRules: Map<string, Rule> = new Map();

  constructor(options: DataLoaderOptions = {}) {
    this.options = {
      autoValidate: options.autoValidate ?? true,
      allowDuplicateId: options.allowDuplicateId ?? false,
      codePrefixes: options.codePrefixes ?? {
        'diagnosis': 'D',
        'surgery': 'S',
        'item': 'I',
        'drug': 'DR',
        'material': 'M'
      },
      defaultReimbursementRate: options.defaultReimbursementRate ?? 100
    };

    this.parser = new MedicalInsuranceParser({
      autoGenerateId: true,
      codePrefixes: this.options.codePrefixes,
      defaultReimbursementRate: this.options.defaultReimbursementRate
    });
  }

  /**
   * 从单文件加载
   */
  loadFromFile(filePath: string): Rule[] {
    debug(`[DataLoader] 开始加载文件: ${filePath}`);

    // 检查文件是否存在
    if (!fs.existsSync(filePath)) {
      debug(`[DataLoader] 文件不存在: ${filePath}`);
      throw createFileNotFoundError(filePath, 'DataLoader');
    }

    // 检查是否为有效文件
    try {
      const stat = fs.statSync(filePath);
      if (!stat.isFile()) {
        throw new CliError(ErrorCode.FILE_NOT_FOUND, `路径不是文件: ${filePath}`, 'DataLoader');
      }
    } catch (err) {
      if (err instanceof CliError) throw err;
      throw createFileReadError(filePath, err as Error, 'DataLoader');
    }

    const ext = path.extname(filePath).toLowerCase();
    let rules: Rule[];

    // 检查文件格式
    if (ext !== '.json' && ext !== '.yaml' && ext !== '.yml') {
      throw createInvalidFormatError('.json, .yaml, .yml', ext, 'DataLoader');
    }

    try {
      if (ext === '.json') {
        rules = this.loadJsonFile(filePath);
      } else if (ext === '.yaml' || ext === '.yml') {
        rules = this.loadYamlFile(filePath);
      } else {
        throw createInvalidFormatError('.json, .yaml, .yml', ext, 'DataLoader');
      }

      // 校验规则
      if (this.options.autoValidate) {
        const validationErrors = this.validateRuleSet(rules);
        if (validationErrors.length > 0) {
          const errorMessages = validationErrors.map(e => `${e.rule.id || 'unknown'}: ${e.errors.join(', ')}`);
          throw createDataValidationError(errorMessages, 'DataLoader');
        }
      }

      // 检查是否为空
      if (rules.length === 0) {
        throw createEmptyDataError('DataLoader');
      }

      // 添加到已加载规则
      for (const rule of rules) {
        this.loadedRules.set(rule.id, rule);
      }

      debug(`[DataLoader] 成功加载 ${rules.length} 条规则`);
      return rules;
    } catch (err) {
      if (err instanceof CliError) throw err;
      // 包装解析错误
      throw createFileParseError(filePath, err as Error, 'DataLoader');
    }
  }

  /**
   * 从目录批量加载
   */
  loadFromDirectory(dirPath: string, recursive: boolean = true): LoadResult {
    info(`[DataLoader] 开始加载目录: ${dirPath}`);

    // 检查目录是否存在
    if (!fs.existsSync(dirPath)) {
      warn(`[DataLoader] 目录不存在: ${dirPath}`);
      throw createFileNotFoundError(dirPath, 'DataLoader');
    }

    // 检查是否为有效目录
    try {
      const stat = fs.statSync(dirPath);
      if (!stat.isDirectory()) {
        throw new CliError(ErrorCode.FILE_NOT_FOUND, `路径不是目录: ${dirPath}`, 'DataLoader');
      }
    } catch (err) {
      if (err instanceof CliError) throw err;
      throw createFileReadError(dirPath, err as Error, 'DataLoader');
    }

    const result: LoadResult = {
      rules: [],
      errors: [],
      stats: {
        totalFiles: 0,
        successFiles: 0,
        failedFiles: 0,
        totalRules: 0,
        duplicateRules: 0
      }
    };

    const files = this.findFiles(dirPath, recursive, ['.json', '.yaml', '.yml']);
    result.stats.totalFiles = files.length;
    info(`[DataLoader] 发现 ${files.length} 个规则文件`);

    if (files.length === 0) {
      warn(`[DataLoader] 目录中没有规则文件: ${dirPath}`);
      throw createEmptyDataError('DataLoader');
    }

    for (const file of files) {
      debug(`[DataLoader] 处理文件: ${file}`);
      try {
        const rules = this.loadFromFile(file);
        const beforeCount = result.rules.length;
        const merged = this.mergeRuleSets([result.rules, rules]);
        result.rules = merged;

        const newCount = result.rules.length - beforeCount;
        const duplicates = rules.length - newCount;
        result.stats.duplicateRules += duplicates;
        result.stats.totalRules += newCount;
        result.stats.successFiles++;
        debug(`[DataLoader] 文件成功: ${file}, 新增 ${newCount} 条规则`);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : String(err);
        warn(`[DataLoader] 文件加载失败: ${file}, 错误: ${errorMessage}`);
        result.errors.push({
          file,
          error: errorMessage
        });
        result.stats.failedFiles++;
      }
    }

    info(`[DataLoader] 目录加载完成: 成功 ${result.stats.successFiles}/${result.stats.totalFiles} 文件, 共 ${result.stats.totalRules} 条规则`);
    return result;
  }

  /**
   * 查找目录下所有支持的文件
   */
  private findFiles(dirPath: string, recursive: boolean, extensions: string[]): string[] {
    const files: string[] = [];

    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isDirectory() && recursive) {
        files.push(...this.findFiles(fullPath, recursive, extensions));
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (extensions.includes(ext)) {
          files.push(fullPath);
        }
      }
    }

    return files;
  }

  /**
   * 加载 JSON 文件
   */
  private loadJsonFile(filePath: string): Rule[] {
    const content = fs.readFileSync(filePath, 'utf-8');
    const data = JSON.parse(content);
    return this.parser.parseData(data);
  }

  /**
   * 加载 YAML 文件
   */
  private loadYamlFile(filePath: string): Rule[] {
    // 简单 YAML 解析（支持基本格式）
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split('\n');
    const rules: Rule[] = [];
    let currentRule: Record<string, unknown> | null = null;
    let inRules = false;
    let currentConditions: unknown[] = [];
    let currentAction: Record<string, unknown> | null = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      // 跳过注释和空行
      if (!trimmed || trimmed.startsWith('#')) continue;

      // 检测规则区块
      if (trimmed.startsWith('规则:')) {
        inRules = true;
        continue;
      }

      if (!inRules) continue;

      // 解析规则字段
      if (trimmed.startsWith('- 规则ID:')) {
        if (currentRule) {
          rules.push(this.mapToRule(currentRule, currentConditions, currentAction));
        }
        currentRule = {};
        currentConditions = [];
        currentAction = null;
        currentRule.id = trimmed.substring(5).trim();
      } else if (trimmed.startsWith('规则名称:')) {
        if (currentRule) currentRule.name = trimmed.substring(5).trim();
      } else if (trimmed.startsWith('版本:')) {
        if (currentRule) currentRule.version = trimmed.substring(3).trim();
      } else if (trimmed.startsWith('分类:')) {
        if (currentRule) currentRule.category = trimmed.substring(3).trim();
      } else if (trimmed.startsWith('适用范围:')) {
        if (currentRule) currentRule.applicableScope = trimmed.substring(5).trim();
      } else if (trimmed.startsWith('生效日期:')) {
        if (currentRule) currentRule.effectiveDate = trimmed.substring(5).trim();
      } else if (trimmed.startsWith('失效日期:')) {
        if (currentRule) currentRule.expiryDate = trimmed.substring(5).trim();
      } else if (trimmed.startsWith('原因码:')) {
        if (currentRule) currentRule.reasonCode = trimmed.substring(4).trim();
      } else if (trimmed.startsWith('优先级:')) {
        if (currentRule) currentRule.priority = parseInt(trimmed.substring(4).trim(), 10);
      } else if (trimmed.startsWith('备注:')) {
        if (currentRule) currentRule.notes = trimmed.substring(3).trim();
      } else if (trimmed === '条件:') {
        // 开始条件块
      } else if (trimmed.startsWith('动作:')) {
        currentAction = {};
      }
    }

    // 最后一个规则
    if (currentRule) {
      rules.push(this.mapToRule(currentRule, currentConditions, currentAction));
    }

    return rules;
  }

  /**
   * 将 YAML 解析的原始数据映射为 Rule 对象
   */
  private mapToRule(raw: Record<string, unknown>, conditions: unknown[], action: Record<string, unknown> | null): Rule {
    return {
      id: raw.id as string || `R-${Date.now()}`,
      name: raw.name as string || '未命名规则',
      version: raw.version as string || '1.0',
      category: raw.category as string || '诊疗项目',
      applicableScope: raw.applicableScope as string,
      effectiveDate: raw.effectiveDate as string,
      expiryDate: raw.expiryDate as string,
      conditions: conditions as import('../models/rule.js').Condition[],
      action: (action as unknown as Action) || {
        type: 'allow' as const,
        reimbursementRate: 100
      },
      reasonCode: raw.reasonCode as string,
      priority: raw.priority as number,
      notes: raw.notes as string,
      source: 'yaml_file',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  }

  /**
   * 合并多个规则数组
   */
  mergeRuleSets(ruleSets: Rule[][]): Rule[] {
    const ruleMap = new Map<string, Rule>();

    for (const rules of ruleSets) {
      for (const rule of rules) {
        if (ruleMap.has(rule.id)) {
          // 已存在，根据选项决定处理方式
          if (!this.options.allowDuplicateId) {
            // 跳过重复规则
            continue;
          }
        }
        ruleMap.set(rule.id, rule);
      }
    }

    return Array.from(ruleMap.values());
  }

  /**
   * 校验规则集合
   */
  validateRuleSet(rules: Rule[]): Array<{ rule: Rule; errors: string[] }> {
    const validationErrors: Array<{ rule: Rule; errors: string[] }> = [];

    for (const rule of rules) {
      const errors: string[] = [];

      // 校验规则 ID
      if (!rule.id || rule.id.trim() === '') {
        errors.push('规则 ID 不能为空');
      }

      // 校验规则名称
      if (!rule.name || rule.name.trim() === '') {
        errors.push('规则名称不能为空');
      }

      // 校验条件
      if (!rule.conditions || rule.conditions.length === 0) {
        errors.push('规则至少需要一个条件');
      }

      // 校验动作
      if (!rule.action) {
        errors.push('规则必须有动作定义');
      } else {
        const validActionTypes = ['allow', 'deny', 'partial', 'reduce'];
        if (!validActionTypes.includes(rule.action.type)) {
          errors.push(`无效的动作类型: ${rule.action.type}，有效值为: ${validActionTypes.join(', ')}`);
        }

        // 部分报销应该有报销比例
        if (rule.action.type === 'partial') {
          if (rule.action.reimbursementRate === undefined) {
            errors.push('部分报销动作必须指定报销比例 (reimbursementRate)');
          }
        }
      }

      // 校验日期
      if (rule.effectiveDate && rule.expiryDate) {
        const effective = new Date(rule.effectiveDate);
        const expiry = new Date(rule.expiryDate);
        if (effective > expiry) {
          errors.push(`生效日期 ${rule.effectiveDate} 晚于失效日期 ${rule.expiryDate}`);
        }
      }

      if (errors.length > 0) {
        validationErrors.push({ rule, errors });
      }
    }

    return validationErrors;
  }

  /**
   * 获取已加载规则数量
   */
  getLoadedRuleCount(): number {
    return this.loadedRules.size;
  }

  /**
   * 获取已加载的规则数组
   */
  getLoadedRules(): Rule[] {
    return Array.from(this.loadedRules.values());
  }

  /**
   * 清空已加载规则
   */
  clear(): void {
    this.loadedRules.clear();
  }
}

/**
 * 便捷函数：从文件加载
 */
export function loadFromFile(filePath: string, options?: DataLoaderOptions): Rule[] {
  const loader = new DataLoader(options);
  return loader.loadFromFile(filePath);
}

/**
 * 便捷函数：从目录加载
 */
export function loadFromDirectory(dirPath: string, options?: DataLoaderOptions): LoadResult {
  const loader = new DataLoader(options);
  return loader.loadFromDirectory(dirPath);
}

/**
 * 便捷函数：校验规则
 */
export function validateRuleSet(rules: Rule[]): Array<{ rule: Rule; errors: string[] }> {
  const loader = new DataLoader();
  return loader.validateRuleSet(rules);
}