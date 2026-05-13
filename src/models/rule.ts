/**
 * 医保规则基础数据模型
 */

/**
 * 规则条件 - 定义规则触发的前置条件
 */
export interface Condition {
  /** 条件类型：diagnosis | surgery | item | age | gender | etc. */
  type: string;
  /** 条件编码（如 ICD-10 诊断码） */
  code?: string;
  /** 条件描述 */
  description?: string;
  /** 比较操作符：eq | ne | gt | lt | gte | lte | in | notIn */
  operator: 'eq' | 'ne' | 'gt' | 'lt' | 'gte' | 'lte' | 'in' | 'notIn';
  /** 比较值 */
  value: string | number | string[] | number[];
  /** 条件之间的逻辑关系（与下一个条件） */
  logic?: 'AND' | 'OR';
}

/**
 * 规则动作 - 定义规则触发后的执行动作
 */
export interface Action {
  /** 动作类型：allow | deny | partial | reduce */
  type: 'allow' | 'deny' | 'partial' | 'reduce';
  /** 报销比例（0-100） */
  reimbursementRate?: number;
  /** 自付比例（0-100） */
  copayRate?: number;
  /** 固定自付金额 */
  fixedCopay?: number;
  /** 单次最大支付金额 */
  maxPayment?: number;
  /** 动作描述 */
  description?: string;
}

/**
 * 单条医保规则
 */
export interface Rule {
  /** 规则唯一标识 */
  id: string;
  /** 规则名称 */
  name: string;
  /** 规则版本 */
  version?: string;
  /** 规则分类：诊疗项目 | 药品 | 耗材 | 服务 */
  category: string;
  /** 适用疾病范围描述 */
  applicableScope?: string;
  /** 规则生效日期 */
  effectiveDate?: string;
  /** 规则失效日期 */
  expiryDate?: string;
  /** 规则条件数组（所有条件都满足时触发） */
  conditions: Condition[];
  /** 规则动作 */
  action: Action;
  /** 原因码（如 RC001 表示主诊断不符） */
  reasonCode?: string;
  /** 规则优先级（数值越大优先级越高） */
  priority?: number;
  /** 规则备注 */
  notes?: string;
  /** 数据来源 */
  source?: string;
  /** 创建时间 */
  createdAt?: string;
  /** 更新时间 */
  updatedAt?: string;
}

/**
 * 规则集合 - 用于组织多条相关规则
 */
export interface RuleSet {
  /** 规则集合ID */
  id: string;
  /** 规则集合名称 */
  name: string;
  /** 规则集合版本 */
  version: string;
  /** 规则描述 */
  description?: string;
  /** 规则数组 */
  rules: Rule[];
  /** 元数据 */
  metadata?: {
    region?: string;        // 适用地区
    insuranceType?: string; // 医保类型（城镇职工/城乡居民）
    year?: number;          // 政策年度
    publisher?: string;      // 发布机构
  };
  /** 创建时间 */
  createdAt?: string;
  /** 更新时间 */
  updatedAt?: string;
}

/**
 * 查询结果 - 查询引擎返回的结果
 */
export interface QueryResult {
  /** 匹配的规则 */
  matchedRule: Rule;
  /** 匹配得分（0-100） */
  score: number;
  /** 是否命中 */
  hit: boolean;
  /** 命中原因 */
  reason?: string;
  /** 决策路径描述 */
  decisionPath?: string[];
  /** 详细解释 */
  explanation?: string;
}

/**
 * 解释报告 - 可解释引擎输出的报告结构
 */
export interface ExplanationReport {
  /** 查询条件 */
  query: {
    diagnosis?: string;
    surgery?: string;
    item?: string;
  };
  /** 查询时间 */
  timestamp: string;
  /** 结果列表 */
  results: QueryResult[];
  /** 汇总信息 */
  summary: {
    totalRules: number;
    hitRules: number;
    denyRules: number;
    partialRules: number;
    totalReimbursement?: number;
  };
  /** 完整的决策路径 */
  fullDecisionPath?: string;
}