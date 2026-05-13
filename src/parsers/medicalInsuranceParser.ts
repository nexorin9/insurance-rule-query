/**
 * 医保目录 JSON 解析器
 * 支持解析国家医保局标准 Excel/JSON 格式，提取报销规则、主限条件、备注等字段
 */

import * as fs from 'fs';
import * as path from 'path';
import { Rule, Condition, Action, RuleSet } from '../models/rule';
import { debug, info, warn } from '../utils/logger.js';

/**
 * 医保目录原始数据结构（根据国家医保局标准格式）
 */
export interface RawMedicalInsuranceItem {
  // 基本信息
  xmbm?: string;        // 项目编码
  xmmc?: string;        // 项目名称
  xmlx?: string;        // 项目类型（诊疗项目/药品/耗材/服务）
  sj?: string;          // 收费等级
  djlx?: string;        // 对应等级
  fylb?: string;        // 费用类别
  sfkcfw?: string;      // 是否重复收费
  sftjba?: string;      // 是否阶梯收费
  sftjbg?: string;      // 阶梯标准
  ypyf?: string;        // 药品用法（药品专用）
  ypjl?: string;        // 药品剂量
  jx?: string;          // 剂型
  gg?: string;          // 规格

  // 医保限制信息
  bxbl?: string;        // 报销比例
  zfbl?: string;        // 自付比例
  zdje?: string;        // 最高限额
  zxzd?: string;        // 专项限制
  sxbj?: string;        // 生效日期
  sxrq?: string;        // 失效日期
  bxlx?: string;        // 报销类型
  bxrq?: string;        // 报销日期
  mzbl?: string;        // 门诊报销
  zybl?: string;        // 住院报销
  yyts?: string;        // 用药天数
  jyts?: string;        // 诊疗天数
  tsxz?: string;        // 特殊限制
  bctsxz?: string;      // 补充特殊限制
  yyzyts?: string;      // 住院天数
  cfts?: string;        // 重复统筹
  zdjcyts?: string;     // 最多使用天数
  zdje_bn?: string;     // 年度最高限额

  // 目录分类
  mlfl?: string;        // 目录分类
  ypxl?: string;        // 药品小类
  ybml?: string;        // 医保目录

  // 备注
  bz?: string;         // 备注
  sm?: string;         // 说明
}

/**
 * 解析器选项
 */
export interface ParserOptions {
  /** 是否自动生成 ID */
  autoGenerateId?: boolean;
  /** 编码前缀映射 */
  codePrefixes?: Record<string, string>;
  /** 默认报销比例 */
  defaultReimbursementRate?: number;
}

/**
 * 医保目录 JSON 解析器
 */
export class MedicalInsuranceParser {
  private options: Required<ParserOptions>;

  constructor(options: ParserOptions = {}) {
    this.options = {
      autoGenerateId: options.autoGenerateId ?? true,
      codePrefixes: options.codePrefixes ?? {
        'diagnosis': 'D',
        'surgery': 'S',
        'item': 'I',
        'drug': 'DR',
        'material': 'M'
      },
      defaultReimbursementRate: options.defaultReimbursementRate ?? 100
    };
  }

  /**
   * 解析 JSON 文件
   */
  parseJson(filePath: string): Rule[] {
    debug(`[MedicalInsuranceParser] 开始解析 JSON 文件: ${filePath}`);

    if (!fs.existsSync(filePath)) {
      warn(`[MedicalInsuranceParser] 文件不存在: ${filePath}`);
      throw new Error(`文件不存在: ${filePath}`);
    }

    const content = fs.readFileSync(filePath, 'utf-8');
    const data = JSON.parse(content);

    const rules = this.parseData(data);
    debug(`[MedicalInsuranceParser] 文件解析完成: ${filePath}, 得到 ${rules.length} 条规则`);
    return rules;
  }

  /**
   * 解析 JSON 数据
   */
  parseData(data: RawMedicalInsuranceItem[] | { data: RawMedicalInsuranceItem[] } | RawMedicalInsuranceItem): Rule[] {
    // 处理单条数据
    if (!Array.isArray(data)) {
      if ('data' in data) {
        return this.parseItems(data.data);
      }
      return this.parseItems([data]);
    }

    return this.parseItems(data);
  }

  /**
   * 解析项目数组
   */
  private parseItems(items: RawMedicalInsuranceItem[]): Rule[] {
    const rules: Rule[] = [];

    for (const item of items) {
      if (!item.xmbm || !item.xmmc) {
        continue; // 跳过无效数据
      }

      const rule = this.mapItemToRule(item);
      rules.push(rule);
    }

    return rules;
  }

