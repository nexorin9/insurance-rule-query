/**
 * YAML 导出工具
 * 将规则导出为可读的 YAML 格式，便于版本管理和对比
 */

import * as fs from 'fs';
import * as path from 'path';
import { Rule, RuleSet, Condition } from '../models/rule';

/**
 * YAML 导出选项
 */
export interface YamlExporterOptions {
  /** 缩进空格数 */
  indent?: number;
  /** 是否包含元数据 */
  includeMetadata?: boolean;
  /** 是否使用中文键名 */
  chineseKeys?: boolean;
}

/**
 * YAML 导出器
 */
export class YamlExporter {
  private options: Required<YamlExporterOptions>;

  constructor(options: YamlExporterOptions = {}) {
    this.options = {
      indent: options.indent ?? 2,
      includeMetadata: options.includeMetadata ?? true,
      chineseKeys: options.chineseKeys ?? true
    };
  }

  /**
   * 将规则导出为 YAML 字符串
   */
  exportRule(rule: Rule): string {
    const lines: string[] = [];

    lines.push(`- 规则ID: ${rule.id}`);
    lines.push(`  规则名称: ${rule.name}`);

    if (rule.version) {
      lines.push(`  版本: ${rule.version}`);
    }

    lines.push(`  分类: ${rule.category}`);

    if (rule.applicableScope) {
      lines.push(`  适用范围: ${rule.applicableScope}`);
    }

    if (rule.effectiveDate) {
      lines.push(`  生效日期: ${rule.effectiveDate}`);
    }

    if (rule.expiryDate) {
      lines.push(`  失效日期: ${rule.expiryDate}`);
    }

    if (rule.conditions && rule.conditions.length > 0) {
      lines.push(`  条件:`);
      for (const condition of rule.conditions) {
        lines.push(this.formatCondition(condition));
      }
    }

    lines.push(`  动作:`);
    lines.push(this.formatAction(rule.action));

    if (rule.reasonCode) {
      lines.push(`  原因码: ${rule.reasonCode}`);
    }

    if (rule.priority !== undefined) {
      lines.push(`  优先级: ${rule.priority}`);
    }

    if (rule.notes) {
      lines.push(`  备注: ${rule.notes}`);
    }

    return lines.join('\n');
  }

  /**
   * 格式化条件为 YAML 字符串
   */
  private formatCondition(condition: Condition): string {
    const indent = '    ';
    const parts: string[] = [];

    if (this.options.chineseKeys) {
      parts.push(`类型: ${condition.type}`);
      if (condition.code) {
        parts.push(`编码: ${condition.code}`);
      }
      if (condition.description) {
        parts.push(`描述: ${condition.description}`);
      }
      parts.push(`操作符: ${condition.operator}`);
      parts.push(`值: ${this.formatValue(condition.value)}`);
    } else {
      parts.push(`type: ${condition.type}`);
      if (condition.code) {
        parts.push(`code: ${condition.code}`);
      }
      if (condition.description) {
        parts.push(`description: ${condition.description}`);
      }
      parts.push(`operator: ${condition.operator}`);
      parts.push(`value: ${this.formatValue(condition.value)}`);
    }

    if (condition.logic) {
      parts.push(`逻辑: ${condition.logic}`);
    }

    return indent + parts.join(`\n${indent}`);
  }

  /**
   * 格式化动作为 YAML 字符串
   */
  private formatAction(action: Rule['action']): string {
    const indent = '    ';
    const lines: string[] = [];

    if (this.options.chineseKeys) {
      lines.push(`类型: ${action.type}`);
      if (action.reimbursementRate !== undefined) {
        lines.push(`报销比例: ${action.reimbursementRate}%`);
      }
      if (action.copayRate !== undefined) {
        lines.push(`自付比例: ${action.copayRate}%`);
      }
      if (action.fixedCopay !== undefined) {
        lines.push(`固定自付: ${action.fixedCopay}`);
      }
      if (action.maxPayment !== undefined) {
        lines.push(`单次最大支付: ${action.maxPayment}`);
      }
      if (action.description) {
        lines.push(`说明: ${action.description}`);
      }
    } else {
      lines.push(`type: ${action.type}`);
      if (action.reimbursementRate !== undefined) {
        lines.push(`reimbursementRate: ${action.reimbursementRate}`);
      }
      if (action.copayRate !== undefined) {
        lines.push(`copayRate: ${action.copayRate}`);
      }
      if (action.fixedCopay !== undefined) {
        lines.push(`fixedCopay: ${action.fixedCopay}`);
      }
      if (action.maxPayment !== undefined) {
        lines.push(`maxPayment: ${action.maxPayment}`);
      }
      if (action.description) {
        lines.push(`description: ${action.description}`);
      }
    }

    return indent + lines.join(`\n${indent}`);
  }

