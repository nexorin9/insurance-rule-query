/**
 * 批量导入命令 (batch-import)
 * 支持从多个目录或文件批量导入规则，支持增量更新
 */

import { Command } from 'commander';
import chalk from 'chalk';
import * as fs from 'fs';
import * as path from 'path';
import { DataLoader } from '../../utils/dataLoader.js';
import { Rule } from '../../models/rule.js';
import { printError, printSuccess, printInfo, printWarning, printDetailedError, printSeparator } from '../helpers.js';
import { CliError, ErrorCode } from '../../utils/cliErrors.js';

interface BatchImportOptions {
  paths: string[];
  skipExisting: boolean;
  overwrite: boolean;
  recursive: boolean;
  silent: boolean;
  validate: boolean;
}

/**
 * 批量导入结果
 */
interface BatchImportResult {
  totalFiles: number;
  successFiles: number;
  failedFiles: number;
  totalRules: number;
  newRules: number;
  skippedRules: number;
  updatedRules: number;
  errors: Array<{ path: string; error: string }>;
  duration: number;
}

/**
 * 创建批量导入命令
 */
export function createBatchImportCommand(): Command {
  const command = new Command('batch-import');

  command
    .description('批量导入医保规则（支持多个目录或文件）')
    .option('-p, --paths <paths...>', '指定导入路径（文件或目录，可多个）')
    .option('-s, --skip-existing', '跳过已存在的规则（默认行为）')
    .option('-o, --overwrite', '覆盖已存在的规则')
    .option('-r, --recursive', '递归扫描子目录', true)
    .option('--no-validate', '导入时不验证规则')
    .option('-v, --silent', '静默模式')
    .action(async (options) => {
      try {
        // 解析选项
        const batchOptions: BatchImportOptions = {
          paths: options.paths || [],
          skipExisting: options.skipExisting ?? true,
          overwrite: options.overwrite ?? false,
          recursive: options.recursive ?? true,
          silent: options.silent ?? false,
          validate: options.validate ?? true,
        };

        // 验证路径
        if (batchOptions.paths.length === 0) {
          // 默认从 data 目录导入
          const dataDir = path.join(process.cwd(), 'data');
          if (fs.existsSync(dataDir)) {
            batchOptions.paths = [dataDir];
            if (!batchOptions.silent) {
              printInfo(`未指定路径，使用默认目录: ${dataDir}`);
            }
          } else {
            printError('未指定导入路径');
            console.log(chalk.gray('  请使用 -p/--paths 指定文件或目录路径'));
            process.exit(1);
          }
        }

        // 验证路径存在性
        for (const p of batchOptions.paths) {
          if (!fs.existsSync(p)) {
            const err = new CliError(ErrorCode.FILE_NOT_FOUND, `路径不存在: ${p}`, 'BatchImport');
            printDetailedError('BatchImport', err.message, err);
            process.exit(1);
          }
        }

        if (!batchOptions.silent) {
          printInfo(`开始批量导入，共 ${batchOptions.paths.length} 个路径`);
        }

        // 执行批量导入
        const result = await performBatchImport(batchOptions);

        // 输出结果
        if (!batchOptions.silent) {
          printSeparator();
          printSummary(result);
        }

        // 根据结果设置退出码
        if (result.failedFiles > 0) {
          process.exit(1);
        }

      } catch (error) {
        if (error instanceof CliError) {
          printError(error.message, error);
          if (error.suggestion) {
            console.log(chalk.blue('💡 ' + error.suggestion));
          }
        } else {
          printError('批量导入失败', error as Error);
        }
        process.exit(1);
      }
    });

  return command;
}

/**
 * 执行批量导入
 */
