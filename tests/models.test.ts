/**
 * 数据模型单元测试
 */

import { Rule, Condition, Action, RuleSet, QueryResult, ExplanationReport } from '../src/models/rule';

describe('Rule Model', () => {
  describe('Condition', () => {
    it('should create a valid condition with all fields', () => {
      const condition: Condition = {
        type: 'diagnosis',
        code: 'A01.0',
        description: '伤寒',
        operator: 'eq',
        value: 'A01.0',
        logic: 'AND'
      };

      expect(condition.type).toBe('diagnosis');
      expect(condition.code).toBe('A01.0');
      expect(condition.operator).toBe('eq');
    });

    it('should support different operator types', () => {
      const operators: Condition['operator'][] = ['eq', 'ne', 'gt', 'lt', 'gte', 'lte', 'in', 'notIn'];

      operators.forEach(op => {
        const condition: Condition = {
          type: 'diagnosis',
          operator: op,
          value: op === 'in' || op === 'notIn' ? ['A01', 'A02'] : 'A01'
        };
        expect(condition.operator).toBe(op);
      });
    });
  });

  describe('Action', () => {
    it('should create allow action', () => {
      const action: Action = {
        type: 'allow',
        reimbursementRate: 100,
        copayRate: 0,
        description: '全额报销'
      };

      expect(action.type).toBe('allow');
      expect(action.reimbursementRate).toBe(100);
    });

    it('should create partial action', () => {
      const action: Action = {
        type: 'partial',
        reimbursementRate: 80,
        copayRate: 20,
        maxPayment: 50000,
        fixedCopay: 1000
      };

      expect(action.type).toBe('partial');
      expect(action.reimbursementRate).toBe(80);
      expect(action.maxPayment).toBe(50000);
    });

    it('should create deny action', () => {
      const action: Action = {
        type: 'deny',
        description: '完全拒付'
      };

      expect(action.type).toBe('deny');
    });
  });

  describe('Rule', () => {
    it('should create a valid rule', () => {
      const rule: Rule = {
        id: 'R001',
        name: 'test rule',
        version: '1.0',
        category: '诊疗项目',
        conditions: [
          { type: 'diagnosis', code: 'A01.0', operator: 'eq', value: 'A01.0' }
        ],
        action: { type: 'allow', reimbursementRate: 100 },
        reasonCode: 'RC001',
        priority: 50
      };

      expect(rule.id).toBe('R001');
      expect(rule.name).toBe('test rule');
      expect(rule.conditions).toHaveLength(1);
      expect(rule.action.type).toBe('allow');
    });

    it('should create rule with multiple conditions', () => {
      const rule: Rule = {
        id: 'R002',
        name: 'complex rule',
        category: '药品',
        conditions: [
          { type: 'diagnosis', code: 'A01.0', operator: 'eq', value: 'A01.0', logic: 'AND' },
          { type: 'age', operator: 'gte', value: 18 },
          { type: 'gender', operator: 'eq', value: 'M' }
        ],
        action: { type: 'partial', reimbursementRate: 80, copayRate: 20 }
      };

      expect(rule.conditions).toHaveLength(3);
    });
  });

  describe('RuleSet', () => {
    it('should create a valid rule set', () => {
      const ruleSet: RuleSet = {
        id: 'RS001',
        name: 'test ruleset',
        version: '1.0',
        rules: [
          {
            id: 'R001',
            name: 'rule 1',
            category: '诊疗项目',
            conditions: [],
            action: { type: 'allow' }
          }
        ],
        metadata: {
          region: '全国',
          insuranceType: '城镇职工',
          year: 2024,
          publisher: '国家医保局'
        }
      };

      expect(ruleSet.id).toBe('RS001');
      expect(ruleSet.rules).toHaveLength(1);
      expect(ruleSet.metadata?.year).toBe(2024);
    });
  });

  describe('QueryResult', () => {
    it('should create a valid query result', () => {
      const result: QueryResult = {
        matchedRule: {
          id: 'R001',
          name: 'test',
          category: 'test',
          conditions: [],
          action: { type: 'allow' }
        },
        score: 85,
        hit: true,
        reason: '符合报销条件',
        decisionPath: ['step1', 'step2'],
        explanation: 'test explanation'
      };

      expect(result.score).toBe(85);
      expect(result.hit).toBe(true);
    });
  });

  describe('ExplanationReport', () => {
    it('should create a valid explanation report', () => {
      const report: ExplanationReport = {
        query: {
          diagnosis: 'A01.0',
          surgery: undefined,
          item: undefined
        },
        timestamp: '2024-01-01T00:00:00.000Z',
        results: [],
        summary: {
          totalRules: 0,
          hitRules: 0,
          denyRules: 0,
          partialRules: 0
        }
      };

      expect(report.query.diagnosis).toBe('A01.0');
      expect(report.summary.totalRules).toBe(0);
    });
  });
});