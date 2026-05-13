/**
 * 批量查询命令 (batch-query)
 * 支持从 CSV 文件批量查询医保规则，输出批量结果报告
 */

import { Command } from 'commander';
import chalk from 'chalk';
import * as fs from 'fs';
import { QueryEngine } from '../../engine/queryEngine.js';
import { RuleIndex } from '../../engine/ruleIndex.js';
import { loadFromDirectory } from '../../utils/dataLoader.js';
import { parseMedicalInsuranceJson } from '../../parsers/medicalInsuranceParser.js';
import { printError, printSuccess, printInfo, printDetailedError } from '../helpers.js';
import { Rule, QueryResult } from '../../models/rule.js';
import { CliError, createFileNotFoundError } from '../../utils/cliErrors.js';

/**
 * CSV 行数据结构
 */
interface QueryRow {
  diagnosis?: string;
  surgery?: string;
  item?: string;
  description?: string;
}

/**
 * 批量查询结果
 */
interface BatchQueryResult {
  row: number;
  query: { diagnosis?: string; surgery?: string; item?: string };
  resultCount: number;
  hitCount: number;
  allowCount: number;
  denyCount: number;
  partialCount: number;
  results: QueryResult[];
  error?: string;
}

/**
 * 创建批量查询命令
 */
export function createBatchQueryCommand(): Command {
  const command = new Command('batch-query');

  command
    .description('批量查询医保规则（从 CSV 文件）')
    .requiredOption('-i, --input <file>', '输入 CSV 文件路径')
    .option('-o, --output <file>', '输出结果文件路径')
    .option('-f, --format <type>', '输出格式 (csv/html/text)', 'csv')
    .option('-t, --threshold <score>', '最低匹配分数', '0')
    .option('--diagnosis-col <name>', '诊断码列名', 'diagnosis')
    .option('--surgery-col <name>', '手术码列名', 'surgery')
    .option('--item-col <name>', '收费项目码列名', 'item')
    .option('--description-col <name>', '描述列名', 'description')
    .action(async (options) => {
      try {
        // 验证输入文件
        if (!fs.existsSync(options.input)) {
          const err = createFileNotFoundError(options.input, 'BatchQuery');
          printDetailedError('BatchQuery', err.message, err);
          if (err.suggestion) {
            console.log(chalk.blue('💡 ' + err.suggestion));
          }
          process.exit(1);
        }

        // 验证输出格式
        const validFormats = ['csv', 'html', 'text'];
        if (!validFormats.includes(options.format)) {
          printError('无效的输出格式: ' + options.format + '，有效值为: ' + validFormats.join(', '));
          process.exit(1);
        }

        // 初始化引擎
        const ruleIndex = new RuleIndex();
        const queryEngine = new QueryEngine(ruleIndex);

        // 加载规则
        let rules: Rule[] = [];

        try {
          rules = parseMedicalInsuranceJson('./data/sample-rules.json') || [];
          if (rules.length === 0) {
            throw new Error('No rules loaded');
          }
        } catch {
          // 尝试从当前目录加载
          try {
            const loadResult = loadFromDirectory('./data');
            rules = loadResult.rules;
          } catch {
            printInfo('使用内置示例规则');
            rules = getSampleRules();
          }
        }

        if (rules.length === 0) {
          printError('没有可用的规则数据');
          process.exit(1);
        }

        printInfo('已加载 ' + rules.length + ' 条规则');

        // 加载规则到查询引擎
        queryEngine.loadRules(rules);

        // 读取 CSV 文件
        const csvContent = fs.readFileSync(options.input, 'utf-8');
        const rows = parseCSV(csvContent, {
          diagnosisCol: options.diagnosisCol,
          surgeryCol: options.surgeryCol,
          itemCol: options.itemCol,
          descriptionCol: options.descriptionCol,
        });

        if (rows.length === 0) {
          printError('CSV 文件为空或格式错误');
          process.exit(1);
        }

        printInfo('开始批量查询，共 ' + rows.length + ' 条记录...');

        // 执行批量查询
        const threshold = parseInt(options.threshold) || 0;
        const batchResults: BatchQueryResult[] = [];

        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          const query = {
            diagnosis: row.diagnosis?.trim(),
            surgery: row.surgery?.trim(),
            item: row.item?.trim(),
          };

          try {
            let results = queryEngine.queryByCombined(query);

            // 按阈值过滤
            if (threshold > 0) {
              results = results.filter(r => r.score >= threshold);
            }

            // 统计各类结果
            const allowCount = results.filter(r => r.matchedRule.action.type === 'allow' && r.hit).length;
            const denyCount = results.filter(r => r.matchedRule.action.type === 'deny').length;
            const partialCount = results.filter(r => r.matchedRule.action.type === 'partial' || r.matchedRule.action.type === 'reduce').length;
            const hitCount = results.filter(r => r.hit).length;

            batchResults.push({
              row: i + 2, // CSV 行号（从 2 开始，跳过表头）
              query,
              resultCount: results.length,
              hitCount,
              allowCount,
              denyCount,
              partialCount,
              results,
            });
          } catch (error) {
            batchResults.push({
              row: i + 2,
              query,
              resultCount: 0,
              hitCount: 0,
              allowCount: 0,
              denyCount: 0,
              partialCount: 0,
              results: [],
              error: (error as Error).message,
            });
          }

          // 进度提示
          if ((i + 1) % 10 === 0 || i === rows.length - 1) {
            printInfo('进度: ' + (i + 1) + '/' + rows.length);
          }
        }

        // 生成输出
        let output: string;
        if (options.format === 'html') {
          output = generateHTMLReport(batchResults);
        } else if (options.format === 'text') {
          output = generateTextReport(batchResults);
        } else {
          output = generateCSVReport(batchResults);
        }

        // 输出结果
        if (options.output) {
          fs.writeFileSync(options.output, output, 'utf-8');
          printSuccess('结果已保存到: ' + options.output);
        } else {
          console.log(output);
        }

        // 汇总统计
        const totalQueries = batchResults.length;
        const totalResults = batchResults.reduce((sum, r) => sum + r.resultCount, 0);
        const totalHits = batchResults.reduce((sum, r) => sum + r.hitCount, 0);
        const totalAllows = batchResults.reduce((sum, r) => sum + r.allowCount, 0);
        const totalDenies = batchResults.reduce((sum, r) => sum + r.denyCount, 0);
        const totalPartial = batchResults.reduce((sum, r) => sum + r.partialCount, 0);

        printInfo('========== 批量查询汇总 ==========');
        printInfo('总查询数: ' + totalQueries);
        printInfo('总匹配规则数: ' + totalResults);
        printInfo('总命中数: ' + totalHits);
        printInfo('允许报销: ' + totalAllows + ' 条');
        printInfo('拒绝报销: ' + totalDenies + ' 条');
        printInfo('部分报销: ' + totalPartial + ' 条');
        printInfo('=====================================');

      } catch (error) {
        // 处理 CliError 类型，提供友好的错误提示和建议
        if (error instanceof CliError) {
          printError(error.message, error);
          if (error.suggestion) {
            console.log(chalk.blue('💡 ' + error.suggestion));
          }
        } else {
          printError('批量查询失败', error as Error);
        }
        process.exit(1);
      }
    });

  return command;
}

