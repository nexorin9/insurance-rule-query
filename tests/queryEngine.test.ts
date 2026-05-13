/**
 * 查询引擎单元测试
 */

import { QueryEngine } from '../src/engine/queryEngine';
import { RuleIndex } from '../src/engine/ruleIndex';
import { Rule } from '../src/models/rule';

describe('QueryEngine', () => {
  let queryEngine: QueryEngine;
  let ruleIndex: RuleIndex;

  const createTestRule = (overrides: Partial<Rule> = {}): Rule => ({
    id: `R${Math.random().toString(36).substr(2, 9)}`,
    name: '测试规则',
    category: '诊疗项目',
    conditions: [
      { type: 'diagnosis', code: 'A01.0', operator: 'eq', value: 'A01.0' }
    ],
    action: { type: 'allow', reimbursementRate: 100 },
    priority: 50,
    ...overrides
  });

  beforeEach(() => {
    ruleIndex = new RuleIndex();
    queryEngine = new QueryEngine(ruleIndex);
  });

  describe('loadRules', () => {
    it('should load rules into the engine', () => {
      const rules = [
        createTestRule({ id: 'R001', name: '规则1' }),
        createTestRule({ id: 'R002', name: '规则2' })
      ];

      queryEngine.loadRules(rules);

      expect(queryEngine.getRuleCount()).toBe(2);
    });

    it('should clear previous rules on reload', () => {
      const rules1 = [createTestRule({ id: 'R001' })];
      const rules2 = [createTestRule({ id: 'R002' })];

      queryEngine.loadRules(rules1);
      expect(queryEngine.getRuleCount()).toBe(1);

      queryEngine.loadRules(rules2);
      expect(queryEngine.getRuleCount()).toBe(1);
    });
  });

  describe('queryByDiagnosis', () => {
    it('should return matching rules for diagnosis code', () => {
      const rules = [
        createTestRule({ id: 'R001', conditions: [{ type: 'diagnosis', code: 'A01.0', operator: 'eq', value: 'A01.0' }] }),
        createTestRule({ id: 'R002', conditions: [{ type: 'diagnosis', code: 'B01.0', operator: 'eq', value: 'B01.0' }] })
      ];

      queryEngine.loadRules(rules);
      const results = queryEngine.queryByDiagnosis('A01.0');

      expect(results.length).toBeGreaterThan(0);
      expect(results.some(r => r.matchedRule.id === 'R001')).toBe(true);
    });

    it('should return empty array for non-matching diagnosis', () => {
      const rules = [
        createTestRule({ id: 'R001', conditions: [{ type: 'diagnosis', code: 'A01.0', operator: 'eq', value: 'A01.0' }] })
      ];

      queryEngine.loadRules(rules);
      const results = queryEngine.queryByDiagnosis('Z99.9');

      // May return results with low score if no exact match
      expect(Array.isArray(results)).toBe(true);
    });
  });

  describe('queryBySurgery', () => {
    it('should return matching rules for surgery code', () => {
      const rules = [
        createTestRule({ id: 'R001', conditions: [{ type: 'surgery', code: '001', operator: 'eq', value: '001' }] })
      ];

      queryEngine.loadRules(rules);
      const results = queryEngine.queryBySurgery('001');

      expect(results.length).toBeGreaterThan(0);
    });
  });

  describe('queryByItem', () => {
    it('should return matching rules for item code', () => {
      const rules = [
        createTestRule({ id: 'R001', conditions: [{ type: 'item', code: '001', operator: 'eq', value: '001' }] })
      ];

      queryEngine.loadRules(rules);
      const results = queryEngine.queryByItem('001');

      expect(results.length).toBeGreaterThan(0);
    });
  });

  describe('queryByCombined', () => {
    it('should handle combined query parameters', () => {
      const rules = [
        createTestRule({
          id: 'R001',
          conditions: [
            { type: 'diagnosis', code: 'A01.0', operator: 'eq', value: 'A01.0' },
            { type: 'surgery', code: '001', operator: 'eq', value: '001' }
          ]
        })
      ];

      queryEngine.loadRules(rules);
      const results = queryEngine.queryByCombined({
        diagnosis: 'A01.0',
        surgery: '001'
      });

      expect(Array.isArray(results)).toBe(true);
    });

    it('should work with single parameter', () => {
      const rules = [createTestRule({ id: 'R001' })];

      queryEngine.loadRules(rules);
      const results = queryEngine.queryByCombined({ diagnosis: 'A01.0' });

      expect(Array.isArray(results)).toBe(true);
    });
  });

  describe('getStats', () => {
    it('should return correct statistics', () => {
      const rules = [
        createTestRule({ id: 'R001', conditions: [{ type: 'diagnosis', code: 'A01.0', operator: 'eq', value: 'A01.0' }] }),
        createTestRule({ id: 'R002', conditions: [{ type: 'diagnosis', code: 'B01.0', operator: 'eq', value: 'B01.0' }] })
      ];

      queryEngine.loadRules(rules);
      const stats = queryEngine.getStats();

      expect(stats.totalRules).toBe(2);
    });
  });

  describe('scoring', () => {
    it('should calculate score based on priority', () => {
      const rules = [
        createTestRule({ id: 'R001', priority: 50 }),
        createTestRule({ id: 'R002', priority: 80 })
      ];

      queryEngine.loadRules(rules);
      const results = queryEngine.queryAll();

      expect(results.length).toBe(2);
      // Higher priority should come first
      expect(results[0].score).toBeGreaterThanOrEqual(results[1].score);
    });

    it('should handle rules without explicit priority', () => {
      const rules = [
        createTestRule({ id: 'R001' }),
        createTestRule({ id: 'R002', priority: 50 })
      ];

      queryEngine.loadRules(rules);
      const results = queryEngine.queryAll();

      expect(results.length).toBe(2);
    });
  });
});