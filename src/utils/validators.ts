/**
 * 校验工具函数
 */

import { ValidationError } from './errors';

/**
 * 校验ICD-10诊断码格式
 * ICD-10 格式: Letter + 2位数字 + (可选) 小数点 + 1-4位数字
 * 示例: A01, A01.0, A01.01, A01.01.1
 */
export function validateICD10(code: string): boolean {
  // 移除空格
  const cleaned = code.trim().toUpperCase();

  // ICD-10 基础格式: 1个字母 + 2个数字
  // 可选: 小数点 + 1-4位数字（子类目）
  const icd10Regex = /^[A-Z]\d{2}(\.\d{1,4})?$/;

  if (!icd10Regex.test(cleaned)) {
    return false;
  }

  // 检查数字部分（00-99）
  const numberPart = cleaned.substring(1, 3);
  const num = parseInt(numberPart, 10);
  if (num < 0 || num > 99) {
    return false;
  }

  return true;
}

/**
 * 校验ICD-9-CM-3手术操作码格式
 * 格式: 3位数字 + 小数点 + 2位数字
 * 示例: 001, 001.1, 001.11, 001.00
 */
export function validateSurgeryCode(code: string): boolean {
  const cleaned = code.trim().toUpperCase();

  // ICD-9-CM-3 手术码格式: 3位数字 + 可选 .XX
  const surgeryRegex = /^\d{3}(\.\d{1,2})?$/;

  if (!surgeryRegex.test(cleaned)) {
    return false;
  }

  // 检查数字部分（000-999）
  const numberPart = cleaned.split('.')[0];
  const num = parseInt(numberPart, 10);
  if (num < 0 || num > 999) {
    return false;
  }

  return true;
}

/**
 * 校验医保收费项目编码格式
 * 常见格式: 1位类别码 + 6-10位数字
 * 示例: 1xxxxxx, 2xxxxxx, 3xxxxxx
 */
export function validateItemCode(code: string): boolean {
  const cleaned = code.trim().toUpperCase();

  // 收费项目编码通常是纯数字或字母数字组合
  // 简单验证: 至少3位，由字母或数字组成
  if (cleaned.length < 3) {
    return false;
  }

  // 允许格式: 纯数字 或 字母开头+数字
  const itemCodeRegex = /^[A-Z]?\d+$/;

  return itemCodeRegex.test(cleaned);
}

/**
 * 校验社会信用代码（医疗机构执业许可证号）
 * 格式: 12位数字 或 统一社会信用代码18位
 */
export function validateOrganizationCode(code: string): boolean {
  const cleaned = code.trim();

  // 统一社会信用代码: 18位
  const creditCodeRegex = /^[0-9A-HJ-NPQRTUWXY]{2}\d{6}[0-9A-HJ-NPQRTUWXY]{10}$/;

  // 医疗机构执业许可证号: 12位
  const licenseRegex = /^\d{12}$/;

  return creditCodeRegex.test(cleaned) || licenseRegex.test(cleaned);
}

/**
 * 校验日期格式
 * @param dateStr 日期字符串
 * @param format 预期格式，默认 'YYYY-MM-DD'
 */
export function validateDate(dateStr: string, format: string = 'YYYY-MM-DD'): boolean {
  // 移除空格
  const cleaned = dateStr.trim();

  // 基本格式验证
  if (format === 'YYYY-MM-DD') {
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(cleaned)) {
      return false;
    }

    // 检查日期有效性
    const date = new Date(cleaned);
    if (isNaN(date.getTime())) {
      return false;
    }

    // 验证年月日范围
    const year = date.getFullYear();
    const month = date.getMonth();
    const day = date.getDate();

    return year >= 1900 && year <= 2100 && month >= 0 && month <= 11 && day >= 1;
  }

  // YYYY-MM-DD HH:mm:ss 格式
  if (format === 'YYYY-MM-DD HH:mm:ss') {
    const datetimeRegex = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
    if (!datetimeRegex.test(cleaned)) {
      return false;
    }

    const [datePart, timePart] = cleaned.split(' ');
    const [year, month, day] = datePart.split('-').map(Number);
    const [hour, minute, second] = timePart.split(':').map(Number);

    if (year < 1900 || year > 2100) return false;
    if (month < 1 || month > 12) return false;
    if (day < 1 || day > 31) return false;
    if (hour < 0 || hour > 23) return false;
    if (minute < 0 || minute > 59) return false;
    if (second < 0 || second > 59) return false;

    return true;
  }

  return false;
}

