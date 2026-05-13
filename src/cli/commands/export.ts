/**
 * 导出命令 (export)
 * 将加载的规则导出为 YAML 或 JSON 格式
 */

import { Command } from 'commander';
import chalk from 'chalk';
import * as fs from 'fs';
import * as path from 'path';
import { Rule } from '../../models/rule.js';
import { loadFromFile, loadFromDirectory } from '../../utils/dataLoader.js';
import { printError, printSuccess, printInfo, printWarning, printDetailedError } from '../helpers.js';
import { CliError, ErrorCode } from '../../utils/cliErrors.js';

export function createExportCommand(): Command {
  const command = new Command('export');

  command
    .description('导出医保规则为 YAML 或 JSON 格式')
    .option('-f, --file <path>', '规则文件路径')
    .option('-d, --directory <path>', '规则目录路径')
    .option('-o, --output <path>', '输出文件路径')
    .option('-t, --type <type>', '导出格式 (yaml/json)', 'yaml')
    .option('-a, --all', '导出所有规则（即使未匹配）')
    .action(async (options) => {
      try {
        // 确定数据源
        let rules: Rule[] = [];

        if (options.file) {
          rules = loadFromFile(options.file);
        } else if (options.directory) {
          const result = loadFromDirectory(options.directory);
          rules = result.rules;
        } else {
          // 默认从 data 目录加载
          const dataDir = path.join(process.cwd(), 'data');
          if (fs.existsSync(dataDir)) {
            const result = loadFromDirectory(dataDir);
            rules = result.rules;
          } else {
            printWarning('未指定数据源，且未找到 data 目录');
            console.log('使用空规则集继续...');
          }
        }

        if (rules.length === 0) {
          printWarning('没有规则可导出');
          process.exit(0);
        }

        // 生成导出内容
        let content: string;
        let outputPath: string;

        if (options.type === 'json') {
          content = JSON.stringify(rules, null, 2);
          outputPath = options.output || './rules-export.json';
        } else {
          // YAML 格式
          content = generateYamlExport(rules);
          outputPath = options.output || './rules-export.yaml';
        }

        // 确保输出目录存在
        const outputDir = path.dirname(outputPath);
        if (!fs.existsSync(outputDir)) {
          fs.mkdirSync(outputDir, { recursive: true });
        }

        // 写入文件
        fs.writeFileSync(outputPath, content, 'utf-8');

        printSuccess(`已导出 ${rules.length} 条规则到: ${outputPath}`);
        printInfo(`格式: ${options.type.toUpperCase()}`);

      } catch (error) {
        // 处理 CliError 类型，提供友好的错误提示和建议
        if (error instanceof CliError) {
          if (error.code === ErrorCode.FILE_NOT_FOUND) {
            printDetailedError('Export', error.message, error);
          } else if (error.code === ErrorCode.DATA_EMPTY) {
            printError(error.message, error);
          } else {
            printError(error.message, error);
          }
          if (error.suggestion) {
            console.log(chalk.blue('💡 ' + error.suggestion));
          }
        } else {
          printError('导出失败', error as Error);
        }
        process.exit(1);
      }
    });

  return command;
}

/**
 * 生成 YAML 导出内容
 */
function generateYamlExport(rules: Rule[]): string {
  const lines: string[] = [
    '# 医保规则导出文件',
    `# 生成时间: ${new Date().toISOString()}`,
    `# 规则数量: ${rules.length}`,
    '',
    'rules:',
  ];

  for (const rule of rules) {
    lines.push(`  - id: "${rule.id}"`);
    lines.push(`    name: "${rule.name}"`);
    lines.push(`    category: "${rule.category}"`);

    if (rule.version) {
      lines.push(`    version: "${rule.version}"`);
    }

    if (rule.effectiveDate) {
      lines.push(`    effectiveDate: "${rule.effectiveDate}"`);
    }

    if (rule.expiryDate) {
      lines.push(`    expiryDate: "${rule.expiryDate}"`);
    }

    // 条件
    if (rule.conditions.length > 0) {
      lines.push('    conditions:');
      for (const condition of rule.conditions) {
        lines.push(`      - type: "${condition.type}"`);
        if (condition.code) {
          lines.push(`        code: "${condition.code}"`);
        }
        if (condition.description) {
          lines.push(`        description: "${condition.description}"`);
        }
        lines.push(`        operator: "${condition.operator}"`);
        if (condition.value !== undefined) {
          if (Array.isArray(condition.value)) {
            lines.push(`        value:`);
            for (const v of condition.value) {
              lines.push(`          - "${v}"`);
            }
          } else {
            lines.push(`        value: "${condition.value}"`);
          }
        }
        if (condition.logic) {
          lines.push(`        logic: "${condition.logic}"`);
        }
      }
    }

    // 动作
    lines.push('    action:');
    lines.push(`      type: "${rule.action.type}"`);
    if (rule.action.reimbursementRate !== undefined) {
      lines.push(`      reimbursementRate: ${rule.action.reimbursementRate}`);
    }
    if (rule.action.copayRate !== undefined) {
      lines.push(`      copayRate: ${rule.action.copayRate}`);
    }
    if (rule.action.fixedCopay !== undefined) {
      lines.push(`      fixedCopay: ${rule.action.fixedCopay}`);
    }

    if (rule.reasonCode) {
      lines.push(`    reasonCode: "${rule.reasonCode}"`);
    }

    if (rule.priority !== undefined) {
      lines.push(`    priority: ${rule.priority}`);
    }

    if (rule.notes) {
      lines.push(`    notes: "${rule.notes}"`);
    }

    lines.push('');
  }

  return lines.join('\n');
}