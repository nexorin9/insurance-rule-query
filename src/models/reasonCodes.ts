/**
 * 医保规则原因码标准库
 * 用于标准化规则不匹配的原因，便于统计和问题分类
 */

/**
 * 原因码枚举
 * 格式：RC + 三位数字
 * - RC001-RC099: 诊断相关
 * - RC100-RC199: 手术/操作相关
 * - RC200-RC299: 收费项目相关
 * - RC300-RC399: 人员资质相关
 * - RC400-RC499: 次数/剂量相关
 * - RC500-RC599: 费用标准相关
 * - RC900-RC999: 系统/数据错误
 */
export const ReasonCodes = {
  // ========== 诊断相关 (RC001-RC099) ==========
  /** 主诊断不符 */
  RC001: { code: 'RC001', text: '主诊断不符', category: 'diagnosis' },
  /** 主诊断与手术不匹配 */
  RC002: { code: 'RC002', text: '主诊断与手术操作不匹配', category: 'diagnosis' },
  /** 缺少必要的诊断依据 */
  RC003: { code: 'RC003', text: '缺少必要的诊断依据', category: 'diagnosis' },
  /** 诊断编码不在报销范围内 */
  RC004: { code: 'RC004', text: '诊断编码不在当前医保报销范围内', category: 'diagnosis' },
  /** 诊断已失效/过期 */
  RC005: { code: 'RC005', text: '诊断已失效或不在有效期', category: 'diagnosis' },

  // ========== 手术/操作相关 (RC100-RC199) ==========
  /** 手术操作与诊断不符 */
  RC101: { code: 'RC101', text: '手术操作与诊断不符', category: 'surgery' },
  /** 手术操作不在报销范围 */
  RC102: { code: 'RC102', text: '手术操作不在医保报销范围内', category: 'surgery' },
  /** 手术操作编码不规范 */
  RC103: { code: 'RC103', text: '手术操作编码不规范或已废用', category: 'surgery' },
  /** 重复手术 */
  RC104: { code: 'RC104', text: '短期内重复执行相同手术操作', category: 'surgery' },

  // ========== 收费项目相关 (RC200-RC299) ==========
  /** 收费项目不在目录内 */
  RC201: { code: 'RC201', text: '收费项目不在医保目录内', category: 'item' },
  /** 超出适应症范围 */
  RC202: { code: 'RC202', text: '超出药品/诊疗项目适应症范围', category: 'item' },
  /** 重复收费 */
  RC203: { code: 'RC203', text: '存在重复收费情况', category: 'item' },
  /** 分解收费 */
  RC204: { code: 'RC204', text: '分解收费（应合并的项目单独收取）', category: 'item' },
  /** 超标准收费 */
  RC205: { code: 'RC205', text: '超出医保规定的收费标准', category: 'item' },

  // ========== 人员资质相关 (RC300-RC399) ==========
  /** 医师资质不符 */
  RC301: { code: 'RC301', text: '执行操作的医师资质不符合规定', category: 'person' },
  /** 医疗机构资质不符 */
  RC302: { code: 'RC302', text: '医疗机构不具备相应资质', category: 'person' },

  // ========== 次数/剂量相关 (RC400-RC499) ==========
  /** 超开药量 */
  RC401: { code: 'RC401', text: '超出医保规定单次开药量', category: 'quantity' },
  /** 累计用量超限 */
  RC402: { code: 'RC402', text: '累计用量超过年度或疗程限制', category: 'quantity' },
  /** 重复检验/检查 */
  RC403: { code: 'RC403', text: '短期内重复相同检验/检查项目', category: 'quantity' },

  // ========== 费用标准相关 (RC500-RC599) ==========
  /** 超出医保支付限额 */
  RC501: { code: 'RC501', text: '费用超出医保单次/年度支付限额', category: 'fee' },
  /** 不属于基本医疗范围 */
  RC502: { code: 'RC502', text: '不属于基本医疗保险报销范围', category: 'fee' },
  /** 优先使用同类低价项目 */
  RC503: { code: 'RC503', text: '存在同类低价替代项目', category: 'fee' },

  // ========== 系统/数据错误 (RC900-RC999) ==========
  /** 数据编码缺失 */
  RC901: { code: 'RC901', text: '必要的数据编码缺失', category: 'system' },
  /** 数据格式错误 */
  RC902: { code: 'RC902', text: '数据格式错误，无法解析', category: 'system' },
  /** 规则库版本不匹配 */
  RC903: { code: 'RC903', text: '规则库版本与医保系统不匹配', category: 'system' },
  /** 未知错误 */
  RC999: { code: 'RC999', text: '未知错误，请联系管理员', category: 'system' },
} as const;