/**
 * 校验规则ID格式
 * 格式: 前缀_序号，如 RULE_001, RC001
 */
export function validateRuleId(id: string): boolean {
  const cleaned = id.trim().toUpperCase();

  // 支持格式: RULE_XXX, RCXXX, RULE-XXX
  const ruleIdRegex = /^[A-Z][A-Z0-9_]{2,20}$/;

  return ruleIdRegex.test(cleaned);
}

/**
 * 校验原因码格式
 * 格式: RC + 3位数字，如 RC001
 */
export function validateReasonCode(code: string): boolean {
  const cleaned = code.trim().toUpperCase();

  const reasonCodeRegex = /^RC\d{3}$/;

  return reasonCodeRegex.test(cleaned);
}

/**
 * 校验百分比值
 * @param value 要校验的值
 * @param allowNegative 是否允许负数
 */
export function validatePercent(value: number, allowNegative: boolean = false): boolean {
  if (typeof value !== 'number' || isNaN(value)) {
    return false;
  }

  if (allowNegative) {
    return value >= -100 && value <= 100;
  }

  return value >= 0 && value <= 100;
}

/**
 * 校验报销比例
 * 报销比例应在 0-100 之间
 */
export function validateReimbursementRate(rate: number): boolean {
  return validatePercent(rate, false);
}

/**
 * 校验金额（分）
 * 金额应为非负整数
 */
export function validateAmount(amount: number): boolean {
  return typeof amount === 'number' && !isNaN(amount) && amount >= 0 && Number.isInteger(amount);
}

/**
 * 通用字符串非空校验
 */
export function validateNotEmpty(value: string, fieldName: string = '字段'): void {
  if (!value || value.trim().length === 0) {
    throw new ValidationError(`${fieldName}不能为空`);
  }
}

/**
 * 通用必填字段校验
 */
export function validateRequired(value: unknown, fieldName: string = '字段'): void {
  if (value === undefined || value === null) {
    throw new ValidationError(`${fieldName}为必填字段`);
  }
}

/**
 * 批量校验ICD-10诊断码
 * @param codes 诊断码数组
 * @returns 无效的诊断码列表
 */
export function validateICDCodes(codes: string[]): { valid: string[]; invalid: Array<{ code: string; reason: string }> } {
  const valid: string[] = [];
  const invalid: Array<{ code: string; reason: string }> = [];

  for (const code of codes) {
    if (validateICD10(code)) {
      valid.push(code);
    } else {
      invalid.push({ code, reason: '无效的ICD-10格式' });
    }
  }

  return { valid, invalid };
}

/**
 * 校验JSON字段类型
 */
export function validateFieldType(value: unknown, expectedType: string, fieldName: string): void {
  const actualType = Array.isArray(value) ? 'array' : typeof value;

  if (actualType !== expectedType) {
    throw new ValidationError(`${fieldName}类型错误，期望${expectedType}，实际${actualType}`);
  }
}

/**
 * 校验枚举值
 */
export function validateEnum<T>(value: T, enumValues: T[], fieldName: string): void {
  if (!enumValues.includes(value)) {
    throw new ValidationError(
      `${fieldName}值不合法，有效值为: ${enumValues.join('、')}`
    );
  }
}

/**
 * 校验规则对象完整性
 */
export function validateRuleObject(rule: Record<string, unknown>): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // 必填字段
  if (!rule.id) errors.push('缺少规则ID (id)');
  if (!rule.name) errors.push('缺少规则名称 (name)');
  if (!rule.category) errors.push('缺少规则分类 (category)');

  // conditions 应该是数组
  if (rule.conditions && !Array.isArray(rule.conditions)) {
    errors.push('conditions 必须是数组');
  }

  // action 应该是对象
  if (rule.action && typeof rule.action !== 'object') {
    errors.push('action 必须是对象');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}
