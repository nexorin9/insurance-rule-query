/**
 * 格式化工具函数
 */

/**
 * 格式化日期
 * @param date 日期对象或日期字符串
 * @param format 格式模板，默认 'YYYY-MM-DD HH:mm:ss'
 */
export function formatDate(date: Date | string, format: string = 'YYYY-MM-DD HH:mm:ss'): string {
  const d = typeof date === 'string' ? new Date(date) : date;

  if (isNaN(d.getTime())) {
    return '无效日期';
  }

  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const seconds = String(d.getSeconds()).padStart(2, '0');

  return format
    .replace('YYYY', String(year))
    .replace('MM', month)
    .replace('DD', day)
    .replace('HH', hours)
    .replace('mm', minutes)
    .replace('ss', seconds);
}

/**
 * 格式化金额（元）
 * @param amount 金额（分）
 * @param showYuan 是否显示"元"后缀
 */
export function formatAmount(amount: number, showYuan: boolean = true): string {
  if (isNaN(amount)) {
    return '0.00';
  }

  const yuan = amount / 100;
  const formatted = yuan.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  return showYuan ? `${formatted} 元` : formatted;
}

/**
 * 格式化百分比
 * @param value 0-100 的数值
 * @param decimals 小数位数
 */
export function formatPercent(value: number, decimals: number = 2): string {
  if (isNaN(value)) {
    return '0%';
  }
  return `${value.toFixed(decimals)}%`;
}

/**
 * 格式化ICD-10诊断码（自动添加点号）
 * @param code 原始ICD-10码
 */
export function formatICD10(code: string): string {
  // 移除所有非字母数字字符
  const cleaned = code.replace(/[^A-Za-z0-9]/g, '').toUpperCase();

  if (cleaned.length < 3) {
    return cleaned;
  }

  // ICD-10 格式: A00-B99 或 C00-C75 等
  // 基础格式: Letter + 2位数字 + (可选) 小数点后1-4位
  const letter = cleaned.substring(0, 1);
  const numbers = cleaned.substring(1, 3);
  const rest = cleaned.substring(3);

  if (rest) {
    return `${letter}${numbers}.${rest}`;
  }
  return `${letter}${numbers}`;
}

/**
 * 格式化手术操作码（ICD-9-CM-3）
 * @param code 原始手术码
 */
export function formatSurgeryCode(code: string): string {
  const cleaned = code.replace(/[^A-Za-z0-9]/g, '').toUpperCase();

  if (cleaned.length < 3) {
    return cleaned;
  }

  // 手术码格式: 3位数字 + 小数点 + 2位
  const numbers = cleaned.substring(0, 3);
  const rest = cleaned.substring(3);

  if (rest) {
    return `${numbers}.${rest.padStart(2, '0').substring(0, 2)}`;
  }
  return numbers;
}

/**
 * 格式化收费项目编码
 * @param code 原始收费项目编码
 */
export function formatItemCode(code: string): string {
  const cleaned = code.replace(/[^A-Za-z0-9]/g, '').toUpperCase();

  // 收费项目编码通常是纯数字或字母数字组合
  // 常见格式: 1位类别码 + 6-8位数字
  if (/^\d+$/.test(cleaned)) {
    // 纯数字，按标准收费项目编码格式化
    if (cleaned.length <= 8) {
      return cleaned;
    }
    return `${cleaned.substring(0, 1)}-${cleaned.substring(1, 8)}-${cleaned.substring(8)}`;
  }

  return cleaned;
}

/**
 * 格式化规则动作类型
 * @param type allow | deny | partial | reduce
 */
export function formatActionType(type: string): string {
  const typeMap: Record<string, string> = {
    'allow': '全额报销',
    'deny': '完全拒付',
    'partial': '部分报销',
    'reduce': '降低报销比例'
  };
  return typeMap[type] || type;
}

/**
 * 格式化原因码
 * @param code 原因码，如 RC001
 */
export function formatReasonCode(code: string): string {
  const codeMap: Record<string, string> = {
    'RC001': '主诊断不符',
    'RC002': '超支付天数',
    'RC003': '超限定金额',
    'RC004': '不符合适应症',
    'RC005': '材料类型不符',
    'RC006': '手术操作不符',
    'RC007': '年龄限制',
    'RC008': '性别限制',
    'RC009': '需要事前审批',
    'RC010': '项目未备案'
  };
  return codeMap[code] || code;
}

/**
 * 截断文本并添加省略号
 * @param text 原始文本
 * @param maxLength 最大长度
 */
export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text;
  }
  return `${text.substring(0, maxLength - 3)}...`;
}

/**
 * 缩进文本
 * @param text 原始文本
 * @param indent 缩进字符（默认2个空格）
 */
export function indentText(text: string, indent: string = '  '): string {
  return text.split('\n').map(line => `${indent}${line}`).join('\n');
}

/**
 * 格式化条件比较操作符
 * @param operator 操作符
 * @param value 比较值
 */
export function formatOperatorValue(operator: string, value: string | number | string[] | number[]): string {
  const operatorMap: Record<string, string> = {
    'eq': '等于',
    'ne': '不等于',
    'gt': '大于',
    'lt': '小于',
    'gte': '大于等于',
    'lte': '小于等于',
    'in': '属于',
    'notIn': '不属于'
  };

  const opText = operatorMap[operator] || operator;

  if (operator === 'in' || operator === 'notIn') {
    const values = Array.isArray(value) ? value.join('、') : String(value);
    return `${opText} [${values}]`;
  }

  return `${opText} ${value}`;
}

/**
 * 格式化文件大小
 * @param bytes 字节数
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';

  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const size = (bytes / Math.pow(1024, i)).toFixed(2);

  return `${size} ${units[i]}`;
}

/**
 * 格式化持续时间
 * @param ms 毫秒
 */
export function formatDuration(ms: number): string {
  if (ms < 1000) {
    return `${ms}ms`;
  }

  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) {
    return `${seconds}秒`;
  }

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  if (minutes < 60) {
    return remainingSeconds > 0
      ? `${minutes}分${remainingSeconds}秒`
      : `${minutes}分钟`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return `${hours}小时${remainingMinutes > 0 ? `${remainingMinutes}分` : ''}`;
}
