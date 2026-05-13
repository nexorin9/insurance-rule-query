/**
 * 规则路径遍历与可解释输出引擎
 * 给定查询条件，跟踪规则命中路径，将每一步判断条件翻译成普通员工能看懂的中文说明
 */

import {
  Rule,
  Condition,
  Action,
  QueryResult,
  ExplanationReport,
} from '../models/rule.js';

/**
 * 原因码到中文描述的映射
 */
export const REASON_CODE_DESCRIPTIONS: Record<string, string> = {
  RC001: '主诊断限制不符合',
  RC002: '超支付天数',
  RC003: '超限使用范围',
  RC004: '不符合适应症',
  RC005: '需先行自付',
  RC006: '限定就诊机构',
  RC007: '限定操作人员资质',
  RC008: '药品目录限制',
  RC009: '诊疗项目限制',
  RC010: '耗材目录限制',
  RC011: '年龄限制',
  RC012: '性别限制',
  RC013: '病情条件限制',
  RC014: '手术等级限制',
  RC015: '合并症限制',
  RC016: '近期重复就医限制',
  RC017: '年度累计支付限额',
  RC018: '月累计次数限制',
  RC019: '需提前备案',
  RC020: '限定支付疗程',
  // 通用
  RC099: '其他不符合报销条件',
};

/**
 * 决策路径节点
 */
export interface DecisionPathNode {
  /** 节点类型 */
  nodeType: 'condition' | 'action' | 'result' | 'reason';
  /** 节点描述（中文） */
  description: string;
  /** 是否满足条件 */
  satisfied?: boolean;
  /** 条件详情 */
  condition?: Condition;
  /** 动作详情 */
  action?: Action;
  /** 子节点 */
  children?: DecisionPathNode[];
}

/**
 * 可解释引擎类
 * 负责将规则决策过程翻译成通俗易懂的中文说明
 */
export class ExplainEngine {
  constructor() {
    // ExplainEngine works standalone, no QueryEngine dependency needed
  }

  /**
   * 跟踪决策路径
   * 对单条规则，模拟其判断过程，输出决策树
   */
  traceDecisionPath(
    rule: Rule,
    params: { diagnosis?: string; surgery?: string; item?: string }
  ): DecisionPathNode {
    const root: DecisionPathNode = {
      nodeType: 'result',
      description: `开始评估规则: ${rule.name}`,
      children: [],
    };

    // 添加规则基本信息节点
    const ruleInfoNode: DecisionPathNode = {
      nodeType: 'condition',
      description: this.getRuleBasicInfo(rule),
      satisfied: true,
    };
    root.children!.push(ruleInfoNode);

    // 逐个处理条件
    for (let i = 0; i < rule.conditions.length; i++) {
      const condition = rule.conditions[i];
      const conditionNode = this.translateCondition(condition, params);
      root.children!.push(conditionNode);

      // 如果条件不满足，可以提前终止（但规则引擎会继续评估所有条件）
      if (conditionNode.satisfied === false && condition.logic !== 'OR') {
        // AND 关系，前面条件不满足后面也不用看了
        const stopNode: DecisionPathNode = {
          nodeType: 'reason',
          description: '由于上述条件不满足，后续条件不再评估',
        };
        root.children!.push(stopNode);
        break;
      }
    }

    // 添加最终判定节点
    const resultNode = this.translateAction(rule.action, rule.reasonCode);
    root.children!.push(resultNode);

    return root;
  }

  /**
   * 将动作翻译为决策节点
   */
  private translateAction(action: Action, _reasonCode?: string): DecisionPathNode {
    const desc = this.actionToChineseDescription(action);
    return {
      nodeType: 'action',
      description: `最终判定: ${desc}`,
      action,
    };
  }

