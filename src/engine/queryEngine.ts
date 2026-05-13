/**
 * 规则查询引擎 - 核心查询模块
 * 输入诊断编码、手术编码、收费项目编码，通过规则索引快速查出所有适用的报销规则
 */

import { Rule, Condition, QueryResult } from '../models/rule.js';
import { RuleIndex } from './ruleIndex.js';

/**
 * 查询参数
 */
export interface QueryParams {
  /** 诊断编码（ICD-10） */
  diagnosis?: string;
  /** 手术操作编码 */
  surgery?: string;
  /** 收费项目编码 */
  item?: string;
  /** 是否需要详细解释 */
  withExplanation?: boolean;
}

/**
 * 查询引擎类
 * 负责查询医保规则，并计算匹配得分和优先级
 */
export class QueryEngine {
  private ruleIndex: RuleIndex;
  private rules: Map<string, Rule> = new Map();

  constructor(ruleIndex: RuleIndex) {
    this.ruleIndex = ruleIndex;
  }

  /**
   * 加载规则集合
   */
  loadRules(rules: Rule[]): void {
    this.rules.clear();
    for (const rule of rules) {
      this.rules.set(rule.id, rule);
      this.ruleIndex.addRule(rule);
    }
  }

  /**
   * 按诊断码查询
   */
  queryByDiagnosis(diagnosisCode: string): QueryResult[] {
    const rules = this.ruleIndex.queryByDiagnosis(diagnosisCode);
    return this.scoreAndSortRules(rules, { diagnosis: diagnosisCode });
  }

  /**
   * 按手术码查询
   */
  queryBySurgery(surgeryCode: string): QueryResult[] {
    const rules = this.ruleIndex.queryBySurgery(surgeryCode);
    return this.scoreAndSortRules(rules, { surgery: surgeryCode });
  }

  /**
   * 按收费项目码查询
   */
  queryByItem(itemCode: string): QueryResult[] {
    const rules = this.ruleIndex.queryByItem(itemCode);
    return this.scoreAndSortRules(rules, { item: itemCode });
  }

  /**
   * 组合条件查询
   */
  queryByCombined(params: QueryParams): QueryResult[] {
    const rules = this.ruleIndex.queryByCombined({
      diagnosis: params.diagnosis,
      surgery: params.surgery,
      item: params.item,
    });
    return this.scoreAndSortRules(rules, {
      diagnosis: params.diagnosis,
      surgery: params.surgery,
      item: params.item,
    });
  }

  /**
   * 查询所有适用规则
   */
  queryAll(): QueryResult[] {
    const allRules = Array.from(this.rules.values());
    return this.scoreAndSortRules(allRules, {});
  }

  /**
   * 计算规则得分并排序
   */
  private scoreAndSortRules(rules: Rule[], query: { diagnosis?: string; surgery?: string; item?: string }): QueryResult[] {
    const results: QueryResult[] = [];

    for (const rule of rules) {
      const score = this.calculateScore(rule, query);
      const hit = this.evaluateRuleHit(rule, query);

      results.push({
        matchedRule: rule,
        score,
        hit,
        reason: this.generateReason(rule, hit),
        decisionPath: this.generateDecisionPath(rule, query),
        explanation: this.generateExplanation(rule, query),
      });
    }

    // 按得分降序排序
    results.sort((a, b) => b.score - a.score);

    return results;
  }

  /**
   * 计算匹配得分（0-100）
   */
  private calculateScore(rule: Rule, query: { diagnosis?: string; surgery?: string; item?: string }): number {
    let score = 50; // 基础分

    // 优先级加成
    if (rule.priority) {
      score += Math.min(rule.priority * 5, 20);
    }

    // 条件匹配加成
    for (const condition of rule.conditions) {
      if (condition.type === 'diagnosis' && query.diagnosis && condition.code === query.diagnosis) {
        score += 15;
      } else if (condition.type === 'surgery' && query.surgery && condition.code === query.surgery) {
        score += 15;
      } else if (condition.type === 'item' && query.item && condition.code === query.item) {
        score += 15;
      }
    }

    // 有效期加成
    if (rule.effectiveDate && rule.expiryDate) {
      const now = new Date();
      const effective = new Date(rule.effectiveDate);
      const expiry = new Date(rule.expiryDate);
      if (now >= effective && now <= expiry) {
        score += 10;
      }
    }

    return Math.min(score, 100);
  }

