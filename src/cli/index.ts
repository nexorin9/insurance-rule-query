/**
 * CLI 主入口
 * 定义全局选项和命令注册
 */

import { Command } from 'commander';
import chalk from 'chalk';
import * as fs from 'fs';
import * as path from 'path';

// 获取 package.json 信息
const packageJsonPath = path.join(__dirname, '../../package.json');
let version = '1.0.0';
let description = '医保规则可解释查询工具';

try {
  const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
  version = pkg.version || version;
  description = pkg.description || description;
} catch {
  // 使用默认值
}

/**
 * 打印程序 banner
 */
function printBanner(): void {
  console.log(chalk.cyan(`
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║     🏥 医保规则可解释查询工具                                 ║
║                                                              ║
║     Insurance Rule Query - Explainable Query Tool            ║
║                                                              ║
║     ${version.padEnd(48)}║
╚══════════════════════════════════════════════════════════════╝
  `));
}

/**
 * 创建 CLI 程序
 */
export function createProgram(): Command {
  const program = new Command();

  program
    .name('ir-query')
    .version(version)
    .description(description)
    .option('-v, --verbose', '显示详细调试信息')
    .option('-s, --silent', '静默模式，不显示非必要输出')
    .option('-c, --config <path>', '指定配置文件路径');

  return program;
}

/**
 * 全局选项
 */
export const globalOptions = {
  verbose: false,
  silent: false,
  config: '',
};

export { printBanner, version, description };