  /**
   * 格式化值为字符串
   */
  private formatValue(value: string | number | string[] | number[]): string {
    if (Array.isArray(value)) {
      return `[${value.join(', ')}]`;
    }
    return String(value);
  }

  /**
   * 导出规则数组为 YAML 字符串
   */
  exportRules(rules: Rule[]): string {
    return rules.map(rule => this.exportRule(rule)).join('\n\n');
  }

  /**
   * 导出规则集合为 YAML 字符串
   */
  exportRuleSet(ruleSet: RuleSet): string {
    const lines: string[] = [];

    if (this.options.includeMetadata) {
      lines.push('# 医保规则集合 YAML 导出');
      lines.push(`# 生成时间: ${new Date().toISOString()}`);
      lines.push('');
    }

    lines.push(`规则集合ID: ${ruleSet.id}`);
    lines.push(`名称: ${ruleSet.name}`);
    lines.push(`版本: ${ruleSet.version}`);

    if (ruleSet.description) {
      lines.push(`描述: ${ruleSet.description}`);
    }

    if (this.options.includeMetadata && ruleSet.metadata) {
      lines.push('元数据:');
      const metaIndent = '  ';
      if (ruleSet.metadata.region) {
        lines.push(`${metaIndent}适用地区: ${ruleSet.metadata.region}`);
      }
      if (ruleSet.metadata.insuranceType) {
        lines.push(`${metaIndent}医保类型: ${ruleSet.metadata.insuranceType}`);
      }
      if (ruleSet.metadata.year) {
        lines.push(`${metaIndent}政策年度: ${ruleSet.metadata.year}`);
      }
      if (ruleSet.metadata.publisher) {
        lines.push(`${metaIndent}发布机构: ${ruleSet.metadata.publisher}`);
      }
    }

    lines.push('');
    lines.push('规则:');
    lines.push(this.exportRules(ruleSet.rules));

    return lines.join('\n');
  }

  /**
   * 将 YAML 字符串写入文件
   */
  writeToFile(yamlContent: string, filePath: string): void {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, yamlContent, 'utf-8');
  }

  /**
   * 导出规则到文件
   */
  exportToFile(rules: Rule[], filePath: string): void {
    const yamlContent = this.exportRules(rules);
    this.writeToFile(yamlContent, filePath);
  }

  /**
   * 导出规则集合到文件
   */
  exportRuleSetToFile(ruleSet: RuleSet, filePath: string): void {
    const yamlContent = this.exportRuleSet(ruleSet);
    this.writeToFile(yamlContent, filePath);
  }
}

/**
 * 便捷函数：导出规则到 YAML 文件
 */
export function exportRulesToYaml(
  rules: Rule[],
  filePath: string,
  options?: YamlExporterOptions
): void {
  const exporter = new YamlExporter(options);
  exporter.exportToFile(rules, filePath);
}

/**
 * 便捷函数：导出规则集合到 YAML 文件
 */
export function exportRuleSetToYaml(
  ruleSet: RuleSet,
  filePath: string,
  options?: YamlExporterOptions
): void {
  const exporter = new YamlExporter(options);
  exporter.exportRuleSetToFile(ruleSet, filePath);
}

/**
 * 便捷函数：将规则转为 YAML 字符串
 */
export function rulesToYamlString(rules: Rule[], options?: YamlExporterOptions): string {
  const exporter = new YamlExporter(options);
  return exporter.exportRules(rules);
}