  /**
   * 将规则条件翻译为中文
   */
  translateCondition(
    condition: Condition,
    params: { diagnosis?: string; surgery?: string; item?: string }
  ): DecisionPathNode {
    const typeMap: Record<string, string> = {
      diagnosis: '诊断',
      surgery: '手术',
      item: '收费项目',
      age: '年龄',
      gender: '性别',
      disease: '病种',
      department: '科室',
      hospital: '医院',
      doctor: '医生',
    };

    const operatorMap: Record<string, string> = {
      eq: '等于',
      ne: '不等于',
      gt: '大于',
      lt: '小于',
      gte: '大于等于',
      lte: '小于等于',
      in: '属于',
      notIn: '不属于',
    };

    const typeName = typeMap[condition.type] || condition.type;
    let queryValue: string | undefined;
    if (condition.type === 'diagnosis') queryValue = params.diagnosis;
    else if (condition.type === 'surgery') queryValue = params.surgery;
    else if (condition.type === 'item') queryValue = params.item;

    // 判断条件是否满足
    let satisfied: boolean | undefined;
    let desc = `条件: ${typeName}`;

    if (condition.code) {
      desc += ` 编码为 ${condition.code}`;
    }

    if (condition.description) {
      desc += ` (${condition.description})`;
    }

    if (queryValue && condition.code) {
      const normalizedQuery = queryValue.toUpperCase().trim();
      const normalizedCode = condition.code.toUpperCase().trim();
      satisfied = this.evaluateConditionSatisfaction(condition, normalizedQuery, normalizedCode);
      desc += `\n   查询值: "${queryValue}" vs 规则要求: "${condition.code}"`;
      desc += `\n   比较方式: ${operatorMap[condition.operator] || condition.operator}`;
      desc += `\n   判定结果: ${satisfied ? '✅ 满足' : '❌ 不满足'}`;
    } else {
      desc += `\n   规则要求: ${operatorMap[condition.operator] || condition.operator} ${this.formatConditionValue(condition.value)}`;
    }

    if (condition.logic) {
      desc += `\n   逻辑关系: 与下一条件为 ${condition.logic === 'AND' ? '「且」' : '「或」'} 关系`;
    }

    return {
      nodeType: 'condition',
      description: desc,
      satisfied,
      condition,
    };
  }

  /**
   * 评估条件是否满足
   */
  private evaluateConditionSatisfaction(
    condition: Condition,
    queryValue: string,
    ruleCode: string
  ): boolean {
    const { operator } = condition;

    switch (operator) {
      case 'eq':
        return queryValue === ruleCode;
      case 'ne':
        return queryValue !== ruleCode;
      case 'in':
        if (Array.isArray(condition.value)) {
          const upperValues = condition.value.map(v => v.toString().toUpperCase());
          return upperValues.includes(queryValue);
        }
        return false;
      case 'notIn':
        if (Array.isArray(condition.value)) {
          const upperValues = condition.value.map(v => v.toString().toUpperCase());
          return !upperValues.includes(queryValue);
        }
        return true;
      default:
        return true;
    }
  }

  /**
   * 生成结构化说明报告
   */
  buildExplanationReport(
    queryParams: { diagnosis?: string; surgery?: string; item?: string },
    results: QueryResult[]
  ): ExplanationReport {
    const timestamp = new Date().toISOString();

    // 计算汇总信息
    let hitRules = 0;
    let denyRules = 0;
    let partialRules = 0;
    let totalReimbursement = 0;

    for (const result of results) {
      const actionType = result.matchedRule.action.type;
      if (actionType === 'allow') hitRules++;
      else if (actionType === 'deny') denyRules++;
      else if (actionType === 'partial' || actionType === 'reduce') partialRules++;

      if (result.hit && result.matchedRule.action.reimbursementRate !== undefined) {
        totalReimbursement += result.matchedRule.action.reimbursementRate;
      }
    }

    // 生成完整决策路径描述
    const fullDecisionPath = this.generateFullDecisionPathText(queryParams, results);

    return {
      query: {
        diagnosis: queryParams.diagnosis,
        surgery: queryParams.surgery,
        item: queryParams.item,
      },
      timestamp,
      results,
      summary: {
        totalRules: results.length,
        hitRules,
        denyRules,
        partialRules,
        totalReimbursement: totalReimbursement > 0 ? totalReimbursement : undefined,
      },
      fullDecisionPath,
    };
  }

