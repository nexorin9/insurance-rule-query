/**
 * 查询命令 (query)
 * 支持按诊断码、手术码、收费项目码查询医保规则
 */

import { Command } from 'commander';
import chalk from 'chalk';
import { QueryEngine } from '../../engine/queryEngine.js';
import { RuleIndex } from '../../engine/ruleIndex.js';
import { ExplainEngine } from '../../engine/explainEngine.js';
import { FuzzyMatcher } from '../../utils/fuzzyMatcher.js';
import { loadFromDirectory } from '../../utils/dataLoader.js';
import { appendHistory, createHistoryEntry } from '../../utils/queryHistory.js';
import { printError, printSuccess, printInfo, setVerboseMode, printDetailedError } from '../helpers.js';
import { Rule } from '../../models/rule.js';
import { CliError, ErrorCode } from '../../utils/cliErrors.js';

export function createQueryCommand(): Command {
  const command = new Command('query');

  command
    .description('查询医保规则（按诊断码、手术码、收费项目码）')
    .option('-d, --diagnosis <code>', '诊断编码（ICD-10）')
    .option('-s, --surgery <code>', '手术操作编码')
    .option('-i, --item <code>', '收费项目编码')
    .option('-o, --output <file>', '输出到文件')
    .option('-f, --format <type>', '输出格式 (text/json/yaml)', 'text')
    .option('-t, --threshold <score>', '最低匹配分数', '0')
    .option('--fuzzy [distance]', '启用模糊匹配（可选最大编辑距离，默认3）')
    .option('--history [count]', '显示最近查询历史（可选条数，默认20）')
    .option('--clear-history', '清除所有查询历史')
    .option('--verbose', '显示详细错误信息')
    .action(async (options) => {
      // 设置 verbose 模式
      if (options.verbose) {
        setVerboseMode(true);
      }

      // 处理历史记录选项
      if (options.history !== undefined) {
        const count = typeof options.history === 'number' ? options.history : 20;
        const { getRecentHistory, clearHistory } = await import('../../utils/queryHistory.js');
        if (options.clearHistory) {
          clearHistory();
          console.log(chalk.green('✅ 查询历史已清除'));
          return;
        }
        const history = getRecentHistory(count);
        if (history.length === 0) {
          console.log(chalk.yellow('暂无查询历史'));
          return;
        }
        console.log(chalk.cyan('📋 最近查询历史：'));
        history.forEach((entry, index) => {
          const time = new Date(entry.timestamp).toLocaleString('zh-CN');
          const queryStr = [entry.query.diagnosis, entry.query.surgery, entry.query.item]
            .filter(Boolean).join(', ') || '(无)';
          console.log(`${index + 1}. [${time}] ${queryStr} → ${entry.resultCount} 条结果`);
        });
        return;
      }
      try {
        // 验证至少提供了一个查询参数
        if (!options.diagnosis && !options.surgery && !options.item) {
          printError('请提供至少一个查询参数（--diagnosis、--surgery 或 --item）');
          process.exit(1);
        }

        // 验证输出格式
        const validFormats = ['text', 'json', 'yaml'];
        if (!validFormats.includes(options.format)) {
          printError(`无效的输出格式: ${options.format}，有效值为: ${validFormats.join(', ')}`);
          process.exit(1);
        }

        // 初始化引擎
        const ruleIndex = new RuleIndex();
        const queryEngine = new QueryEngine(ruleIndex);
        const explainEngine = new ExplainEngine();

        // 加载规则
        const dataDir = process.cwd() + '/data';
        let rules: Rule[] = [];

        try {
          const loadResult = loadFromDirectory(dataDir);
          rules = loadResult.rules;
          if (rules.length === 0) {
            // 尝试从当前目录加载
            const loadResult2 = loadFromDirectory('./data');
            rules = loadResult2.rules;
          }
        } catch {
          printInfo('未找到数据文件，使用示例规则');
          // 使用内置示例规则
          rules = getSampleRules();
        }

        if (rules.length === 0) {
          printError('没有可用的规则数据');
          process.exit(1);
        }

        // 加载规则到查询引擎
        queryEngine.loadRules(rules);

        // 执行查询
        const threshold = parseInt(options.threshold) || 0;
        let results = queryEngine.queryByCombined({
          diagnosis: options.diagnosis,
          surgery: options.surgery,
          item: options.item,
        });

        // 模糊匹配：如果没有结果且启用了模糊匹配，提供相似编码建议
        if (results.length === 0 && options.fuzzy !== undefined) {
          const fuzzyMatcher = new FuzzyMatcher();
          fuzzyMatcher.loadRules(rules);

          const maxDistance = typeof options.fuzzy === 'number' ? options.fuzzy : 3;
          const suggestions: string[] = [];

          if (options.diagnosis) {
            const diagnosisSuggestions = fuzzyMatcher.findSimilarCodes('diagnosis', options.diagnosis, maxDistance);
            if (diagnosisSuggestions.length > 0) {
              suggestions.push(...diagnosisSuggestions.map(s => `诊断码 ${s.code} (距离${s.distance}, ${s.name})`));
            }
          }

          if (options.surgery) {
            const surgerySuggestions = fuzzyMatcher.findSimilarCodes('surgery', options.surgery, maxDistance);
            if (surgerySuggestions.length > 0) {
              suggestions.push(...surgerySuggestions.map(s => `手术码 ${s.code} (距离${s.distance}, ${s.name})`));
            }
          }

          if (options.item) {
            const itemSuggestions = fuzzyMatcher.findSimilarCodes('item', options.item, maxDistance);
            if (itemSuggestions.length > 0) {
              suggestions.push(...itemSuggestions.map(s => `收费项目码 ${s.code} (距离${s.distance}, ${s.name})`));
            }
          }

          if (suggestions.length > 0) {
            console.log(chalk.yellow('\n🔍 未找到精确匹配，以下是相似编码建议：'));
            suggestions.forEach(s => console.log(`   • ${s}`));
            console.log(chalk.cyan('\n   请使用 --fuzzy 参数查看更详细的相似编码列表'));
          }
        }

        // 按阈值过滤
        if (threshold > 0) {
          results = results.filter(r => r.score >= threshold);
        }

        // 生成输出
        let output: string;
        if (options.format === 'json') {
          output = JSON.stringify(results, null, 2);
        } else if (options.format === 'yaml') {
          output = '# 医保规则查询结果\n' + results.map(r => JSON.stringify(r)).join('\n---\n');
        } else {
          // text 格式
          output = explainEngine.generateFullDecisionPathText(
            { diagnosis: options.diagnosis, surgery: options.surgery, item: options.item },
            results
          );
        }

        // 输出结果
        if (options.output) {
          const fs = await import('fs');
          fs.writeFileSync(options.output, output, 'utf-8');
          printSuccess(`结果已保存到: ${options.output}`);
        } else {
          console.log(output);
        }

        // 记录查询历史
        const queryParams = { diagnosis: options.diagnosis, surgery: options.surgery, item: options.item };
        const historyEntry = createHistoryEntry(queryParams, results, options.format);
        appendHistory(historyEntry);

        // 统计信息
        if (!options.silent) {
          const hitCount = results.filter(r => r.hit).length;
          printInfo(`查询到 ${results.length} 条规则，其中 ${hitCount} 条匹配`);
        }

      } catch (error) {
        // 处理 CliError 类型，提供友好的错误提示和建议
        if (error instanceof CliError) {
          if (error.code === ErrorCode.FILE_NOT_FOUND) {
            printDetailedError('Query', error.message, error);
          } else if (error.code === ErrorCode.DATA_EMPTY) {
            printError(error.message, error);
          } else if (error.code === ErrorCode.INVALID_QUERY_PARAMS) {
            printError(error.message, error);
          } else {
            printError(error.message, error);
          }
          if (error.suggestion) {
            console.log(chalk.blue('💡 ' + error.suggestion));
          }
        } else {
          printError('查询失败', error as Error);
        }
        process.exit(1);
      }
    });

  return command;
}

/**
 * 获取示例规则（内置默认规则）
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
      notes: '限冠脉支架术后一年内的抗凝治疗',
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
      notes: '需事先备案',
    },
    {
      id: 'R003',
      name: '美容类诊疗项目',
      category: '拒付',
      effectiveDate: '2024-01-01',
      expiryDate: '2026-12-31',
      conditions: [
        { type: 'item', code: 'cosmetic', description: '美容类项目', operator: 'notIn', value: ['医保目录内'] },
      ],
      action: { type: 'deny' },
      reasonCode: 'RC099',
      priority: 1,
      notes: '美容类项目完全自费',
    },
  ];
}