/**
 * 医保规则查询引擎 - 纯前端版本 (ES Module)
 * 可在浏览器中直接加载使用
 */

/**
 * 规则索引类 - 为医保规则构建高效索引
 */
export class RuleIndex {
  constructor() {
    /** @type {Map<string, object[]>} 按诊断码索引 */
    this.diagnosisIndex = new Map();
    /** @type {Map<string, object[]>} 按项目码索引 */
    this.itemIndex = new Map();
    /** @type {Map<string, object[]>} 按手术码索引 */
    this.surgeryIndex = new Map();
    /** @type {object[]} 所有规则 */
    this.rules = [];
  }

  /**
   * 加载规则数据
   * @param {object[]} rules 规则数组
   */
  loadRules(rules) {
    this.rules = rules;
    this._buildIndices();
  }

  /**
   * 构建索引
   */
  _buildIndices() {
    this.diagnosisIndex.clear();
    this.itemIndex.clear();
    this.surgeryIndex.clear();

    for (const rule of this.rules) {
      // 按限制诊断索引
      if (rule.zxzd) {
        const diagnoses = rule.zxzd.split(',').map(d => d.trim().toUpperCase());
        for (const diag of diagnoses) {
          const existing = this.diagnosisIndex.get(diag) || [];
          existing.push(rule);
          this.diagnosisIndex.set(diag, existing);
        }
      }

      // 按项目码索引
      if (rule.xmbm) {
        const code = rule.xmbm.toUpperCase();
        const existing = this.itemIndex.get(code) || [];
        existing.push(rule);
        this.itemIndex.set(code, existing);
      }
    }
  }

  /**
   * 按诊断码查询
   * @param {string} code 诊断码
   * @returns {object[]} 匹配的规则
   */
  queryByDiagnosis(code) {
    return this.diagnosisIndex.get(code.toUpperCase()) || [];
  }

  /**
   * 按项目码查询
   * @param {string} code 项目码
   * @returns {object[]} 匹配的规则
   */
  queryByItem(code) {
    return this.itemIndex.get(code.toUpperCase()) || [];
  }

  /**
   * 组合条件查询
   * @param {{ diagnosis?: string, surgery?: string, item?: string }} params 查询参数
   * @returns {object[]} 匹配的规则
   */
  queryByCombined(params) {
    const { diagnosis, surgery, item } = params;
    /** @type {Set<object>} */
    const resultSets = [];

    if (diagnosis) {
      const diagnosisRules = new Set(this.queryByDiagnosis(diagnosis));
      if (diagnosisRules.size > 0) {
        resultSets.push(diagnosisRules);
      }
    }

    if (surgery) {
      const surgeryRules = new Set(this.queryBySurgery(surgery));
      if (surgeryRules.size > 0) {
        resultSets.push(surgeryRules);
      }
    }

    if (item) {
      const itemRules = new Set(this.queryByItem(item));
      if (itemRules.size > 0) {
        resultSets.push(itemRules);
      }
    }

    if (resultSets.length === 0) {
      // 无特定查询条件时，返回所有规则
      return [...this.rules];
    }

    // 返回所有匹配集合的交集
    let intersection = resultSets[0];
    for (let i = 1; i < resultSets.length; i++) {
      intersection = new Set([...intersection].filter(x => resultSets[i].has(x)));
    }

    return Array.from(intersection);
  }

  /**
   * 按手术码查询
   * @param {string} code 手术码
   * @returns {object[]} 匹配的规则
   */
  queryBySurgery(code) {
    // 手术码目前与项目码共用索引
    return this.itemIndex.get(code.toUpperCase()) || [];
  }

  /**
   * 获取索引统计
   * @returns {{ totalRules: number, diagnosisCount: number, itemCount: number }}
   */
  getStats() {
    return {
      totalRules: this.rules.length,
      diagnosisCount: this.diagnosisIndex.size,
      itemCount: this.itemIndex.size,
    };
  }

  /**
   * 序列化索引
   * @returns {string}
   */
  serialize() {
    return JSON.stringify({
      diagnosisIndex: Array.from(this.diagnosisIndex.entries()),
      itemIndex: Array.from(this.itemIndex.entries()),
      surgeryIndex: Array.from(this.surgeryIndex.entries()),
      rules: this.rules,
    });
  }

  /**
   * 反序列化索引
   * @param {string} json
   * @returns {RuleIndex}
   */
  static deserialize(json) {
    const data = JSON.parse(json);
    const index = new RuleIndex();
    index.rules = data.rules || [];
    index.diagnosisIndex = new Map(data.diagnosisIndex || []);
    index.itemIndex = new Map(data.itemIndex || []);
    index.surgeryIndex = new Map(data.surgeryIndex || []);
    return index;
  }
}

/**
 * 查询引擎类
 */
export class QueryEngine {
  /**
   * @param {RuleIndex} ruleIndex
   */
  constructor(ruleIndex) {
    this.ruleIndex = ruleIndex;
  }

  /**
   * 按诊断码查询
   * @param {string} diagnosisCode
   * @returns {object[]}
   */
  queryByDiagnosis(diagnosisCode) {
    return this.ruleIndex.queryByDiagnosis(diagnosisCode);
  }

  /**
   * 按手术码查询
   * @param {string} surgeryCode
   * @returns {object[]}
   */
  queryBySurgery(surgeryCode) {
    return this.ruleIndex.queryBySurgery(surgeryCode);
  }

  /**
   * 按收费项目码查询
   * @param {string} itemCode
   * @returns {object[]}
   */
  queryByItem(itemCode) {
    return this.ruleIndex.queryByItem(itemCode);
  }

  /**
   * 组合条件查询
   * @param {{ diagnosis?: string, surgery?: string, item?: string }} params
   * @returns {object[]}
   */
  queryByCombined(params) {
    return this.ruleIndex.queryByCombined(params);
  }

  /**
   * 获取统计信息
   * @returns {{ totalRules: number, diagnosisCount: number, itemCount: number }}
   */
  getStats() {
    return this.ruleIndex.getStats();
  }
}

/**
 * 创建并初始化查询引擎
 * @param {object[]} rules 规则数据
 * @returns {{ ruleIndex: RuleIndex, queryEngine: QueryEngine }}
 */
export function createQueryEngine(rules) {
  const ruleIndex = new RuleIndex();
  ruleIndex.loadRules(rules);
  const queryEngine = new QueryEngine(ruleIndex);
  return { ruleIndex, queryEngine };
}

// 兼容 CommonJS 环境
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { RuleIndex, QueryEngine, createQueryEngine };
}