/**
 * 解析 CSV 内容
 */
function parseCSV(
  content: string,
  options: {
    diagnosisCol: string;
    surgeryCol: string;
    itemCol: string;
    descriptionCol: string;
  }
): QueryRow[] {
  const lines = content.split(/\r?\n/).filter(line => line.trim());
  if (lines.length === 0) return [];

  // 解析表头
  const headerLine = lines[0];
  const headers = parseCSVLine(headerLine).map(h => h.toLowerCase().trim());

  // 找到各列的索引
  const diagnosisIdx = headers.findIndex(h => h.includes(options.diagnosisCol.toLowerCase()) || h === 'diagnosis');
  const surgeryIdx = headers.findIndex(h => h.includes(options.surgeryCol.toLowerCase()) || h === 'surgery');
  const itemIdx = headers.findIndex(h => h.includes(options.itemCol.toLowerCase()) || h === 'item');

  const rows: QueryRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    const row: QueryRow = {};

    if (diagnosisIdx >= 0 && values[diagnosisIdx]) {
      row.diagnosis = values[diagnosisIdx];
    }
    if (surgeryIdx >= 0 && values[surgeryIdx]) {
      row.surgery = values[surgeryIdx];
    }
    if (itemIdx >= 0 && values[itemIdx]) {
      row.item = values[itemIdx];
    }

    // 至少需要一个查询条件
    if (row.diagnosis || row.surgery || row.item) {
      rows.push(row);
    }
  }

  return rows;
}

/**
 * 解析单行 CSV（处理引号）
 */
function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }

  result.push(current.trim());
  return result;
}

/**
 * 生成 CSV 格式报告
 */
