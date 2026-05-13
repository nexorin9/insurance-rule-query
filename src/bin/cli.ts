/**
 * CLI 入口主文件
 * 打印程序 banner，使用 commander 解析命令
 */

import { createProgram, printBanner } from '../cli/index';
import { createQueryCommand } from '../cli/commands/query.js';
import { createBatchQueryCommand } from '../cli/commands/batchQuery.js';
import { createExportCommand } from '../cli/commands/export.js';
import { createLoadCommand } from '../cli/commands/load.js';
import { createValidateCommand } from '../cli/commands/validate.js';
import { createReplCommand } from '../cli/commands/repl.js';
import { createBenchmarkCommand } from '../cli/commands/benchmark.js';
import { createBatchImportCommand } from '../cli/commands/batchImport.js';
import chalk from 'chalk';

/**
 * 主函数
 */
async function main(): Promise<void> {
  // 创建程序
  const program = createProgram();

  // 打印 banner（仅在非静默模式且非 help 版本时）
  if (!process.argv.includes('--help') && !process.argv.includes('-h') && !process.argv.includes('--version') && !process.argv.includes('-V')) {
    printBanner();
  }

  // 注册命令
  program.addCommand(createQueryCommand());
  program.addCommand(createBatchQueryCommand());
  program.addCommand(createExportCommand());
  program.addCommand(createLoadCommand());
  program.addCommand(createValidateCommand());
  program.addCommand(createReplCommand());
  program.addCommand(createBenchmarkCommand());
  program.addCommand(createBatchImportCommand());

  // 解析命令
  await program.parseAsync(process.argv);
}

// 捕获未处理的错误
process.on('uncaughtException', (error) => {
  console.error(chalk.red('❌ 未处理的错误:'), error.message);
  if (process.env.DEBUG) {
    console.error(error.stack);
  }
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  console.error(chalk.red('❌ 未处理的 Promise 拒绝:'), reason);
  process.exit(1);
});

// 运行主函数
main().catch((error) => {
  console.error(chalk.red('❌ 程序执行失败:'), error.message);
  process.exit(1);
});