  /**
   * 生成完整决策路径的文本描述
   */
  generateFullDecisionPathText(
    queryParams: { diagnosis?: string; surgery?: string; item?: string },
    results: QueryResult[]
  ): string {
    const lines: string[] = [];

    lines.push('═'.repeat(50));
    lines.push('          医保规则可解释决策报告');
    lines.push('═'.repeat(50));
    lines.push('');

    // 查询条件
    lines.push('【查询条件】');
    if (queryParams.diagnosis) lines.push(`  诊断编码: ${queryParams.diagnosis}`);
    if (queryParams.surgery) lines.push(`  手术编码: ${queryParams.surgery}`);
    if (queryParams.item) lines.push(`  收费项目: ${queryParams.item}`);
    lines.push('');

    // 汇总信息
    lines.push('【结果汇总】');
    lines.push(`  共匹配 ${results.length} 条规则`);
    lines.push(`  ✅ 可报销: ${results.filter(r => r.hit && r.matchedRule.action.type === 'allow').length} 条`);
    lines.push(`  ❌ 拒绝报销: ${results.filter(r => r.matchedRule.action.type === 'deny').length} 条`);
    lines.push(`  ⚠️ 部分报销: ${results.filter(r => r.matchedRule.action.type === 'partial' || r.matchedRule.action.type === 'reduce').length} 条`);
    lines.push('');

    // 每条规则的详细说明
    for (let i = 0; i < results.length; i++) {
      const result = results[i];
      lines.push('─'.repeat(50));
      lines.push(`规则 ${i + 1}: ${result.matchedRule.name}`);
      lines.push('─'.repeat(50));

      // 基本信息
      lines.push(`  规则分类: ${result.matchedRule.category}`);
      if (result.matchedRule.applicableScope) {
        lines.push(`  适用范围: ${result.matchedRule.applicableScope}`);
      }

      // 原因码
      if (result.matchedRule.reasonCode) {
        const reasonDesc = this.getReasonCodeDescription(result.matchedRule.reasonCode);
        lines.push(`  原因码: ${result.matchedRule.reasonCode} - ${reasonDesc}`);
      }

      // 判定结果
      lines.push(`  判定结果: ${this.actionToChineseDescription(result.matchedRule.action)}`);
      if (result.hit) {
        lines.push(`  匹配得分: ${result.score}分`);
      }

      // 决策路径
      lines.push('');
      lines.push('  【决策路径】');
      const pathNode = this.traceDecisionPath(result.matchedRule, queryParams);
      const pathLines = this.flattenDecisionPath(pathNode, 3);
      lines.push(...pathLines);

      // 详细解释
      if (result.explanation) {
        lines.push('');
        lines.push('  【详细解释】');
        for (const line of result.explanation.split('\n')) {
          lines.push(`    ${line}`);
        }
      }

      lines.push('');
    }

    lines.push('═'.repeat(50));
    lines.push(`生成时间: ${new Date().toLocaleString('zh-CN')}`);
    lines.push('═'.repeat(50));

    return lines.join('\n');
  }

  /**
   * 将决策路径树展平为缩进文本
   */
  private flattenDecisionPath(node: DecisionPathNode, indent: number = 0): string[] {
    const lines: string[] = [];
    const prefix = '  '.repeat(indent);

    if (node.nodeType === 'condition' && node.satisfied !== undefined) {
      lines.push(`${prefix}${node.description.replace(/\n/g, '\n' + prefix)}`);
    } else if (node.nodeType === 'action') {
      lines.push(`${prefix}${node.description}`);
    } else if (node.nodeType === 'reason') {
      lines.push(`${prefix}💡 ${node.description}`);
    } else {
      lines.push(`${prefix}${node.description}`);
    }

    if (node.children) {
      for (const child of node.children) {
        lines.push(...this.flattenDecisionPath(child, indent + 1));
      }
    }

    return lines;
  }