function generateCSVReport(results: BatchQueryResult[]): string {
  const lines: string[] = [];

  // 表头
  lines.push('行号,诊断码,手术码,收费项目码,匹配规则数,命中数,允许,拒绝,部分,状态');

  // 数据行
  for (const r of results) {
    const status = r.error ? '错误' : (r.resultCount > 0 ? '成功' : '无匹配');
    lines.push([
      r.row.toString(),
      r.query.diagnosis || '',
      r.query.surgery || '',
      r.query.item || '',
      r.resultCount.toString(),
      r.hitCount.toString(),
      r.allowCount.toString(),
      r.denyCount.toString(),
      r.partialCount.toString(),
      status,
    ].join(','));
  }

  return lines.join('\n');
}

/**
 * 生成 HTML 格式报告
 */
function generateHTMLReport(results: BatchQueryResult[]): string {
  const totalQueries = results.length;
  const totalResults = results.reduce((sum, r) => sum + r.resultCount, 0);
  const totalAllows = results.reduce((sum, r) => sum + r.allowCount, 0);
  const totalDenies = results.reduce((sum, r) => sum + r.denyCount, 0);
  const totalPartial = results.reduce((sum, r) => sum + r.partialCount, 0);

  const rowsHtml = results.map(r => {
    const statusClass = r.error ? 'error' : (r.resultCount > 0 ? 'success' : 'no-match');
    const statusText = r.error ? '错误' : (r.resultCount > 0 ? '成功' : '无匹配');
    const diagnosis = r.query.diagnosis || '-';
    const surgery = r.query.surgery || '-';
    const item = r.query.item || '-';

    return '<tr>' +
      '<td>' + r.row + '</td>' +
      '<td>' + diagnosis + '</td>' +
      '<td>' + surgery + '</td>' +
      '<td>' + item + '</td>' +
      '<td>' + r.resultCount + '</td>' +
      '<td>' + r.hitCount + '</td>' +
      '<td><span class="allow">' + r.allowCount + '</span></td>' +
      '<td><span class="deny">' + r.denyCount + '</span></td>' +
      '<td><span class="partial">' + r.partialCount + '</span></td>' +
      '<td><span class="' + statusClass + '">' + statusText + '</span></td>' +
      '</tr>';
  }).join('\n');

  const html = '<!DOCTYPE html>\n' +
    '<html>\n' +
    '<head>\n' +
    '  <meta charset="utf-8">\n' +
    '  <title>医保规则批量查询报告</title>\n' +
    '  <style>\n' +
    '    body { font-family: Arial, sans-serif; margin: 20px; }\n' +
    '    h1 { color: #333; }\n' +
    '    .summary { background: #f5f5f5; padding: 15px; margin: 20px 0; border-radius: 5px; }\n' +
    '    table { border-collapse: collapse; width: 100%; margin-top: 20px; }\n' +
    '    th, td { border: 1px solid #ddd; padding: 10px; text-align: left; }\n' +
    '    th { background: #4a90d9; color: white; }\n' +
    '    tr:nth-child(even) { background: #f9f9f9; }\n' +
    '    .allow { color: green; font-weight: bold; }\n' +
    '    .deny { color: red; font-weight: bold; }\n' +
    '    .partial { color: orange; font-weight: bold; }\n' +
    '  </style>\n' +
    '</head>\n' +
    '<body>\n' +
    '  <h1>Medical Insurance Rule Batch Query Report</h1>\n' +
    '  <div class="summary">\n' +
    '    <h2>Summary</h2>\n' +
    '    <table>\n' +
    '      <tr><th>Total Queries</th><td>' + totalQueries + '</td></tr>\n' +
    '      <tr><th>Total Matched Rules</th><td>' + totalResults + '</td></tr>\n' +
    '      <tr><th>Allowed</th><td class="allow">' + totalAllows + '</td></tr>\n' +
    '      <tr><th>Denied</th><td class="deny">' + totalDenies + '</td></tr>\n' +
    '      <tr><th>Partial</th><td class="partial">' + totalPartial + '</td></tr>\n' +
    '    </table>\n' +
    '  </div>\n' +
    '  <h2>Details</h2>\n' +
    '  <table>\n' +
    '    <thead>\n' +
    '      <tr>\n' +
    '        <th>Row</th>\n' +
    '        <th>Diagnosis</th>\n' +
    '        <th>Surgery</th>\n' +
    '        <th>Item</th>\n' +
    '        <th>Matched</th>\n' +
    '        <th>Hit</th>\n' +
    '        <th>Allowed</th>\n' +
    '        <th>Denied</th>\n' +
    '        <th>Partial</th>\n' +
    '        <th>Status</th>\n' +
    '      </tr>\n' +
    '    </thead>\n' +
    '    <tbody>\n' +
    rowsHtml + '\n' +
    '    </tbody>\n' +
    '  </table>\n' +
    '  <p>Generated at: ' + new Date().toLocaleString('zh-CN') + '</p>\n' +
    '</body>\n' +
    '</html>';

  return html;
}