  /**
   * 判断规则是否命中
   * 规则：如果查询提供了某类参数，则检查该类条件是否满足；如果查询未提供某类参数，则默认满足该类条件
   */
  private evaluateRuleHit(rule: Rule, query: { diagnosis?: string; surgery?: string; item?: string }): boolean {
    for (const condition of rule.conditions) {
      const match = this.evaluateCondition(condition, query);
      // 如果查询未提供该条件类型对应的参数，则默认满足
      if (this.isQueryParamMissingForConditionType(condition, query)) {
        continue;
      }
      if (!match && condition.logic !== 'OR') {
        return false;
      }
    }
    return true;
  }

  /**
   * 判断查询是否缺少某个条件类型对应的参数
   */
  private isQueryParamMissingForConditionType(
    condition: Condition,
    query: { diagnosis?: string; surgery?: string; item?: string }
  ): boolean {
    if (condition.type === 'diagnosis' && !query.diagnosis) return true;
    if (condition.type === 'surgery' && !query.surgery) return true;
    if (condition.type === 'item' && !query.item) return true;
    return false;
  }

  /**
   * 评估单个条件是否满足
   */
  private evaluateCondition(condition: import('../models/rule.js').Condition, query: { diagnosis?: string; surgery?: string; item?: string }): boolean {
    const { type, code, operator, value } = condition;

    let queryValue: string | undefined;
    if (type === 'diagnosis') queryValue = query.diagnosis;
    else if (type === 'surgery') queryValue = query.surgery;
    else if (type === 'item') queryValue = query.item;

    if (!queryValue && !code) return true;

    // 获取规则中的比对值：优先用 code，必要时从 value 数组中提取
    const ruleValues = this.extractRuleValues(condition, code, value);

    if (queryValue && ruleValues.length > 0) {
      const normalizedQuery = queryValue.toUpperCase().trim();
      switch (operator) {
        case 'eq':
          return ruleValues.some(v => v.toUpperCase() === normalizedQuery);
        case 'ne':
          return !ruleValues.some(v => v.toUpperCase() === normalizedQuery);
        case 'in':
          return ruleValues.map(v => v.toUpperCase()).includes(normalizedQuery);
        case 'notIn':
          return !ruleValues.map(v => v.toUpperCase()).includes(normalizedQuery);
        default:
          return true;
      }
    } else if (code && queryValue) {
      switch (operator) {
        case 'eq':
          return code.toUpperCase() === queryValue.toUpperCase();
        case 'ne':
          return code.toUpperCase() !== queryValue.toUpperCase();
        default:
          return true;
      }
    }

    return true;
  }

  /**
   * 从条件中提取规则比对值
   * 对于 'in'/'notIn' 操作符，从 value 数组获取；对于 'eq'/'ne'，从 code 获取
   */
  private extractRuleValues(condition: import('../models/rule.js').Condition, code: string | undefined, value: unknown): string[] {
    const { operator } = condition;
    if ((operator === 'in' || operator === 'notIn') && Array.isArray(value)) {
      return value.map(v => String(v));
    }
    if (code) {
      return [code];
    }
    return [];
  }

