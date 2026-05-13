/**
 * 加载命令 (load)
 * 加载本地医保规则文件到内存
 */

import { Command } from 'commander';
import chalk from 'chalk';
import * as path from 'path';
import * as fs from 'fs';
import { loadFromFile, loadFromDirectory, validateRuleSet } from '../../utils/dataLoader.js';
import { printError, printSuccess, printInfo, printWarning, printDetailedError } from '../helpers.js';
import { Rule } from '../../models/rule.js';
import { CliError, ErrorCode } from '../../utils/cliErrors.js';

export function createLoadCommand(): Command {
  const command = new Command('load');

  command
    .description('加载医保规则文件到内存')
    .option('-f, --file <path>', '规则文件路径（JSON 或 YAML）')
    .option('-d, --directory <path>', '规则目录路径')
    .option('-v, --validate', '加载后验证规则')
    .option('-s, --silent', '静默模式，不显示详细信息')
    .action(async (options) => {
      try {
        let rules: Rule[] = [];
        let loadedCount = 0;

        if (options.file) {
          // 单文件加载
          if (!options.silent) {
            printInfo(`加载文件: ${options.file}`);
          }
          rules = loadFromFile(options.file);
          loadedCount = rules.length;
        } else if (options.directory) {
          // 目录批量加载
          if (!options.silent) {
            printInfo(`加载目录: ${options.directory}`);
          }
          const result = loadFromDirectory(options.directory);
          rules = result.rules;
          loadedCount = result.stats.totalRules;
        } else {
          // 默认从 data 目录加载
          const dataDir = path.join(process.cwd(), 'data');
          if (fs.existsSync(dataDir)) {
            const result = loadFromDirectory(dataDir);
            rules = result.rules;
            loadedCount = result.stats.totalRules;
            if (!options.silent) {
              printInfo(`从默认目录加载: ${dataDir}`);
            }
          } else {
            printWarning('未指定文件或目录');
            console.log(chalk.gray('  请使用 --file 或 --directory 指定规则来源'));
            process.exit(0);
          }
        }

        if (loadedCount === 0) {
          printWarning('未加载到任何规则');
          process.exit(0);
        }

        // 验证规则
        if (options.validate) {
          const validation = validateRuleSet(rules);
          if (validation.length > 0) {
            printWarning(`规则验证发现 ${validation.length} 个问题:`);
            for (const item of validation) {
              console.log(chalk.yellow(`  - ${item.rule.id}: ${item.errors.join(', ')}`));
            }
          } else {
            printSuccess('规则验证通过');
          }
        }

        // 输出加载结果
        if (!options.silent) {
          printSuccess(`成功加载 ${loadedCount} 条规则`);

          // 分类统计
          const categories = new Map<string, number>();
          for (const rule of rules) {
            categories.set(rule.category, (categories.get(rule.category) || 0) + 1);
          }

          console.log(chalk.gray('\n规则分类统计:'));
          for (const [category, count] of categories) {
            console.log(`  ${category}: ${count} 条`);
          }
        }

        // 保存加载结果到全局状态（供其他命令使用）
        (global as { loadedRules?: Rule[] }).loadedRules = rules;

      } catch (error) {
        // 处理 CliError 类型，提供友好的错误提示和建议
        if (error instanceof CliError) {
          if (error.code === ErrorCode.FILE_NOT_FOUND) {
            printDetailedError('Load', error.message, error);
          } else if (error.code === ErrorCode.DATA_EMPTY) {
            printError(error.message, error);
          } else if (error.code === ErrorCode.DATA_VALIDATION_ERROR) {
            printDetailedError('Load', error.message, error);
          } else {
            printError(error.message, error);
          }
          if (error.suggestion) {
            console.log(chalk.blue('💡 ' + error.suggestion));
          }
        } else {
          printError('加载失败', error as Error);
        }
        process.exit(1);
      }
    });

  return command;
}