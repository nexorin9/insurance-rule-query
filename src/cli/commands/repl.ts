/**
 * 交互式 REPL 模式 (repl)
 * 窗口人员可逐条输入诊断码或项目码，即时得到解释说明
 */

import { Command } from 'commander';
import chalk from 'chalk';
import inquirer from 'inquirer';
import { QueryEngine } from '../../engine/queryEngine.js';
import { RuleIndex } from '../../engine/ruleIndex.js';
import { ExplainEngine } from '../../engine/explainEngine.js';
import { FuzzyMatcher } from '../../utils/fuzzyMatcher.js';
import { loadFromDirectory } from '../../utils/dataLoader.js';
import { printError, printSuccess, printWarning, printInfo, printDetailedError } from '../helpers.js';
import { Rule } from '../../models/rule.js';
import { CliError, ErrorCode } from '../../utils/cliErrors.js';

export function createReplCommand(): Command {
  const command = new Command('repl');

  command
    .description('启动交互式 REPL 模式（逐条查询医保规则）')
    .option('-d, --data <path>', '数据目录路径', './data')
    .action(async (options) => {
      let isRunning = true;

      // 处理 Ctrl+C 退出
      const exitHandler = () => {
        if (isRunning) {
          console.log(chalk.gray('\n\n收到中断信号，正在退出...'));
          isRunning = false;
          process.exit(0);
        }
      };
      process.on('SIGINT', exitHandler);

      try {
        // 初始化引擎
        const ruleIndex = new RuleIndex();
        const queryEngine = new QueryEngine(ruleIndex);
        const explainEngine = new ExplainEngine();

        // 加载规则
        let rules: Rule[] = [];
        try {
          const result = loadFromDirectory(options.data);
          rules = result.rules;
        } catch {
          printWarning(`未找到数据目录: ${options.data}，使用示例规则`);
          rules = getSampleRules();
        }

        if (rules.length === 0) {
          printError('没有可用的规则数据');
          process.exit(1);
        }

        queryEngine.loadRules(rules);
        printSuccess(`已加载 ${rules.length} 条规则`);

        console.log(chalk.cyan(`
╔══════════════════════════════════════════════════════════════╗
║                医保规则可解释查询 - REPL 模式                ║
╠══════════════════════════════════════════════════════════════╣
║  输入诊断码、手术码或收费项目码进行查询                       ║
║  输入 .help 查看帮助，输入 .exit 退出                         ║
╚══════════════════════════════════════════════════════════════╝
        `));

        // 主循环 - 使用 inquirer 实现交互式提示
        while (isRunning) {
          try {
            const { userInput } = await inquirer.prompt([
              {
                type: 'input',
                name: 'userInput',
                message: chalk.green('ir-query> '),
                prefix: '',
              },
            ]);

            const trimmed = userInput.trim();

            if (!trimmed) {
              continue;
            }

            // 内置命令
            if (trimmed === '.exit' || trimmed === '.quit' || trimmed === '.q') {
              console.log(chalk.gray('\n再见！'));
              isRunning = false;
              break;
            }

            if (trimmed === '.help' || trimmed === '.h') {
              showHelp();
              continue;
            }

            if (trimmed === '.load' || trimmed === '.l') {
              await reloadRules(options.data, queryEngine);
              continue;
            }

            if (trimmed === '.clear' || trimmed === '.c') {
              console.clear();
              continue;
            }

            if (trimmed === '.stats' || trimmed === '.s') {
              showStats(queryEngine);
              continue;
            }

            // 查询命令
            await executeQuery(trimmed, queryEngine, explainEngine, rules);
          } catch (err) {
            if ((err as Error).message === 'forced exit' || (err as NodeJS.ErrnoException).code === 'EOF') {
              console.log(chalk.gray('\n再见！'));
              isRunning = false;
              break;
            }
            if (err instanceof CliError) {
              printError(err.message, err);
              if (err.suggestion) {
                console.log(chalk.blue('💡 ' + err.suggestion));
              }
            } else {
              printError('查询失败', err as Error);
            }
          }
        }

        process.removeListener('SIGINT', exitHandler);
        process.exit(0);

      } catch (error) {
        if (error instanceof CliError) {
          printDetailedError('REPL', error.message, error);
          if (error.suggestion) {
            console.log(chalk.blue('💡 ' + error.suggestion));
          }
        } else {
          printError('启动 REPL 失败', error as Error);
        }
        process.removeListener('SIGINT', exitHandler);
        process.exit(1);
      }
    });

  return command;
}

/**
 * 显示帮助信息
 */
function showHelp(): void {
  console.log(chalk.cyan(`
╔══════════════════════════════════════════════════════════════╗
║                        帮助信息                            ║
╠══════════════════════════════════════════════════════════════╣
║  .help (.h)      显示帮助信息                              ║
║  .load (.l)      重新加载规则                              ║
║  .clear (.c)     清屏                                      ║
║  .stats (.s)     显示统计信息                              ║
║  .exit (.q)      退出 REPL                                 ║
╠══════════════════════════════════════════════════════════════╣
║  查询格式:                                                    ║
║    -d <诊断码>     按诊断码查询                              ║
║    -s <手术码>     按手术码查询                              ║
║    -i <收费项目码>  按收费项目码查询                          ║
║    <诊断码>        简化为按诊断码查询                         ║
╚══════════════════════════════════════════════════════════════╝
  `));
}

/**
 * 显示统计信息
 */
