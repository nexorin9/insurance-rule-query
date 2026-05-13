/**
 * 工具函数单元测试
 */

import {
  validateICD10,
  validateSurgeryCode,
  validateItemCode,
  validateDate,
  validateRuleId,
  validateReasonCode,
  validatePercent,
  validateReimbursementRate,
  validateAmount
} from '../src/utils/validators';

import {
  formatDate,
  formatAmount,
  formatPercent,
  formatICD10,
  formatSurgeryCode,
  formatItemCode,
  formatActionType,
  formatReasonCode,
  truncateText,
  indentText,
  formatDuration
} from '../src/utils/formatters';

describe('Validators', () => {
  describe('validateICD10', () => {
    it('should validate correct ICD-10 codes', () => {
      expect(validateICD10('A01')).toBe(true);
      expect(validateICD10('A01.0')).toBe(true);
      expect(validateICD10('A01.01')).toBe(true);
      expect(validateICD10('B02.123')).toBe(true);
    });

    it('should reject invalid ICD-10 codes', () => {
      expect(validateICD10('123')).toBe(false);
      expect(validateICD10('A0')).toBe(false); // too short
      expect(validateICD10('A01.01.01.01')).toBe(false); // too many sublevels
      // A99 is actually valid since 99 is within 0-99 range
    });

    it('should be case insensitive', () => {
      expect(validateICD10('a01')).toBe(true);
      expect(validateICD10('B02.1')).toBe(true);
    });
  });

  describe('validateSurgeryCode', () => {
    it('should validate correct surgery codes', () => {
      expect(validateSurgeryCode('001')).toBe(true);
      expect(validateSurgeryCode('123')).toBe(true);
      expect(validateSurgeryCode('999')).toBe(true);
      expect(validateSurgeryCode('001.1')).toBe(true);
      expect(validateSurgeryCode('123.99')).toBe(true);
    });

    it('should reject invalid surgery codes', () => {
      expect(validateSurgeryCode('0001')).toBe(false);
      expect(validateSurgeryCode('12')).toBe(false);
      expect(validateSurgeryCode('A01')).toBe(false);
    });
  });

  describe('validateItemCode', () => {
    it('should validate correct item codes', () => {
      expect(validateItemCode('123')).toBe(true);
      expect(validateItemCode('1234567')).toBe(true);
      expect(validateItemCode('A123456')).toBe(true);
    });

    it('should reject invalid item codes', () => {
      expect(validateItemCode('12')).toBe(false);
      expect(validateItemCode('')).toBe(false);
    });
  });

  describe('validateDate', () => {
    it('should validate correct date format', () => {
      expect(validateDate('2024-01-01')).toBe(true);
      expect(validateDate('2024-12-31')).toBe(true);
    });

    it('should reject invalid date format', () => {
      expect(validateDate('2024-1-1')).toBe(false);
      expect(validateDate('24-01-01')).toBe(false);
      expect(validateDate('2024/01/01')).toBe(false);
    });

    it('should reject invalid dates', () => {
      expect(validateDate('2024-13-01')).toBe(false);
      expect(validateDate('2024-00-01')).toBe(false);
    });
  });

  describe('validateRuleId', () => {
    it('should validate correct rule IDs', () => {
      expect(validateRuleId('R001')).toBe(true);
      expect(validateRuleId('RULE_001')).toBe(true);
      expect(validateRuleId('RC001')).toBe(true);
    });

    it('should reject invalid rule IDs', () => {
      expect(validateRuleId('R')).toBe(false); // too short
      expect(validateRuleId('1R001')).toBe(false); // starts with number
      expect(validateRuleId('')).toBe(false); // empty
    });
  });

  describe('validateReasonCode', () => {
    it('should validate correct reason codes', () => {
      expect(validateReasonCode('RC001')).toBe(true);
      expect(validateReasonCode('RC099')).toBe(true);
      expect(validateReasonCode('RC999')).toBe(true);
    });

    it('should reject invalid reason codes', () => {
      expect(validateReasonCode('RC01')).toBe(false); // too short
      expect(validateReasonCode('RC0011')).toBe(false); // too long
    });

    it('should be case insensitive (uppercase normalization)', () => {
      expect(validateReasonCode('rc001')).toBe(true); // becomes RC001 after toUpperCase
    });
  });

  describe('validatePercent', () => {
    it('should validate correct percentages', () => {
      expect(validatePercent(0)).toBe(true);
      expect(validatePercent(50)).toBe(true);
      expect(validatePercent(100)).toBe(true);
    });

    it('should reject out of range values', () => {
      expect(validatePercent(-1)).toBe(false);
      expect(validatePercent(101)).toBe(false);
    });

    it('should allow negative when specified', () => {
      expect(validatePercent(-50, true)).toBe(true);
      expect(validatePercent(-150, true)).toBe(false);
    });
  });

  describe('validateReimbursementRate', () => {
    it('should validate correct rates', () => {
      expect(validateReimbursementRate(0)).toBe(true);
      expect(validateReimbursementRate(80)).toBe(true);
      expect(validateReimbursementRate(100)).toBe(true);
    });

    it('should reject invalid rates', () => {
      expect(validateReimbursementRate(-1)).toBe(false);
      expect(validateReimbursementRate(101)).toBe(false);
    });
  });

  describe('validateAmount', () => {
    it('should validate correct amounts', () => {
      expect(validateAmount(0)).toBe(true);
      expect(validateAmount(100)).toBe(true);
      expect(validateAmount(999999)).toBe(true);
    });

    it('should reject invalid amounts', () => {
      expect(validateAmount(-1)).toBe(false);
      expect(validateAmount(1.5)).toBe(false);
      expect(validateAmount(NaN)).toBe(false);
    });
  });
});