  /**
   * 将医保目录项映射为 Rule 模型
   */
  private mapItemToRule(item: RawMedicalInsuranceItem): Rule {
    const conditions: Condition[] = [];
    const action: Action = this.determineAction(item);
    const category = this.determineCategory(item);

    // 主诊断限制（根据专项限制字段）
    if (item.zxzd) {
      conditions.push({
        type: 'diagnosis',
        description: '专项限制',
        operator: 'in',
        value: item.zxzd.split(/[,，]/).map(s => s.trim()).filter(s => s)
      });
    }

    // 特殊限制条件
    if (item.tsxz) {
      conditions.push({
        type: 'special',
        description: '特殊限制',
        operator: 'eq',
        value: item.tsxz
      });
    }

    // 补充特殊限制
    if (item.bctsxz) {
      conditions.push({
        type: 'extra',
        description: '补充限制',
        operator: 'eq',
        value: item.bctsxz
      });
    }

    // 费用类别限制
    if (item.fylb) {
      conditions.push({
        type: 'category',
        description: '费用类别',
        operator: 'eq',
        value: item.fylb
      });
    }

    // 用药天数限制（药品专用）
    if (item.yyts) {
      conditions.push({
        type: 'drugDays',
        description: '用药天数限制',
        operator: 'lte',
        value: parseInt(item.yyts, 10) || 0
      });
    }

    // 住院天数限制
    if (item.yyzyts) {
      conditions.push({
        type: 'hospitalDays',
        description: '住院天数限制',
        operator: 'lte',
        value: parseInt(item.yyzyts, 10) || 0
      });
    }

    // 最多使用天数
    if (item.zdjcyts) {
      conditions.push({
        type: 'maxDays',
        description: '最多使用天数',
        operator: 'lte',
        value: parseInt(item.zdjcyts, 10) || 0
      });
    }

    // 年度最高限额
    if (item.zdje_bn) {
      conditions.push({
        type: 'annualLimit',
        description: '年度最高限额',
        operator: 'lte',
        value: parseFloat(item.zdje_bn) || 0
      });
    }

    // 重复统筹限制
    if (item.cfts) {
      conditions.push({
        type: 'repeatLimit',
        description: '重复统筹限制',
        operator: 'eq',
        value: item.cfts
      });
    }

    const rule: Rule = {
      id: this.options.autoGenerateId ? this.generateRuleId(item) : (item.xmbm || 'UNKNOWN'),
      name: item.xmmc || '未命名规则',
      version: '1.0',
      category: category,
      applicableScope: item.ypxl || item.mlfl || '',
      effectiveDate: item.sxbj || item.bxrq,
      expiryDate: item.sxrq,
      conditions: conditions,
      action: action,
      reasonCode: this.inferReasonCode(item),
      priority: this.calculatePriority(item),
      notes: item.bz || item.sm,
      source: 'medical_insurance_directory',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    return rule;
  }

  /**
   * 生成规则 ID
   */
  private generateRuleId(item: RawMedicalInsuranceItem): string {
    const prefix = this.options.codePrefixes.item || 'I';
    return `${prefix}-${item.xmbm}`;
  }

  /**
   * 确定规则分类
   */
  private determineCategory(item: RawMedicalInsuranceItem): string {
    const xmlx = item.xmlx || '';

    if (item.ypyf || xmlx.includes('药品') || item.ypxl) {
      return '药品';
    }
    if (xmlx.includes('耗材') || item.fylb?.includes('耗材')) {
      return '耗材';
    }
    if (xmlx.includes('诊疗') || xmlx.includes('服务')) {
      return '诊疗项目';
    }
    return '服务';
  }

  /**
   * 确定规则动作（报销行为）
   */
  private determineAction(item: RawMedicalInsuranceItem): Action {
    const bxbl = parseFloat(item.bxbl || '0') || 0;
    const zfbl = parseFloat(item.zfbl || '0') || 0;
    const zdje = parseFloat(item.zdje || '0') || 0;

    // 完全报销
    if (bxbl >= 100) {
      return {
        type: 'allow',
        reimbursementRate: 100,
        copayRate: 0,
        description: '全额报销'
      };
    }

    // 部分报销
    if (bxbl > 0 && bxbl < 100) {
      return {
        type: 'partial',
        reimbursementRate: bxbl,
        copayRate: zfbl || (100 - bxbl),
        fixedCopay: zdje > 0 ? zdje : undefined,
        maxPayment: zdje > 0 ? zdje : undefined,
        description: `按${bxbl}%报销`
      };
    }

    // 自付项目（可能有最高限额）
    if (zfbl > 0 && bxbl === 0) {
      return {
        type: 'reduce',
        reimbursementRate: 0,
        copayRate: zfbl,
        maxPayment: zdje > 0 ? zdje : undefined,
        description: `自付比例${zfbl}%`
      };
    }

    // 完全拒付
    return {
      type: 'deny',
      reimbursementRate: 0,
      copayRate: 100,
      description: '不予报销'
    };
  }

  /**
   * 推断原因码
   */
  private inferReasonCode(item: RawMedicalInsuranceItem): string {
    // 根据限制字段推断原因码
    if (item.tsxz?.includes('限工伤')) {
      return 'RC010'; // 限工伤保险
    }
    if (item.tsxz?.includes('限生育')) {
      return 'RC011'; // 限生育保险
    }
    if (item.zxzd) {
      return 'RC002'; // 主诊断不符
    }
    if (item.yyts || item.yyzyts) {
      return 'RC003'; // 超使用天数
    }
    if (item.zdje_bn) {
      return 'RC004'; // 超年度限额
    }
    if (item.zdje && !item.zdje_bn) {
      return 'RC005'; // 超单次限额
    }
    if (item.cfts) {
      return 'RC006'; // 重复统筹
    }
    if (item.fylb?.includes('自费')) {
      return 'RC007'; // 自费项目
    }
    return 'RC001'; // 默认原因码
  }

  /**
   * 计算规则优先级
   */
  private calculatePriority(item: RawMedicalInsuranceItem): number {
    let priority = 50; // 默认优先级

    // 特殊限制增加优先级
    if (item.tsxz) priority += 10;
    // 专项限制增加优先级
    if (item.zxzd) priority += 20;
    // 有最高限额降低优先级
    if (item.zdje || item.zdje_bn) priority -= 10;
    // 自费项目降低优先级
    if (item.fylb?.includes('自费')) priority -= 20;

    return priority;
  }

  /**
   * 创建规则集合
   */
  createRuleSet(rules: Rule[], metadata: RuleSet['metadata'] = {}): RuleSet {
    return {
      id: `RS-${Date.now()}`,
      name: '医保规则集合',
      version: '1.0',
      description: '从医保目录解析的规则集合',
      rules: rules,
      metadata: {
        region: metadata.region || '全国',
        insuranceType: metadata.insuranceType || '城镇职工',
        year: metadata.year || new Date().getFullYear(),
        publisher: metadata.publisher || '国家医保局'
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  }

  /**
   * 批量解析目录文件
   */
  parseDirectory(dirPath: string): Rule[] {
    info(`[MedicalInsuranceParser] 开始解析目录: ${dirPath}`);

    if (!fs.existsSync(dirPath)) {
      warn(`[MedicalInsuranceParser] 目录不存在: ${dirPath}`);
      throw new Error(`目录不存在: ${dirPath}`);
    }

    const allRules: Rule[] = [];
    const files = fs.readdirSync(dirPath);

    debug(`[MedicalInsuranceParser] 目录中发现 ${files.length} 个文件`);

    for (const file of files) {
      const filePath = path.join(dirPath, file);
      const ext = path.extname(file).toLowerCase();

      if (ext === '.json') {
        try {
          const rules = this.parseJson(filePath);
          allRules.push(...rules);
          debug(`[MedicalInsuranceParser] 文件解析成功: ${file}, 得到 ${rules.length} 条规则`);
        } catch (error) {
          warn(`[MedicalInsuranceParser] 跳过无效文件 ${file}: ${error}`);
        }
      }
    }

    info(`[MedicalInsuranceParser] 目录解析完成: 共 ${allRules.length} 条规则`);
    return allRules;
  }
}

/**
 * 便捷函数：解析 JSON 文件
 */
export function parseMedicalInsuranceJson(filePath: string, options?: ParserOptions): Rule[] {
  const parser = new MedicalInsuranceParser(options);
  return parser.parseJson(filePath);
}

/**
 * 便捷函数：解析目录
 */
export function parseMedicalInsuranceDirectory(dirPath: string, options?: ParserOptions): Rule[] {
  const parser = new MedicalInsuranceParser(options);
  return parser.parseDirectory(dirPath);
}