function showStats(queryEngine: QueryEngine): void {
  const stats = queryEngine.getStats();
  console.log(chalk.gray(`
📊 统计信息:
   已加载规则: ${stats.totalRules}
   诊断规则数: ${stats.diagnosisCount}
   手术规则数: ${stats.surgeryCount}
   项目规则数: ${stats.itemCount}
  `));
}

/**
 * 重新加载规则
 */
async function reloadRules(dataPath: string, queryEngine: QueryEngine): Promise<void> {
  try {
    const result = loadFromDirectory(dataPath);
    queryEngine.loadRules(result.rules);
    printSuccess(`已重新加载 ${result.rules.length} 条规则`);
  } catch (error) {
    if (error instanceof CliError && error.code === ErrorCode.DATA_EMPTY) {
      printWarning('重新加载失败：数据目录为空');
    } else if (error instanceof CliError && error.code === ErrorCode.FILE_NOT_FOUND) {
      printWarning(`重新加载失败：数据目录不存在 (${dataPath})`);
    } else {
      printWarning('重新加载失败，保持原有数据');
      if (process.env.DEBUG) {
        console.error(chalk.gray(String(error)));
      }
    }
  }
}

/**
 * 执行查询
 */
async function executeQuery(
  input: string,
  queryEngine: QueryEngine,
  explainEngine: ExplainEngine,
  rules: Rule[]
): Promise<void> {
  try {
    // 解析输入
    let diagnosis: string | undefined;
    let surgery: string | undefined;
    let item: string | undefined;

    const parts = input.split(/\s+/);
    for (const part of parts) {
      if (part.startsWith('-d=') || part.startsWith('--diagnosis=')) {
        diagnosis = part.split('=')[1];
      } else if (part.startsWith('-s=') || part.startsWith('--surgery=')) {
        surgery = part.split('=')[1];
      } else if (part.startsWith('-i=') || part.startsWith('--item=')) {
        item = part.split('=')[1];
      } else if (part.startsWith('-d') && part.length > 2) {
        diagnosis = part.substring(2);
      } else if (part.startsWith('-s') && part.length > 2) {
        surgery = part.substring(2);
      } else if (part.startsWith('-i') && part.length > 2) {
        item = part.substring(2);
      } else if (!diagnosis && !part.startsWith('-')) {
        // 默认当作诊断码处理
        diagnosis = part;
      }
    }

    // 初始化 FuzzyMatcher
    const fuzzyMatcher = new FuzzyMatcher();
    fuzzyMatcher.loadRules(rules);

    // 执行查询
    const results = queryEngine.queryByCombined({ diagnosis, surgery, item });

    if (results.length === 0) {
      printWarning('未找到匹配的规则');

      // 提供模糊匹配建议
      const suggestions: string[] = [];
      const maxDistance = 3;

      if (diagnosis) {
        const diagnosisSuggestions = fuzzyMatcher.findSimilarCodes('diagnosis', diagnosis, maxDistance);
        if (diagnosisSuggestions.length > 0) {
          suggestions.push(...diagnosisSuggestions.map(s => `诊断码 ${s.code} (${s.name}, 距离${s.distance})`));
        }
      }

      if (surgery) {
        const surgerySuggestions = fuzzyMatcher.findSimilarCodes('surgery', surgery, maxDistance);
        if (surgerySuggestions.length > 0) {
          suggestions.push(...surgerySuggestions.map(s => `手术码 ${s.code} (${s.name}, 距离${s.distance})`));
        }
      }

      if (item) {
        const itemSuggestions = fuzzyMatcher.findSimilarCodes('item', item, maxDistance);
        if (itemSuggestions.length > 0) {
          suggestions.push(...itemSuggestions.map(s => `收费项目码 ${s.code} (${s.name}, 距离${s.distance})`));
        }
      }

      if (suggestions.length > 0) {
        printInfo('您是否在找以下相似编码：');
        suggestions.forEach(s => console.log(`   • ${s}`));
      }
      return;
    }

    // 输出结果
    const report = explainEngine.generateFullDecisionPathText({ diagnosis, surgery, item }, results);
    console.log(report);

  } catch (error) {
    if (error instanceof CliError) {
      printError(error.message, error);
      if (error.suggestion) {
        console.log(chalk.blue('💡 ' + error.suggestion));
      }
    } else {
      printError('查询失败', error as Error);
    }
  }
}

/**
 * 获取示例规则
 */
function getSampleRules(): Rule[] {
  return [
    {
      id: 'R001',
      name: '冠脉支架术后抗凝治疗',
      category: '手术',
      effectiveDate: '2024-01-01',
      expiryDate: '2026-12-31',
      conditions: [
        { type: 'diagnosis', code: 'I25.101', description: '急性心肌梗死', operator: 'eq', value: 'I25.101' },
        { type: 'surgery', code: '36.06', description: '冠状动脉药物洗脱支架植入术', operator: 'eq', value: '36.06' },
      ],
      action: { type: 'allow', reimbursementRate: 80, copayRate: 20 },
      reasonCode: 'RC001',
      priority: 10,
    },
    {
      id: 'R002',
      name: 'MRI 检查报销规则',
      category: '检查',
      effectiveDate: '2024-01-01',
      expiryDate: '2026-12-31',
      conditions: [
        { type: 'diagnosis', code: 'I25.101', description: '急性心肌梗死', operator: 'eq', value: 'I25.101' },
      ],
      action: { type: 'partial', reimbursementRate: 70, copayRate: 30 },
      reasonCode: 'RC002',
      priority: 5,
    },
  ];
}