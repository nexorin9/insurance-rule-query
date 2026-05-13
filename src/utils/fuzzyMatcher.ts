/**
 * 模糊匹配器 - 使用编辑距离算法提供相似编码建议
 */

import { Rule } from '../models/rule.js';

/**
 * 模糊匹配结果
 */
export interface FuzzyMatchResult {
  code: string;
  name: string;
  distance: number;
  ruleId: string;
}

/**
 * 计算两个字符串的编辑距离（Levenshtein Distance）
 */
export function levenshteinDistance(str1: string, str2: string): number {
  const m = str1.length;
  const n = str2.length;

  // 创建 DP 表
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array.from({ length: n + 1 }, () => 0)
  );

  // 初始化边界
  for (let i = 0; i <= m; i++) {
    dp[i][0] = i;
  }
  for (let j = 0; j <= n; j++) {
    dp[0][j] = j;
  }

  // 填充 DP 表
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (str1[i - 1] === str2[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1];
      } else {
        dp[i][j] = 1 + Math.min(
          dp[i - 1][j],     // 删除
          dp[i][j - 1],     // 插入
          dp[i - 1][j - 1]  // 替换
        );
      }
    }
  }

  return dp[m][n];
}

/**
 * 模糊匹配器类
 * 当用户输入的编码不存在时，提供相似编码建议
 */
export class FuzzyMatcher {
  private rules: Map<string, Rule> = new Map();
  private allCodes: Map<string, { code: string; name: string; ruleId: string }[]> = new Map();

  /**
   * 加载规则集合
   */
  loadRules(rules: Rule[]): void {
    this.rules.clear();
    this.allCodes.clear();

    for (const rule of rules) {
      this.rules.set(rule.id, rule);

      for (const condition of rule.conditions) {
        if (condition.code) {
          this.addCode(condition.type, condition.code, rule.name, rule.id);
        }
        // 也从 value 数组中提取编码
        if (Array.isArray(condition.value)) {
          for (const v of condition.value) {
            this.addCode(condition.type, String(v), rule.name, rule.id);
          }
        }
      }
    }
  }

  /**
   * 添加编码到索引
   */
  private addCode(type: string, code: string, name: string, ruleId: string): void {
    const normalizedCode = code.trim().toUpperCase();
    const key = type;

    if (!this.allCodes.has(key)) {
      this.allCodes.set(key, []);
    }

    const codes = this.allCodes.get(key)!;
    // 避免重复添加
    if (!codes.some(c => c.code === normalizedCode)) {
      codes.push({ code: normalizedCode, name, ruleId });
    }
  }

  /**
   * 查找相似编码
   * @param type 编码类型（diagnosis/surgery/item）
   * @param inputCode 用户输入的编码
   * @param maxDistance 最大编辑距离阈值（默认 3）
   * @param limit 返回结果数量限制（默认 5）
   */
  findSimilarCodes(
    type: string,
    inputCode: string,
    maxDistance: number = 3,
    limit: number = 5
  ): FuzzyMatchResult[] {
    const normalizedInput = inputCode.trim().toUpperCase();
    const codes = this.allCodes.get(type) || [];

    if (codes.length === 0) {
      return [];
    }

    const results: FuzzyMatchResult[] = [];

    for (const { code, name, ruleId } of codes) {
      // 计算编辑距离
      const distance = levenshteinDistance(normalizedInput, code);

      if (distance <= maxDistance && distance > 0) {
        results.push({ code, name, distance, ruleId });
      }
    }

    // 按距离排序
    results.sort((a, b) => a.distance - b.distance);

    return results.slice(0, limit);
  }

  /**
   * 查找所有类型的相似编码
   */
  findSimilarCodesAllTypes(
    inputCode: string,
    maxDistance: number = 3,
    limit: number = 5
  ): FuzzyMatchResult[] {
    const allResults: FuzzyMatchResult[] = [];

    for (const [_type, codes] of this.allCodes.entries()) {
      const normalizedInput = inputCode.trim().toUpperCase();

      for (const { code, name, ruleId } of codes) {
        const distance = levenshteinDistance(normalizedInput, code);

        if (distance <= maxDistance && distance > 0) {
          allResults.push({
            code,
            name,
            distance,
            ruleId,
          });
        }
      }
    }

    allResults.sort((a, b) => a.distance - b.distance);
    return allResults.slice(0, limit);
  }

  /**
   * 检查编码是否精确存在
   */
  codeExists(type: string, code: string): boolean {
    const normalizedCode = code.trim().toUpperCase();
    const codes = this.allCodes.get(type) || [];
    return codes.some(c => c.code === normalizedCode);
  }

  /**
   * 检查编码在任何类型中是否精确存在
   */
  codeExistsAnyType(code: string): boolean {
    const normalizedCode = code.trim().toUpperCase();

    for (const codes of this.allCodes.values()) {
      if (codes.some(c => c.code === normalizedCode)) {
        return true;
      }
    }

    return false;
  }

  /**
   * 获取编码类型列表
   */
  getCodeTypes(): string[] {
    return Array.from(this.allCodes.keys());
  }

  /**
   * 获取指定类型的编码数量
   */
  getCodeCount(type: string): number {
    return this.allCodes.get(type)?.length || 0;
  }
}