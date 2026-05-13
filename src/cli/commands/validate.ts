/**
 * 校验命令 (validate)
 * 对规则文件进行校验，检查格式错误和冲突规则
 */

import { Command } from 'commander';
import chalk from 'chalk';
import * as path from 'path';
import * as fs from 'fs';
import { loadFromFile, loadFromDirectory, validateRuleSet } from '../../utils/dataLoader.js';
import { printError, printSuccess, printInfo, printWarning, printDetailedError } from '../helpers.js';
import { Rule } from '../../models/rule.js';
import { CliError, ErrorCode } from '../../utils/cliErrors.js';

export function createValidateCommand(): Command {
  const command = new Command('validate');

  command
    .description('校验医保规则文件（检查格式错误和冲突规则）')
    .option('-f, --file <path>', '规则文件路径')
    .option('-d, --directory <path>', '规则目录路径')
    .option('-o, --output <path>', '校验报告输出文件')
    .option('--strict', '严格模式（将警告视为错误）')
    .action(async (options) => {
      try {
        let rules: Rule[] = [];

        if (options.file) {
          rules = loadFromFile(options.file);
          printInfo(`校验文件: ${options.file}`);
        } else if (options.directory) {
          const result = loadFromDirectory(options.directory);
          rules = result.rules;
          printInfo(`校验目录: ${options.directory}`);
        } else {
          // 默认从 data 目录加载
          const dataDir = path.join(process.cwd(), 'data');
          if (fs.existsSync(dataDir)) {
            const result = loadFromDirectory(dataDir);
            rules = result.rules;
            printInfo(`校验默认目录: ${dataDir}`);
          } else {
            printError('请指定文件或目录');
            process.exit(1);
          }
        }

        if (rules.length === 0) {
          printWarning('没有规则可校验');
          process.exit(0);
        }

        // 执行校验
        const validationErrors = validateRuleSet(rules);

        // 检测冲突规则
        const conflicts = detectConflicts(rules);

        // 生成报告
        let hasErrors = false;

        console.log(chalk.bold('\n📋 校验报告\n'));

        // 格式错误
        if (validationErrors.length > 0) {
          hasErrors = true;
          console.log(chalk.red(`❌ 发现 ${validationErrors.length} 个格式错误:`));
          for (const item of validationErrors) {
            console.log(chalk.red(`   - ${item.rule.id}: ${item.errors.join(', ')}`));
          }
          console.log();
        }

        // 冲突规则
        if (conflicts.length > 0) {
          hasErrors = true;
          console.log(chalk.red(`⚠️  发现 ${conflicts.length} 个冲突规则:`));
          for (const conflict of conflicts) {
            console.log(chalk.yellow(`   规则 ${conflict.rule1.id} 与 规则 ${conflict.rule2.id}:`));
            console.log(chalk.gray(`   ${conflict.description}`));
          }
          console.log();
        }

        // 统计信息
        console.log(chalk.gray('📊 统计信息:'));
        console.log(`   总规则数: ${rules.length}`);
        console.log(`   格式错误: ${validationErrors.length}`);
        console.log(`   冲突规则: ${conflicts.length}`);

        // 总结
        console.log();
        if (hasErrors || (options.strict && validationErrors.length > 0)) {
          console.log(chalk.red('❌ 校验失败'));
          if (options.output) {
            writeReport(options.output, rules, validationErrors, conflicts);
            printSuccess(`报告已保存到: ${options.output}`);
          }
          process.exit(1);
        } else if (conflicts.length === 0) {
          printSuccess('✅ 校验通过（无错误、无冲突）');
        } else {
          console.log(chalk.yellow('⚠️  校验完成（但有冲突）'));
        }

        // 保存报告
        if (options.output) {
          writeReport(options.output, rules, validationErrors, conflicts);
          printSuccess(`报告已保存到: ${options.output}`);
        }

      } catch (error) {
        // 处理 CliError 类型，提供友好的错误提示和建议
        if (error instanceof CliError) {
          if (error.code === ErrorCode.FILE_NOT_FOUND) {
            printDetailedError('Validate', error.message, error);
          } else if (error.code === ErrorCode.DATA_EMPTY) {
            printError(error.message, error);
          } else if (error.code === ErrorCode.DATA_VALIDATION_ERROR) {
            printDetailedError('Validate', error.message, error);
          } else {
            printError(error.message, error);
          }
          if (error.suggestion) {
            console.log(chalk.blue('💡 ' + error.suggestion));
          }
        } else {
          printError('校验失败', error as Error);
        }
        process.exit(1);
      }
    });

  return command;
}

/**
 * 检测冲突规则
 */
function detectConflicts(rules: Rule[]): { rule1: Rule; rule2: Rule; description: string }[] {
  const conflicts: { rule1: Rule; rule2: Rule; description: string }[] = [];

  for (let i = 0; i < rules.length; i++) {
    for (let j = i + 1; j < rules.length; j++) {
      const rule1 = rules[i];
      const rule2 = rules[j];

      // 检测同一编码的不同动作
      if (hasConflict(rule1, rule2)) {
        conflicts.push({
          rule1,
          rule2,
          description: `两个规则对同一条件组合给出不同判定（${rule1.action.type} vs ${rule2.action.type}）`,
        });
      }
    }
  }

  return conflicts;
}

/**
 * 判断两个规则是否有冲突
 */
function hasConflict(rule1: Rule, rule2: Rule): boolean {
  // 条件不完全相同，不算冲突
  if (rule1.conditions.length !== rule2.conditions.length) {
    return false;
  }

  // 检查条件是否相同
  const conditions1 = rule1.conditions.map(c => `${c.type}:${c.code}:${c.operator}`).sort().join('|');
  const conditions2 = rule2.conditions.map(c => `${c.type}:${c.code}:${c.operator}`).sort().join('|');

  if (conditions1 !== conditions2) {
    return false;
  }

  // 条件相同但动作不同 = 冲突
  return rule1.action.type !== rule2.action.type;
}

/**
 * 写入报告
 */
function writeReport(
  outputPath: string,
  rules: Rule[],
  validationErrors: { rule: Rule; errors: string[] }[],
  conflicts: { rule1: Rule; rule2: Rule; description: string }[]
): void {
  const content = [
    `# 医保规则校验报告`,
    `# 生成时间: ${new Date().toISOString()}`,
    ``,
    `## 统计信息`,
    `- 总规则数: ${rules.length}`,
    `- 格式错误: ${validationErrors.length}`,
    `- 冲突规则: ${conflicts.length}`,
    ``,
    `## 格式错误`,
    ...validationErrors.map(item => `- ${item.rule.id}: ${item.errors.join(', ')}`),
    ``,
    `## 冲突规则`,
    ...conflicts.map(c => `- ${c.rule1.id} vs ${c.rule2.id}: ${c.description}`),
  ].join('\n');

  fs.writeFileSync(outputPath, content, 'utf-8');
}