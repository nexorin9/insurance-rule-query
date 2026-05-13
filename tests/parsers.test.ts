/**
 * 解析器单元测试
 */

import { MedicalInsuranceParser, parseMedicalInsuranceJson } from '../src/parsers/medicalInsuranceParser';
import { Rule } from '../src/models/rule';

describe('MedicalInsuranceParser', () => {
  let parser: MedicalInsuranceParser;

  beforeEach(() => {
    parser = new MedicalInsuranceParser();
  });

  describe('parseData', () => {
    it('should parse single item', () => {
      const data = {
        xmbm: '001',
        xmmc: '测试项目',
        xmlx: '诊疗项目',
        bxbl: '100',
        zfbl: '0'
      };

      const rules = parser.parseData(data);

      expect(rules).toHaveLength(1);
      expect(rules[0].name).toBe('测试项目');
    });

    it('should parse array of items', () => {
      const data = [
        { xmbm: '001', xmmc: '项目1', xmlx: '诊疗项目' },
        { xmbm: '002', xmmc: '项目2', xmlx: '药品' }
      ];

      const rules = parser.parseData(data);

      expect(rules).toHaveLength(2);
    });

    it('should handle data with data wrapper', () => {
      const data = {
        data: [
          { xmbm: '001', xmmc: '项目1', xmlx: '诊疗项目' }
        ]
      };

      const rules = parser.parseData(data);

      expect(rules).toHaveLength(1);
    });

    it('should skip items without xmbm or xmmc', () => {
      const data = [
        { xmbm: '001', xmmc: '项目1' },
        { xmmc: '缺少编码' },
        { xmbm: '003' },
        { xmbm: '004', xmmc: '项目4' }
      ];

      const rules = parser.parseData(data);

      expect(rules).toHaveLength(2);
    });
  });

  describe('parseJson', () => {
    it('should throw error for non-existent file', () => {
      expect(() => {
        parser.parseJson('/non/existent/file.json');
      }).toThrow('文件不存在');
    });
  });

  describe('action determination', () => {
    it('should create allow action for 100% reimbursement', () => {
      const data = { xmbm: '001', xmmc: 'test', bxbl: '100', zfbl: '0' };

      const rules = parser.parseData(data);

      expect(rules[0].action.type).toBe('allow');
      expect(rules[0].action.reimbursementRate).toBe(100);
    });

    it('should create partial action for partial reimbursement', () => {
      const data = { xmbm: '001', xmmc: 'test', bxbl: '80', zfbl: '20' };

      const rules = parser.parseData(data);

      expect(rules[0].action.type).toBe('partial');
      expect(rules[0].action.reimbursementRate).toBe(80);
      expect(rules[0].action.copayRate).toBe(20);
    });

    it('should create reduce action for self-pay items', () => {
      const data = { xmbm: '001', xmmc: 'test', bxbl: '0', zfbl: '100' };

      const rules = parser.parseData(data);

      expect(rules[0].action.type).toBe('reduce');
    });

    it('should create deny action for zero reimbursement', () => {
      const data = { xmbm: '001', xmmc: 'test', bxbl: '0', zfbl: '0' };

      const rules = parser.parseData(data);

      expect(rules[0].action.type).toBe('deny');
    });
  });

  describe('category determination', () => {
    it('should categorize as 药品 for drug items', () => {
      const data = { xmbm: '001', xmmc: '阿司匹林', xmlx: '药品', ypyf: '口服' };

      const rules = parser.parseData(data);

      expect(rules[0].category).toBe('药品');
    });

    it('should categorize as 耗材 for material items', () => {
      const data = { xmbm: '001', xmmc: '注射器', xmlx: '耗材' };

      const rules = parser.parseData(data);

      expect(rules[0].category).toBe('耗材');
    });

    it('should categorize as 诊疗项目 for diagnosis items', () => {
      const data = { xmbm: '001', xmmc: '检查费', xmlx: '诊疗项目' };

      const rules = parser.parseData(data);

      expect(rules[0].category).toBe('诊疗项目');
    });
  });

  describe('condition extraction', () => {
    it('should extract diagnosis restriction from zxzd', () => {
      const data = {
        xmbm: '001',
        xmmc: 'test',
        zxzd: 'A01.0,B01.0'
      };

      const rules = parser.parseData(data);

      const diagnosisCondition = rules[0].conditions.find(c => c.type === 'diagnosis');
      expect(diagnosisCondition).toBeDefined();
      if (diagnosisCondition) {
        expect(diagnosisCondition.value).toContain('A01.0');
        expect(diagnosisCondition.value).toContain('B01.0');
      }
    });

    it('should extract special restriction from tsxz', () => {
      const data = {
        xmbm: '001',
        xmmc: 'test',
        tsxz: '限工伤'
      };

      const rules = parser.parseData(data);

      const specialCondition = rules[0].conditions.find(c => c.type === 'special');
      expect(specialCondition).toBeDefined();
    });

    it('should extract hospital days limit', () => {
      const data = {
        xmbm: '001',
        xmmc: 'test',
        yyzyts: '30'
      };

      const rules = parser.parseData(data);

      const daysCondition = rules[0].conditions.find(c => c.type === 'hospitalDays');
      expect(daysCondition).toBeDefined();
      if (daysCondition) {
        expect(daysCondition.value).toBe(30);
      }
    });

    it('should extract annual limit', () => {
      const data = {
        xmbm: '001',
        xmmc: 'test',
        zdje_bn: '50000'
      };

      const rules = parser.parseData(data);

      const limitCondition = rules[0].conditions.find(c => c.type === 'annualLimit');
      expect(limitCondition).toBeDefined();
      if (limitCondition) {
        expect(limitCondition.value).toBe(50000);
      }
    });
  });

  describe('reason code inference', () => {
    it('should infer RC010 for 限工伤', () => {
      const data = { xmbm: '001', xmmc: 'test', tsxz: '限工伤' };

      const rules = parser.parseData(data);

      expect(rules[0].reasonCode).toBe('RC010');
    });

    it('should infer RC011 for 限生育', () => {
      const data = { xmbm: '001', xmmc: 'test', tsxz: '限生育' };

      const rules = parser.parseData(data);

      expect(rules[0].reasonCode).toBe('RC011');
    });

    it('should infer RC002 for zxzd', () => {
      const data = { xmbm: '001', xmmc: 'test', zxzd: 'A01.0' };

      const rules = parser.parseData(data);

      expect(rules[0].reasonCode).toBe('RC002');
    });

    it('should default to RC001', () => {
      const data = { xmbm: '001', xmmc: 'test' };

      const rules = parser.parseData(data);

      expect(rules[0].reasonCode).toBe('RC001');
    });
  });

  describe('priority calculation', () => {
    it('should increase priority for special restrictions', () => {
      const data1 = { xmbm: '001', xmmc: 'test' };
      const data2 = { xmbm: '002', xmmc: 'test2', tsxz: '限工伤' };

      const rules = parser.parseData([data1, data2]);

      expect(rules[1].priority).toBeGreaterThan(rules[0].priority!);
    });

    it('should increase priority for diagnosis restrictions', () => {
      const data1 = { xmbm: '001', xmmc: 'test' };
      const data2 = { xmbm: '002', xmmc: 'test2', zxzd: 'A01.0' };

      const rules = parser.parseData([data1, data2]);

      expect(rules[1].priority!).toBeGreaterThan(rules[0].priority!);
    });

    it('should decrease priority for self-pay items', () => {
      const data1 = { xmbm: '001', xmmc: 'test' };
      const data2 = { xmbm: '002', xmmc: 'test2', fylb: '自费' };

      const rules = parser.parseData([data1, data2]);

      expect(rules[1].priority!).toBeLessThan(rules[0].priority!);
    });
  });

  describe('createRuleSet', () => {
    it('should create a rule set with metadata', () => {
      const rules: Rule[] = [
        {
          id: 'R001',
          name: 'test',
          category: 'test',
          conditions: [],
          action: { type: 'allow' }
        }
      ];

      const ruleSet = parser.createRuleSet(rules, {
        region: '北京',
        insuranceType: '城镇职工',
        year: 2024
      });

      expect(ruleSet.id).toBeDefined();
      expect(ruleSet.rules).toHaveLength(1);
      expect(ruleSet.metadata?.region).toBe('北京');
      expect(ruleSet.metadata?.year).toBe(2024);
    });
  });

  describe('parseDirectory', () => {
    it('should throw error for non-existent directory', () => {
      expect(() => {
        parser.parseDirectory('/non/existent/dir');
      }).toThrow('目录不存在');
    });
  });
});