/**
 * 解释引擎单元测试
 */

import { ExplainEngine } from '../src/engine/explainEngine';
import { Rule, QueryResult } from '../src/models/rule';

describe('ExplainEngine', () => {
  let explainEngine: ExplainEngine;

  const createTestRule = (overrides: Partial<Rule> = {}): Rule => ({
    id: 'R001',
    name: '测试规则',
    category: '诊疗项目',
    conditions: [
      { type: 'diagnosis', code: 'A01.0', operator: 'eq', value: 'A01.0', description: '伤寒诊断' }
    ],
    action: { type: 'allow', reimbursementRate: 100, description: '全额报销' },
    reasonCode: 'RC001',
    priority: 50,
    ...overrides
  });

  beforeEach(() => {
    explainEngine = new ExplainEngine();
  });

  describe('traceDecisionPath', () => {
    it('should trace decision path for a rule', () => {
      const rule = createTestRule();
      const path = explainEngine.traceDecisionPath(rule, { diagnosis: 'A01.0' });

      expect(path).toBeDefined();
      expect(path.nodeType).toBe('result');
      expect(path.children).toBeDefined();
      expect(path.children!.length).toBeGreaterThan(0);
    });

    it('should handle rules with multiple conditions', () => {
      const rule = createTestRule({
        conditions: [
          { type: 'diagnosis', code: 'A01.0', operator: 'eq', value: 'A01.0', logic: 'AND' },
          { type: 'age', operator: 'gte', value: 18, description: '年龄>=18' }
        ]
      });

      const path = explainEngine.traceDecisionPath(rule, { diagnosis: 'A01.0' });

      // path.children = [ruleInfo, condition1, condition2, action] = 4 items
      expect(path.children).toHaveLength(4);
    });

    it('should handle diagnosis mismatch', () => {
      const rule = createTestRule();
      const path = explainEngine.traceDecisionPath(rule, { diagnosis: 'Z99.9' });

      expect(path).toBeDefined();
      expect(path.children).toBeDefined();
    });
  });

  describe('buildExplanationReport', () => {
    it('should build explanation report with results', () => {
      const queryParams = { diagnosis: 'A01.0' };
      const results: QueryResult[] = [
        {
          matchedRule: createTestRule({ id: 'R001', name: '规则1' }),
          score: 85,
          hit: true,
          reason: '符合条件'
        },
        {
          matchedRule: createTestRule({ id: 'R002', name: '规则2', action: { type: 'deny' } }),
          score: 60,
          hit: false,
          reason: '不符合条件'
        }
      ];

      const report = explainEngine.buildExplanationReport(queryParams, results);

      expect(report.query.diagnosis).toBe('A01.0');
      expect(report.results).toHaveLength(2);
      expect(report.summary.totalRules).toBe(2);
      expect(report.summary.hitRules).toBe(1);
      expect(report.summary.denyRules).toBe(1);
    });

    it('should calculate summary correctly', () => {
      const results: QueryResult[] = [
        { matchedRule: createTestRule({ action: { type: 'allow', reimbursementRate: 100 } }), score: 80, hit: true },
        { matchedRule: createTestRule({ action: { type: 'partial', reimbursementRate: 80 } }), score: 70, hit: true },
        { matchedRule: createTestRule({ action: { type: 'deny' } }), score: 60, hit: false },
        { matchedRule: createTestRule({ action: { type: 'reduce', copayRate: 30 } }), score: 50, hit: true }
      ];

      const report = explainEngine.buildExplanationReport({ diagnosis: 'A01.0' }, results);

      expect(report.summary.hitRules).toBe(1); // only 'allow' counts as hitRules
      expect(report.summary.denyRules).toBe(1);
      // partialRules includes both 'partial' and 'reduce'
      expect(report.summary.partialRules).toBe(2);
    });
  });

  describe('generateFullDecisionPathText', () => {
    it('should generate formatted decision path text', () => {
      const results: QueryResult[] = [
        {
          matchedRule: createTestRule(),
          score: 85,
          hit: true,
          reason: '符合条件'
        }
      ];

      const text = explainEngine.generateFullDecisionPathText(
        { diagnosis: 'A01.0' },
        results
      );

      expect(text).toContain('医保规则可解释决策报告');
      expect(text).toContain('查询条件');
      expect(text).toContain('A01.0');
      expect(text).toContain('结果汇总');
    });

    it('should handle empty results', () => {
      const text = explainEngine.generateFullDecisionPathText(
        { diagnosis: 'Z99.9' },
        []
      );

      expect(text).toContain('医保规则可解释决策报告');
      expect(text).toContain('共匹配 0 条规则');
    });
  });

  describe('generateSimpleExplanation', () => {
    it('should generate simple text explanation', () => {
      const results: QueryResult[] = [
        { matchedRule: createTestRule({ action: { type: 'allow', reimbursementRate: 100 } }), score: 85, hit: true },
        { matchedRule: createTestRule({ action: { type: 'deny' }, reasonCode: 'RC001' }), score: 60, hit: false }
      ];

      const explanation = explainEngine.generateSimpleExplanation(results);

      expect(explanation).toContain('允许报销');
      expect(explanation).toContain('不符合报销条件');
    });

    it('should handle empty results', () => {
      const explanation = explainEngine.generateSimpleExplanation([]);

      expect(explanation).toBe('未找到匹配的医保规则。');
    });
  });

  describe('generateReasonCode', () => {
    it('should return description for valid reason code', () => {
      const description = explainEngine.generateReasonCode('RC001');

      expect(description).toBe('主诊断限制不符合');
    });

    it('should return unknown for invalid reason code', () => {
      const description = explainEngine.generateReasonCode('RC999');

      expect(description).toContain('未知原因码');
    });

    it('should return unknown for undefined reason code', () => {
      const description = explainEngine.generateReasonCode(undefined);

      expect(description).toBe('未知原因');
    });
  });

  describe('translateCondition', () => {
    it('should translate diagnosis condition', () => {
      const condition = {
        type: 'diagnosis' as const,
        code: 'A01.0',
        operator: 'eq' as const,
        value: 'A01.0'
      };

      const node = explainEngine.translateCondition(condition, { diagnosis: 'A01.0' });

      expect(node.nodeType).toBe('condition');
      expect(node.satisfied).toBe(true);
    });

    it('should translate surgery condition', () => {
      const condition = {
        type: 'surgery' as const,
        code: '001',
        operator: 'eq' as const,
        value: '001'
      };

      const node = explainEngine.translateCondition(condition, { surgery: '001' });

      expect(node.nodeType).toBe('condition');
      expect(node.satisfied).toBe(true);
    });

    it('should mark condition as not satisfied when values mismatch', () => {
      const condition = {
        type: 'diagnosis' as const,
        code: 'A01.0',
        operator: 'eq' as const,
        value: 'A01.0'
      };

      const node = explainEngine.translateCondition(condition, { diagnosis: 'Z99.9' });

      expect(node.nodeType).toBe('condition');
      expect(node.satisfied).toBe(false);
    });
  });
});