/**
 * 生成文本格式报告
 */
function generateTextReport(results: BatchQueryResult[]): string {
  const lines: string[] = [];
  const separator = '============================================================';
  const subSeparator = '------------------------------------------------------------';

  lines.push(separator);
  lines.push('          Medical Insurance Rule Batch Query Report');
  lines.push(separator);
  lines.push('');

  // 汇总
  const totalQueries = results.length;
  const totalResults = results.reduce((sum, r) => sum + r.resultCount, 0);
  const totalAllows = results.reduce((sum, r) => sum + r.allowCount, 0);
  const totalDenies = results.reduce((sum, r) => sum + r.denyCount, 0);
  const totalPartial = results.reduce((sum, r) => sum + r.partialCount, 0);

  lines.push('[Summary]');
  lines.push('  Total Queries: ' + totalQueries);
  lines.push('  Total Matched Rules: ' + totalResults);
  lines.push('  Allowed: ' + totalAllows);
  lines.push('  Denied: ' + totalDenies);
  lines.push('  Partial: ' + totalPartial);
  lines.push('');

  // 详细结果
  lines.push(subSeparator);
  lines.push('[Details]');
  lines.push(subSeparator);

  for (const r of results) {
    lines.push('');
    lines.push('Row ' + r.row + ':');
    if (r.query.diagnosis) lines.push('  Diagnosis: ' + r.query.diagnosis);
    if (r.query.surgery) lines.push('  Surgery: ' + r.query.surgery);
    if (r.query.item) lines.push('  Item: ' + r.query.item);
    lines.push('  Matched ' + r.resultCount + ' rules, hit ' + r.hitCount);

    if (r.error) {
      lines.push('  ERROR: ' + r.error);
    } else if (r.resultCount === 0) {
      lines.push('  No matching rules');
    } else {
      if (r.allowCount > 0) lines.push('  Allowed: ' + r.allowCount);
      if (r.denyCount > 0) lines.push('  Denied: ' + r.denyCount);
      if (r.partialCount > 0) lines.push('  Partial: ' + r.partialCount);
    }
  }

  lines.push('');
  lines.push(separator);
  lines.push('Generated at: ' + new Date().toLocaleString('zh-CN'));
  lines.push(separator);

  return lines.join('\n');
}

/**
 * 获取示例规则
 */
function getSampleRules(): Rule[] {
  return [
    {
      id: 'R001',
      name: 'Coronary Stent Anticoagulation Therapy',
      category: 'Surgery',
      effectiveDate: '2024-01-01',
      expiryDate: '2026-12-31',
      conditions: [
        { type: 'diagnosis', code: 'I25.101', description: 'Acute Myocardial Infarction', operator: 'eq', value: 'I25.101' },
        { type: 'surgery', code: '36.06', description: 'Coronary Drug-Eluting Stent Implantation', operator: 'eq', value: '36.06' },
      ],
      action: { type: 'allow', reimbursementRate: 80, copayRate: 20 },
      reasonCode: 'RC001',
      priority: 10,
      notes: 'Limited to anticoagulation therapy within one year after coronary stent',
    },
    {
      id: 'R002',
      name: 'MRI Examination Reimbursement',
      category: 'Examination',
      effectiveDate: '2024-01-01',
      expiryDate: '2026-12-31',
      conditions: [
        { type: 'diagnosis', code: 'I25.101', description: 'Acute Myocardial Infarction', operator: 'eq', value: 'I25.101' },
      ],
      action: { type: 'partial', reimbursementRate: 70, copayRate: 30 },
      reasonCode: 'RC002',
      priority: 5,
      notes: 'Requires prior registration',
    },
    {
      id: 'R003',
      name: 'Cosmetic Procedures',
      category: 'Rejection',
      effectiveDate: '2024-01-01',
      expiryDate: '2026-12-31',
      conditions: [
        { type: 'item', code: 'cosmetic', description: 'Cosmetic procedures', operator: 'notIn', value: ['medical_insurance_catalog'] },
      ],
      action: { type: 'deny' },
      reasonCode: 'RC099',
      priority: 1,
      notes: 'Cosmetic procedures are fully out-of-pocket',
    },
  ];
}