/**
 * 原因码类型
 */
export type ReasonCodeType = typeof ReasonCodes[keyof typeof ReasonCodes];

/**
 * 原因码到中文描述的转换函数
 */
export function reasonCodeToText(code: string): string {
  const entry = Object.values(ReasonCodes).find(rc => rc.code === code);
  return entry ? entry.text : `未知原因码: ${code}`;
}

/**
 * 根据分类获取原因码列表
 */
export function getReasonCodesByCategory(category: string): ReasonCodeType[] {
  return Object.values(ReasonCodes).filter(rc => rc.category === category);
}

/**
 * 验证原因码是否有效
 */
export function isValidReasonCode(code: string): boolean {
  return Object.values(ReasonCodes).some(rc => rc.code === code);
}

/**
 * 获取所有原因码
 */
export function getAllReasonCodes(): ReasonCodeType[] {
  return Object.values(ReasonCodes);
}

// ============================================
// 按原因码统计查询结果
// ============================================

/**
 * 按原因码分组的统计数据
 */
export interface ReasonCodeStatistics {
  /** 原因码 */
  code: string;
  /** 原因码中文描述 */
  description: string;
  /** 该原因码关联的规则数量 */
  ruleCount: number;
  /** 该原因码命中的次数 */
  hitCount: number;
  /** 该原因码未命中的次数 */
  missCount: number;
  /** 占比 */
  percentage: number;
}

/**
 * 统计查询结果中各原因码的分布
 */
export function analyzeReasonCodeDistribution(results: Array<{ matchedRule: { reasonCode?: string; action: { type: string } }; hit: boolean }>): ReasonCodeStatistics[] {
  // 按原因码分组
  const codeMap = new Map<string, { hits: number; misses: number }>();

  for (const result of results) {
    const code = result.matchedRule.reasonCode || 'RC999';
    if (!codeMap.has(code)) {
      codeMap.set(code, { hits: 0, misses: 0 });
    }
    const stats = codeMap.get(code)!;
    if (result.hit) {
      stats.hits++;
    } else {
      stats.misses++;
    }
  }

  const total = results.length || 1;
  const statistics: ReasonCodeStatistics[] = [];

  for (const [code, stats] of codeMap.entries()) {
    statistics.push({
      code,
      description: reasonCodeToText(code),
      ruleCount: stats.hits + stats.misses,
      hitCount: stats.hits,
      missCount: stats.misses,
      percentage: Math.round(((stats.hits + stats.misses) / total) * 100),
    });
  }

  // 按占比降序排序
  statistics.sort((a, b) => b.percentage - a.percentage);

  return statistics;
}

/**
 * 格式化原因码统计为可读字符串
 */
export function formatReasonCodeStats(stats: ReasonCodeStatistics[]): string {
  if (stats.length === 0) {
    return '暂无原因码统计信息';
  }

  const lines: string[] = [];
  lines.push('【原因码统计】');
  lines.push('─'.repeat(40));
  lines.push('  原因码      描述                      命中   未命中  占比');

  for (const s of stats) {
    const desc = s.description.padEnd(12);
    lines.push(`  ${s.code}     ${desc}  ${String(s.hitCount).padStart(4)}    ${String(s.missCount).padStart(4)}   ${String(s.percentage).padStart(3)}%`);
  }

  lines.push('─'.repeat(40));
  return lines.join('\n');
}

/**
 * 生成原因码统计摘要
 */
export function generateReasonCodeSummary(results: Array<{ matchedRule: { reasonCode?: string; action: { type: string } }; hit: boolean }>): {
  total: number;
  byCode: ReasonCodeStatistics[];
  mostCommon: ReasonCodeStatistics | null;
  allowCount: number;
  denyCount: number;
  partialCount: number;
} {
  const stats = analyzeReasonCodeDistribution(results);

  return {
    total: results.length,
    byCode: stats,
    mostCommon: stats.length > 0 ? stats[0] : null,
    allowCount: results.filter(r => r.hit && r.matchedRule.action.type === 'allow').length,
    denyCount: results.filter(r => !r.hit || r.matchedRule.action.type === 'deny').length,
    partialCount: results.filter(r => r.matchedRule.action.type === 'partial' || r.matchedRule.action.type === 'reduce').length,
  };
}