  /**
   * 获取原因码的中文描述
   */
  generateReasonCode(reasonCode: string | undefined): string {
    if (!reasonCode) return '未知原因';
    return this.getReasonCodeDescription(reasonCode);
  }

  /**
   * 获取原因码描述（内部方法）
   */
  private getReasonCodeDescription(reasonCode: string): string {
    return REASON_CODE_DESCRIPTIONS[reasonCode] || `未知原因码 (${reasonCode})`;
  }

  /**
   * 将动作转换为中文描述
   */
  private actionToChineseDescription(action: Action): string {
    switch (action.type) {
      case 'allow':
        return `✅ 允许报销${action.reimbursementRate !== undefined ? `（报销比例: ${action.reimbursementRate}%）` : ''}`;
      case 'deny':
        return `❌ 拒绝报销`;
      case 'partial':
        return `⚠️ 部分报销${action.reimbursementRate !== undefined ? `（报销比例: ${action.reimbursementRate}%，自付比例: ${action.copayRate || 0}%）` : ''}`;
      case 'reduce':
        return `⚠️ 需要自付${action.copayRate !== undefined ? `（自付比例: ${action.copayRate}%）` : ''}${action.fixedCopay !== undefined ? `（固定自付: ¥${action.fixedCopay}）` : ''}`;
      default:
        return '未知动作';
    }
  }

  /**
   * 获取规则基本信息
   */
  private getRuleBasicInfo(rule: Rule): string {
    const parts: string[] = [];
    parts.push(`规则ID: ${rule.id}`);
    parts.push(`规则名称: ${rule.name}`);
    parts.push(`分类: ${rule.category}`);

    if (rule.effectiveDate && rule.expiryDate) {
      parts.push(`有效期: ${rule.effectiveDate} 至 ${rule.expiryDate}`);
    }

    if (rule.notes) {
      parts.push(`备注: ${rule.notes}`);
    }

    return parts.join('\n   ');
  }

  /**
   * 格式化条件值
   */
  private formatConditionValue(value: string | number | string[] | number[] | undefined): string {
    if (value === undefined) return '未指定';
    if (Array.isArray(value)) return value.join(', ');
    return String(value);
  }

  /**
   * 简化报告（用于 CLI 简短输出）
   */
  generateSimpleExplanation(results: QueryResult[]): string {
    if (results.length === 0) {
      return '未找到匹配的医保规则。';
    }

    const lines: string[] = [];

    const hitResults = results.filter(r => r.hit);
    const denyResults = results.filter(r => !r.hit && r.matchedRule.action.type === 'deny');
    const partialResults = results.filter(r => r.matchedRule.action.type === 'partial' || r.matchedRule.action.type === 'reduce');

    if (hitResults.length > 0) {
      lines.push('✅ 以下规则允许报销:');
      for (const r of hitResults) {
        const rate = r.matchedRule.action.reimbursementRate;
        lines.push(`   • ${r.matchedRule.name}${rate !== undefined ? ` (报销${rate}%)` : ''}`);
      }
      lines.push('');
    }

    if (partialResults.length > 0) {
      lines.push('⚠️ 以下规则部分报销:');
      for (const r of partialResults) {
        const rate = r.matchedRule.action.reimbursementRate;
        const copay = r.matchedRule.action.copayRate;
        lines.push(`   • ${r.matchedRule.name}${rate !== undefined ? ` (报销${rate}%, 自付${copay || 0}%)` : ''}`);
      }
      lines.push('');
    }

    if (denyResults.length > 0) {
      lines.push('❌ 以下规则不符合报销条件:');
      for (const r of denyResults) {
        const reason = r.matchedRule.reasonCode
          ? this.getReasonCodeDescription(r.matchedRule.reasonCode)
          : '不符合条件';
        lines.push(`   • ${r.matchedRule.name} - ${reason}`);
      }
      lines.push('');
    }

    return lines.join('\n');
  }
}