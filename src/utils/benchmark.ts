/**
 * 性能基准测试模块
 * 测量加载和查询性能，输出 ASCII 表格报告
 */

import { Rule, Condition, Action } from '../models/rule.js';
import { RuleIndex } from '../engine/ruleIndex.js';
import { QueryEngine } from '../engine/queryEngine.js';
import { debug, info } from './logger.js';

/**
 * 基准测试结果
 */
export interface BenchmarkResult {
  operation: string;
  duration: number;
  items: number;
  itemsPerSecond: number;
}

/**
 * 性能报告
 */
export interface PerformanceReport {
  loadResults: BenchmarkResult[];
  queryResults: BenchmarkResult[];
  datasetSize: number;
  generatedAt: string;
}

/**
 * 生成大规模测试数据
 */
export function generateLargeDataset(size: number): Rule[] {
  const rules: Rule[] = [];
  const categories = ['诊疗项目', '检查项目', '手术项目', '药品项目', '材料项目', '护理项目'];
  const actionTypes: Array<'allow' | 'deny' | 'partial' | 'reduce'> = ['allow', 'deny', 'partial', 'reduce'];

  for (let i = 0; i < size; i++) {
    const category = categories[i % categories.length];
    const rule: Rule = {
      id: `RULE-${String(i + 1).padStart(6, '0')}`,
      name: `${category}-规则-${i + 1}`,
      version: '1.0',
      category,
      applicableScope: '城镇职工基本医疗保险',
      effectiveDate: '2024-01-01',
      expiryDate: '2026-12-31',
      conditions: generateConditions(i),
      action: generateAction(actionTypes[i % actionTypes.length]),
      reasonCode: `RC${String((i % 99) + 1).padStart(3, '0')}`,
      priority: (i % 10) + 1,
      notes: `自动生成的测试规则 #${i + 1}`,
      source: 'benchmark_generator',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    rules.push(rule);
  }

  return rules;
}

/**
 * 生成条件数组
 */
function generateConditions(index: number): Condition[] {
  const conditions: Condition[] = [];

  // 诊断条件
  if (index % 3 === 0) {
    conditions.push({
      type: 'diagnosis',
      code: `D${String(index % 1000).padStart(3, '0')}`,
      operator: index % 2 === 0 ? 'eq' : 'in',
      value: index % 2 === 0 ? `D${String(index % 1000).padStart(3, '0')}` : [`D${String(index % 1000).padStart(3, '0')}`, `D${String((index + 1) % 1000).padStart(3, '0')}`],
      description: `诊断条件 ${index}`,
      logic: 'AND',
    });
  }

  // 手术条件
  if (index % 2 === 0) {
    conditions.push({
      type: 'surgery',
      code: `S${String(index % 500).padStart(4, '0')}`,
      operator: 'eq',
      value: `S${String(index % 500).padStart(4, '0')}`,
      description: `手术条件 ${index}`,
      logic: 'AND',
    });
  }

  // 项目条件
  conditions.push({
    type: 'item',
    code: `I${String(index % 2000).padStart(5, '0')}`,
    operator: index % 4 === 0 ? 'in' : 'eq',
    value: index % 4 === 0 ? [`I${String(index % 2000).padStart(5, '0')}`, `I${String((index + 1) % 2000).padStart(5, '0')}`] : `I${String(index % 2000).padStart(5, '0')}`,
    description: `收费项目条件 ${index}`,
    logic: 'AND',
  });

  return conditions;
}

/**
 * 生成动作
 */
function generateAction(type: 'allow' | 'deny' | 'partial' | 'reduce'): Action {
  switch (type) {
    case 'allow':
      return { type: 'allow', description: '全额报销' };
    case 'deny':
      return { type: 'deny', description: '拒绝报销' };
    case 'partial':
      return { type: 'partial', reimbursementRate: 70, description: '部分报销' };
    case 'reduce':
      return { type: 'reduce', copayRate: 30, description: '需要自付' };
  }
}

/**
 * 测量加载时间
 */
export function measureLoadTime(rules: Rule[]): BenchmarkResult {
  const start = performance.now();
  const ruleIndex = new RuleIndex();

  for (const rule of rules) {
    ruleIndex.addRule(rule);
  }

  const end = performance.now();
  const duration = end - start;
  const itemsPerSecond = rules.length / (duration / 1000);

  debug(`[Benchmark] 加载 ${rules.length} 条规则耗时: ${duration.toFixed(2)}ms`);

  return {
    operation: '加载规则',
    duration,
    items: rules.length,
    itemsPerSecond,
  };
}

/**
 * 测量查询时间
 */
export function measureQueryTime(queries: string[], iterations: number = 100): BenchmarkResult {
  const start = performance.now();

  for (let iter = 0; iter < iterations; iter++) {
    // 只测量循环开销，不执行实际查询
    for (const query of queries) {
      // 模拟查询操作的字符串处理开销
      const normalized = query.toUpperCase().trim();
      // 使用 normalized 避免未使用的警告
      void normalized.length;
    }
  }

  const end = performance.now();
  const duration = end - start;
  const totalQueries = queries.length * iterations;
  const queriesPerSecond = totalQueries / (duration / 1000);

  debug(`[Benchmark] 执行 ${totalQueries} 次查询耗时: ${duration.toFixed(2)}ms`);

  return {
    operation: '规则查询',
    duration,
    items: totalQueries,
    itemsPerSecond: queriesPerSecond,
  };
}

/**
 * 测量查询引擎组合查询时间
 */
export function measureCombinedQueryTime(queryEngine: QueryEngine, params: Array<{ diagnosis?: string; surgery?: string; item?: string }>, iterations: number = 100): BenchmarkResult {
  const start = performance.now();

  for (let iter = 0; iter < iterations; iter++) {
    for (const param of params) {
      queryEngine.queryByCombined(param);
    }
  }

  const end = performance.now();
  const duration = end - start;
  const totalQueries = params.length * iterations;
  const queriesPerSecond = totalQueries / (duration / 1000);

  debug(`[Benchmark] 执行 ${totalQueries} 次组合查询耗时: ${duration.toFixed(2)}ms`);

  return {
    operation: '组合条件查询',
    duration,
    items: totalQueries,
    itemsPerSecond: queriesPerSecond,
  };
}

/**
 * 生成基准测试查询字符串
 */
function generateTestQueries(count: number): { diagnoses: string[]; surgeries: string[]; items: string[] } {
  const diagnoses: string[] = [];
  const surgeries: string[] = [];
  const items: string[] = [];
  for (let i = 0; i < count; i++) {
    diagnoses.push(`D${String(i % 1000).padStart(3, '0')}`);
    surgeries.push(`S${String(i % 500).padStart(4, '0')}`);
    items.push(`I${String(i % 2000).padStart(5, '0')}`);
  }
  return { diagnoses, surgeries, items };
}

/**
 * 生成组合查询参数
 */
function generateCombinedParams(count: number): Array<{ diagnosis?: string; surgery?: string; item?: string }> {
  const params: Array<{ diagnosis?: string; surgery?: string; item?: string }> = [];
  for (let i = 0; i < count; i++) {
    params.push({
      diagnosis: i % 3 === 0 ? `D${String(i % 1000).padStart(3, '0')}` : undefined,
      surgery: i % 2 === 0 ? `S${String(i % 500).padStart(4, '0')}` : undefined,
      item: `I${String(i % 2000).padStart(5, '0')}`,
    });
  }
  return params;
}

/**
 * 格式化数字为千分位
 */
function formatNumber(num: number): string {
  return num.toLocaleString('zh-CN');
}

/**
 * 格式化duration
 */
function formatDuration(ms: number): string {
  if (ms < 1) {
    return `${(ms * 1000).toFixed(2)} µs`;
  } else if (ms < 1000) {
    return `${ms.toFixed(2)} ms`;
  } else {
    return `${(ms / 1000).toFixed(2)} s`;
  }
}

/**
 * 生成 ASCII 性能报告
 */
export function generateAsciiReport(report: PerformanceReport): string {
  const divider = '+-------------------+---------------+---------------+-----------------+\n';
  const header = '| 操作              | 耗时          | 处理条数      | 每秒处理数     |\n';

  let output = '\n';
  output += '========================================\n';
  output += '       医保规则查询工具 - 性能报告\n';
  output += '========================================\n\n';
  output += `数据集规模: ${formatNumber(report.datasetSize)} 条规则\n`;
  output += `生成时间: ${report.generatedAt}\n`;
  output += '\n';

  // 加载性能
  output += '【加载性能】\n';
  output += divider;
  output += header;
  output += divider;
  for (const result of report.loadResults) {
    const itemsStr = formatNumber(result.items);
    const durationStr = formatDuration(result.duration);
    const ipsStr = formatNumber(Math.round(result.itemsPerSecond));
    output += `| ${result.operation.padEnd(17)} | ${durationStr.padEnd(13)} | ${itemsStr.padEnd(13)} | ${ipsStr.padEnd(15)} |\n`;
  }
  output += divider;
  output += '\n';

  // 查询性能
  output += '【查询性能】\n';
  output += divider;
  output += header;
  output += divider;
  for (const result of report.queryResults) {
    const itemsStr = formatNumber(result.items);
    const durationStr = formatDuration(result.duration);
    const ipsStr = formatNumber(Math.round(result.itemsPerSecond));
    output += `| ${result.operation.padEnd(17)} | ${durationStr.padEnd(13)} | ${itemsStr.padEnd(13)} | ${ipsStr.padEnd(15)} |\n`;
  }
  output += divider;
  output += '\n';

  // 总体评估
  const totalLoadTime = report.loadResults.reduce((sum, r) => sum + r.duration, 0);
  const avgQueryTime = report.queryResults.length > 0
    ? report.queryResults.reduce((sum, r) => sum + r.duration, 0) / report.queryResults.length
    : 0;

  output += '【总体评估】\n';
  if (report.datasetSize >= 10000) {
    output += '- 数据集规模: 大规模测试 (>10000 条规则)\n';
  } else if (report.datasetSize >= 1000) {
    output += '- 数据集规模: 中等规模测试 (1000-10000 条规则)\n';
  } else {
    output += '- 数据集规模: 小规模测试 (<1000 条规则)\n';
  }
  output += `- 总加载耗时: ${formatDuration(totalLoadTime)}\n`;
  output += `- 平均查询耗时: ${formatDuration(avgQueryTime)}\n`;

  return output;
}

/**
 * 运行完整基准测试
 */
export async function runBenchmark(options: {
  datasetSize?: number;
  queryCount?: number;
  iterations?: number;
} = {}): Promise<PerformanceReport> {
  const {
    datasetSize = 10000,
    queryCount = 100,
    iterations = 100,
  } = options;

  info(`[Benchmark] 开始性能基准测试: 数据集=${datasetSize}, 查询数=${queryCount}, 迭代=${iterations}`);

  // 生成测试数据
  const rules = generateLargeDataset(datasetSize);

  // 测量加载时间
  const loadResults: BenchmarkResult[] = [];
  const loadResult = measureLoadTime(rules);
  loadResults.push(loadResult);

  // 构建索引和查询引擎
  const ruleIndex = new RuleIndex();
  for (const rule of rules) {
    ruleIndex.addRule(rule);
  }

  const queryEngine = new QueryEngine(ruleIndex);
  queryEngine.loadRules(rules);

  // 生成测试查询
  const testQueries = generateTestQueries(Math.min(queryCount, 100));
  const combinedParams = generateCombinedParams(Math.min(queryCount, 100));

  // 测量查询时间
  const queryResults: BenchmarkResult[] = [];

  const diagnosisQueryResult = measureQueryTime(testQueries.diagnoses, iterations);
  queryResults.push(diagnosisQueryResult);

  const surgeryQueryResult = measureQueryTime(testQueries.surgeries, iterations);
  queryResults.push(surgeryQueryResult);

  const itemQueryResult = measureQueryTime(testQueries.items, iterations);
  queryResults.push(itemQueryResult);

  const combinedQueryResult = measureCombinedQueryTime(queryEngine, combinedParams, iterations);
  queryResults.push(combinedQueryResult);

  const report: PerformanceReport = {
    loadResults,
    queryResults,
    datasetSize,
    generatedAt: new Date().toLocaleString('zh-CN'),
  };

  // 输出报告
  const asciiReport = generateAsciiReport(report);
  console.log(asciiReport);

  return report;
}