  /**
   * 生成命中原因
   */
  private generateReason(rule: Rule, hit: boolean): string {
    if (!hit) {
      return rule.reasonCode ? `未命中规则 (${rule.reasonCode})` : '未命中规则';
    }

    switch (rule.action.type) {
      case 'allow':
        return '符合条件的报销规则';
      case 'deny':
        return rule.reasonCode ? `不符合报销条件 (${rule.reasonCode})` : '不符合报销条件';
      case 'partial':
        return `部分报销 (报销比例: ${rule.action.reimbursementRate}%)`;
      case 'reduce':
        return `需要自付 (自付比例: ${rule.action.copayRate}%)`;
      default:
        return '适用规则';
    }
  }

  /**
   * 生成决策路径
   */
  private generateDecisionPath(rule: Rule, query: { diagnosis?: string; surgery?: string; item?: string }): string[] {
    const path: string[] = [];

    path.push(`规则: ${rule.name} (ID: ${rule.id})`);
    path.push(`分类: ${rule.category}`);

    for (const condition of rule.conditions) {
      const desc = this.describeCondition(condition, query);
      path.push(desc);
    }

    path.push(`判定: ${rule.action.type === 'allow' ? '允许报销' : rule.action.type === 'deny' ? '拒绝报销' : '部分报销'}`);

    return path;
  }

  /**
   * 描述单个条件
   */
  private describeCondition(condition: import('../models/rule.js').Condition, _query: { diagnosis?: string; surgery?: string; item?: string }): string {
    const typeMap: Record<string, string> = {
      diagnosis: '诊断',
      surgery: '手术',
      item: '收费项目',
      age: '年龄',
      gender: '性别',
    };

    const typeName = typeMap[condition.type] || condition.type;
    const codeDesc = condition.code ? `编码: ${condition.code}` : '';
    const valueDesc = condition.value !== undefined ? `值: ${condition.value}` : '';

    return `条件[${typeName}] ${codeDesc} ${valueDesc}`.trim();
  }

  /**
   * 生成详细解释
   */
  private generateExplanation(rule: Rule, query: { diagnosis?: string; surgery?: string; item?: string }): string {
    const parts: string[] = [];

    parts.push(`【${rule.name}】`);
    parts.push(`分类: ${rule.category}`);

    if (rule.applicableScope) {
      parts.push(`适用范围: ${rule.applicableScope}`);
    }

    for (const condition of rule.conditions) {
      parts.push(this.conditionToChinese(condition, query));
    }

    parts.push(`判定结果: ${this.actionToChinese(rule.action)}`);

    if (rule.notes) {
      parts.push(`备注: ${rule.notes}`);
    }

    return parts.join('\n');
  }

  /**
   * 将条件转换为中文描述
   */
  private conditionToChinese(condition: import('../models/rule.js').Condition, _query: { diagnosis?: string; surgery?: string; item?: string }): string {
    const typeMap: Record<string, string> = {
      diagnosis: '诊断',
      surgery: '手术',
      item: '收费项目',
      age: '年龄',
      gender: '性别',
    };

    const typeName = typeMap[condition.type] || condition.type;
    let desc = `- ${typeName}条件: `;

    if (condition.code) {
      desc += `编码 ${condition.code}`;
    }

    if (condition.description) {
      desc += ` (${condition.description})`;
    }

    return desc;
  }

  /**
   * 将动作转换为中文描述
   */
  private actionToChinese(action: import('../models/rule.js').Action): string {
    switch (action.type) {
      case 'allow':
        return '允许报销';
      case 'deny':
        return '拒绝报销';
      case 'partial':
        return action.reimbursementRate !== undefined
          ? `部分报销，报销比例 ${action.reimbursementRate}%`
          : '部分报销';
      case 'reduce':
        return action.copayRate !== undefined
          ? `需要自付，自付比例 ${action.copayRate}%`
          : '需要自付';
      default:
        return '未知动作';
    }
  }

  /**
   * 获取索引统计
   */
  getStats(): { totalRules: number; diagnosisCount: number; surgeryCount: number; itemCount: number } {
    return this.ruleIndex.getStats();
  }

  /**
   * 获取已加载规则数量
   */
  getRuleCount(): number {
    return this.rules.size;
  }
}