async function performBatchImport(options: BatchImportOptions): Promise<BatchImportResult> {
  const result: BatchImportResult = {
    totalFiles: 0,
    successFiles: 0,
    failedFiles: 0,
    totalRules: 0,
    newRules: 0,
    skippedRules: 0,
    updatedRules: 0,
    errors: [],
    duration: 0,
  };

  const startTime = Date.now();
  const allFiles: string[] = [];

  // 收集所有文件
  for (const p of options.paths) {
    const stat = fs.statSync(p);
    if (stat.isDirectory()) {
      const files = findRuleFiles(p, options.recursive);
      allFiles.push(...files);
    } else {
      allFiles.push(p);
    }
  }

  result.totalFiles = allFiles.length;

  if (allFiles.length === 0) {
    if (!options.silent) {
      printWarning('没有找到规则文件');
    }
    return result;
  }

  // 创建数据加载器
  const loader = new DataLoader({
    autoValidate: options.validate,
    allowDuplicateId: true, // 批量导入时允许重复 ID，之后再处理
  });

  // 用于追踪已导入的规则
  const existingRules = new Map<string, Rule>();

  // 处理每个文件
  for (let i = 0; i < allFiles.length; i++) {
    const file = allFiles[i];
    const progress = `[${i + 1}/${allFiles.length}]`;

    if (!options.silent) {
      process.stdout.write(chalk.gray(`\r⏳ ${progress} 正在导入: ${path.basename(file)}`));
    }

    try {
      const rules = loader.loadFromFile(file);
      let newCount = 0;
      let skippedCount = 0;
      let updatedCount = 0;

      for (const rule of rules) {
        const existing = existingRules.get(rule.id);

        if (existing) {
          if (options.overwrite) {
            existingRules.set(rule.id, rule);
            updatedCount++;
          } else {
            // skip-existing 行为
            skippedCount++;
          }
        } else {
          existingRules.set(rule.id, rule);
          newCount++;
        }
      }

      result.successFiles++;
      result.newRules += newCount;
      result.skippedRules += skippedCount;
      result.updatedRules += updatedCount;
      result.totalRules += rules.length;

    } catch (error) {
      result.failedFiles++;
      const errorMessage = error instanceof Error ? error.message : String(error);
      result.errors.push({ path: file, error: errorMessage });

      if (!options.silent) {
        console.log(chalk.red(`\n❌ ${progress} 导入失败: ${file}`));
        console.log(chalk.gray(`   错误: ${errorMessage}`));
      }
    }
  }

  if (!options.silent) {
    // 清除进度行
    process.stdout.write('\r' + ' '.repeat(80) + '\r');
  }

  result.duration = Date.now() - startTime;

  return result;
}

/**
 * 查找目录下的规则文件
 */
function findRuleFiles(dirPath: string, recursive: boolean): string[] {
  const files: string[] = [];
  const extensions = ['.json', '.yaml', '.yml'];

  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isDirectory() && recursive) {
        files.push(...findRuleFiles(fullPath, recursive));
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (extensions.includes(ext)) {
          files.push(fullPath);
        }
      }
    }
  } catch {
    // 忽略无法读取的目录
  }

  return files;
}

/**
 * 打印导入汇总
 */
function printSummary(result: BatchImportResult): void {
  const duration = (result.duration / 1000).toFixed(2);

  console.log(chalk.cyan('\n📊 批量导入结果汇总'));
  printSeparator();

  console.log(chalk.bold('文件统计:'));
  console.log(`  总文件数: ${result.totalFiles}`);
  console.log(`  成功: ${chalk.green(result.successFiles)}`);
  console.log(`  失败: ${result.failedFiles > 0 ? chalk.red(result.failedFiles) : result.failedFiles}`);

  console.log(chalk.bold('\n规则统计:'));
  console.log(`  总规则数: ${result.totalRules}`);
  console.log(`  新增规则: ${chalk.green(result.newRules)}`);
  console.log(`  更新规则: ${chalk.yellow(result.updatedRules)}`);
  console.log(`  跳过规则: ${chalk.gray(result.skippedRules)}`);

  console.log(chalk.bold(`\n耗时: ${duration} 秒`));

  if (result.errors.length > 0) {
    printSeparator();
    console.log(chalk.red('\n❌ 导入失败的文件:'));
    for (const err of result.errors) {
      console.log(chalk.red(`  - ${err.path}`));
      console.log(chalk.gray(`    ${err.error}`));
    }
  }

  // 打印成功消息
  if (result.failedFiles === 0) {
    printSuccess('批量导入完成');
  } else {
    printWarning(`批量导入完成，但有 ${result.failedFiles} 个文件导入失败`);
  }
}