describe('Formatters', () => {
  describe('formatDate', () => {
    it('should format date correctly', () => {
      const date = new Date('2024-01-15T10:30:45');
      expect(formatDate(date)).toBe('2024-01-15 10:30:45');
    });

    it('should format with custom format', () => {
      const date = new Date('2024-01-15');
      expect(formatDate(date, 'YYYY-MM-DD')).toBe('2024-01-15');
    });

    it('should handle date string input', () => {
      const result = formatDate('2024-01-15');
      expect(result).toMatch(/^2024-01-15/); // date part should match
    });

    it('should return invalid date for invalid input', () => {
      expect(formatDate('invalid')).toBe('无效日期');
    });
  });

  describe('formatAmount', () => {
    it('should format amount in fen to yuan with separator', () => {
      expect(formatAmount(10000)).toBe('100.00 元');
      expect(formatAmount(1234567)).toBe('12,345.67 元');
    });

    it('should format without yuan suffix when specified', () => {
      expect(formatAmount(10000, false)).toBe('100.00');
    });
  });

  describe('formatPercent', () => {
    it('should format percentage', () => {
      expect(formatPercent(50)).toBe('50.00%');
      expect(formatPercent(33.333, 1)).toBe('33.3%');
    });

    it('should return 0% for NaN', () => {
      expect(formatPercent(NaN)).toBe('0%');
    });
  });

  describe('formatICD10', () => {
    it('should format ICD-10 code', () => {
      expect(formatICD10('A01')).toBe('A01');
      expect(formatICD10('A0101')).toBe('A01.01');
      expect(formatICD10('a0101234')).toBe('A01.01234');
    });

    it('should handle short codes', () => {
      expect(formatICD10('A1')).toBe('A1');
    });
  });

  describe('formatSurgeryCode', () => {
    it('should format surgery code', () => {
      expect(formatSurgeryCode('001')).toBe('001');
      expect(formatSurgeryCode('0012')).toBe('001.02'); // pads to 2 digits
      expect(formatSurgeryCode('12345')).toBe('123.45');
    });
  });

  describe('formatItemCode', () => {
    it('should format long numeric item codes', () => {
      // Implementation: for >8 char codes, splits as X-XXXXXXX-XX
      expect(formatItemCode('123456789')).toBe('1-2345678-9');
    });

    it('should keep short codes as-is', () => {
      expect(formatItemCode('123')).toBe('123');
      expect(formatItemCode('12345678')).toBe('12345678');
    });

    it('should handle alphanumeric codes', () => {
      expect(formatItemCode('A123456')).toBe('A123456');
    });
  });

  describe('formatActionType', () => {
    it('should format action types', () => {
      expect(formatActionType('allow')).toBe('全额报销');
      expect(formatActionType('deny')).toBe('完全拒付');
      expect(formatActionType('partial')).toBe('部分报销');
      expect(formatActionType('reduce')).toBe('降低报销比例');
    });
  });

  describe('formatReasonCode', () => {
    it('should format known reason codes', () => {
      expect(formatReasonCode('RC001')).toBe('主诊断不符');
      expect(formatReasonCode('RC002')).toBe('超支付天数');
    });

    it('should return original code for unknown reason codes', () => {
      expect(formatReasonCode('RC999')).toBe('RC999');
    });
  });

  describe('truncateText', () => {
    it('should truncate long text', () => {
      expect(truncateText('Hello World', 8)).toBe('Hello...');
    });

    it('should not truncate short text', () => {
      expect(truncateText('Hi', 10)).toBe('Hi');
    });
  });

  describe('indentText', () => {
    it('should indent text with default indent', () => {
      expect(indentText('line1\nline2')).toBe('  line1\n  line2');
    });

    it('should indent with custom indent', () => {
      expect(indentText('line1\nline2', '\t')).toBe('\tline1\n\tline2');
    });
  });

  describe('formatDuration', () => {
    it('should format duration in milliseconds', () => {
      expect(formatDuration(100)).toBe('100ms');
      expect(formatDuration(1000)).toBe('1秒');
      expect(formatDuration(60000)).toBe('1分钟');
      expect(formatDuration(90000)).toBe('1分30秒');
      expect(formatDuration(3600000)).toBe('1小时');
      expect(formatDuration(3660000)).toBe('1小时1分');
    });
  });
});