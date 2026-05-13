/**
 * 性能基准测试命令 (benchmark)
 * 测量加载和查询性能，输出 ASCII 表格报告
 */

import { Command } from 'commander';
import chalk from 'chalk';
import { runBenchmark } from '../../utils/benchmark.js';
import { printSuccess, printInfo, setVerboseMode } from '../helpers.js';

export function createBenchmarkCommand(): Command {
  const command = new Command('benchmark');

  command
    .description('运行性能基准测试')
    .option('-s, --size <number>', '数据集规模（规则条数）', '10000')
    .option('-q, --queries <number>', '测试查询数量', '100')
    .option('-i, --iterations <number>', '查询迭代次数', '100')
    .option('--verbose', '显示详细错误信息')
    .action(async (options) => {
      // 设置 verbose 模式
      if (options.verbose) {
        setVerboseMode(true);
      }

      try {
        const datasetSize = parseInt(options.size) || 10000;
        const queryCount = parseInt(options.queries) || 100;
        const iterations = parseInt(options.iterations) || 100;

        printInfo(`开始性能基准测试: 数据集=${datasetSize}条规则, 查询数=${queryCount}, 迭代=${iterations}`);
        console.log(chalk.cyan('\n⏳ 正在运行基准测试，请稍候...\n'));

        const report = await runBenchmark({
          datasetSize,
          queryCount,
          iterations,
        });

        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        void report;

        printSuccess('基准测试完成！');

      } catch (error) {
        console.error(chalk.red('❌ 基准测试失败:'), error);
        process.exit(1);
      }
    });

  return command;
}