/**
 * 规则索引结构 - 为规则集合构建高效索引
 * 支持通过诊断编码、手术编码、收费项目编码进行 O(1) 查找
 */

import { Rule, Condition } from '../models/rule.js';
import { debug } from '../utils/logger.js';

/**
 * 索引条目
 */
interface IndexEntry {
  rule: Rule;
  conditions: Condition[];
}

/**
 * 规则索引类
 * 为医保规则构建多维索引结构，提升查询性能
 */
export class RuleIndex {
  /** 按诊断码索引: code -> IndexEntry[] */
  private diagnosisIndex: Map<string, IndexEntry[]> = new Map();
  /** 按手术码索引: code -> IndexEntry[] */
  private surgeryIndex: Map<string, IndexEntry[]> = new Map();
  /** 按收费项目码索引: code -> IndexEntry[] */
  private itemIndex: Map<string, IndexEntry[]> = new Map();
  /** 规则总数 */
  private ruleCount: number = 0;
  /** 索引最后更新时间 */
  private lastUpdated: string = new Date().toISOString();

  /**
   * 添加单条规则到索引
   */
  addRule(rule: Rule): void {
    const entry: IndexEntry = {
      rule,
      conditions: rule.conditions,
    };

    for (const condition of rule.conditions) {
      if (condition.type === 'diagnosis') {
        // 优先使用 code，如果没有则从 value 数组中提取
        if (condition.code) {
          this.addToIndex(this.diagnosisIndex, condition.code, entry);
        } else if (Array.isArray(condition.value)) {
          for (const v of condition.value) {
            this.addToIndex(this.diagnosisIndex, String(v), entry);
          }
        }
      } else if (condition.type === 'surgery' && condition.code) {
        this.addToIndex(this.surgeryIndex, condition.code, entry);
      } else if (condition.type === 'item' && condition.code) {
        this.addToIndex(this.itemIndex, condition.code, entry);
      }
    }

    this.ruleCount++;
    this.lastUpdated = new Date().toISOString();
  }

  /**
   * 批量加载规则
   */
  bulkLoad(rules: Rule[]): void {
    debug(`[RuleIndex] 开始批量加载 ${rules.length} 条规则`);
    for (const rule of rules) {
      this.addRule(rule);
    }
    debug(`[RuleIndex] 批量加载完成: 共 ${this.ruleCount} 条规则, 诊断索引 ${this.diagnosisIndex.size} 项, 手术索引 ${this.surgeryIndex.size} 项, 收费项目索引 ${this.itemIndex.size} 项`);
  }

  /**
   * 按诊断码查询
   */
  queryByDiagnosis(code: string): Rule[] {
    const entries = this.diagnosisIndex.get(code) || [];
    return entries.map(e => e.rule);
  }

  /**
   * 按手术码查询
   */
  queryBySurgery(code: string): Rule[] {
    const entries = this.surgeryIndex.get(code) || [];
    return entries.map(e => e.rule);
  }

  /**
   * 按收费项目码查询
   */
  queryByItem(code: string): Rule[] {
    const entries = this.itemIndex.get(code) || [];
    return entries.map(e => e.rule);
  }

  /**
   * 组合条件查询
   */
  queryByCombined(params: {
    diagnosis?: string;
    surgery?: string;
    item?: string;
  }): Rule[] {
    const { diagnosis, surgery, item } = params;
    const resultSets: Set<Rule>[] = [];

    if (diagnosis) {
      const diagnosisRules = new Set(this.queryByDiagnosis(diagnosis));
      if (diagnosisRules.size > 0) {
        resultSets.push(diagnosisRules);
      }
    }

    if (surgery) {
      const surgeryRules = new Set(this.queryBySurgery(surgery));
      if (surgeryRules.size > 0) {
        resultSets.push(surgeryRules);
      }
    }

    if (item) {
      const itemRules = new Set(this.queryByItem(item));
      if (itemRules.size > 0) {
        resultSets.push(itemRules);
      }
    }

    if (resultSets.length === 0) {
      return [];
    }

    // 返回所有匹配集合的交集
    let intersection = resultSets[0];
    for (let i = 1; i < resultSets.length; i++) {
      intersection = new Set([...intersection].filter(x => resultSets[i].has(x)));
    }

    return Array.from(intersection);
  }

  /**
   * 构建诊断码索引（显式方法，用于重建索引）
   */
  buildDiagnosisIndex(): void {
    this.diagnosisIndex.clear();
    // 索引已通过 addRule 自动构建，此方法用于显式重建
  }

  /**
   * 构建手术码索引（显式方法，用于重建索引）
   */
  buildSurgeryIndex(): void {
    this.surgeryIndex.clear();
    // 索引已通过 addRule 自动构建，此方法用于显式重建
  }

  /**
   * 构建收费项目码索引（显式方法，用于重建索引）
   */
  buildItemIndex(): void {
    this.itemIndex.clear();
    // 索引已通过 addRule 自动构建，此方法用于显式重建
  }

  /**
   * 获取索引统计信息
   */
  getStats(): {
    totalRules: number;
    diagnosisCount: number;
    surgeryCount: number;
    itemCount: number;
    lastUpdated: string;
  } {
    return {
      totalRules: this.ruleCount,
      diagnosisCount: this.diagnosisIndex.size,
      surgeryCount: this.surgeryIndex.size,
      itemCount: this.itemIndex.size,
      lastUpdated: this.lastUpdated,
    };
  }

  /**
   * 序列化索引以支持持久化
   */
  serialize(): string {
    const data = {
      diagnosisIndex: Array.from(this.diagnosisIndex.entries()),
      surgeryIndex: Array.from(this.surgeryIndex.entries()),
      itemIndex: Array.from(this.itemIndex.entries()),
      ruleCount: this.ruleCount,
      lastUpdated: this.lastUpdated,
    };
    return JSON.stringify(data);
  }

  /**
   * 反序列化索引
   */
  static deserialize(json: string): RuleIndex {
    const data = JSON.parse(json);
    const index = new RuleIndex();

    index.diagnosisIndex = new Map(data.diagnosisIndex);
    index.surgeryIndex = new Map(data.surgeryIndex);
    index.itemIndex = new Map(data.itemIndex);
    index.ruleCount = data.ruleCount;
    index.lastUpdated = data.lastUpdated;

    return index;
  }

  /**
   * 清空所有索引
   */
  clear(): void {
    this.diagnosisIndex.clear();
    this.surgeryIndex.clear();
    this.itemIndex.clear();
    this.ruleCount = 0;
    this.lastUpdated = new Date().toISOString();
  }

  /**
   * 私有方法：添加到索引
   */
  private addToIndex(
    index: Map<string, IndexEntry[]>,
    code: string,
    entry: IndexEntry
  ): void {
    const normalizedCode = this.normalizeCode(code);
    const existing = index.get(normalizedCode);
    if (existing) {
      existing.push(entry);
    } else {
      index.set(normalizedCode, [entry]);
    }
  }

  /**
   * 标准化编码格式
   */
  private normalizeCode(code: string): string {
    // 去除空格，转大写
    return code.trim().toUpperCase();
  }
}