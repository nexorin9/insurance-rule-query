/**
 * 自定义异常类
 */

/**
 * 基础应用异常类
 */
export class AppError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly details?: unknown;

  constructor(message: string, code: string = 'APP_ERROR', statusCode: number = 1, details?: unknown) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * 数据加载异常
 */
export class DataLoadError extends AppError {
  constructor(message: string, filePath?: string, details?: Record<string, unknown>) {
    const detailsWithPath = filePath ? { filePath, ...details } : details;
    super(message, 'DATA_LOAD_ERROR', 2, detailsWithPath);
  }
}

/**
 * 规则解析异常
 */
export class ParseError extends AppError {
  constructor(message: string, line?: number, column?: number, details?: Record<string, unknown>) {
    const detailsWithLocation = (line !== undefined || column !== undefined)
      ? { line, column, ...details }
      : details;
    super(message, 'PARSE_ERROR', 3, detailsWithLocation);
  }
}

/**
 * 验证异常
 */
export class ValidationError extends AppError {
  public readonly errors: ValidationErrorDetail[];

  constructor(message: string, errors: ValidationErrorDetail[] = []) {
    super(message, 'VALIDATION_ERROR', 4, { errors });
    this.errors = errors;
  }
}

export interface ValidationErrorDetail {
  field: string;
  message: string;
  value?: unknown;
}

/**
 * 查询异常
 */
export class QueryError extends AppError {
  constructor(message: string, query?: unknown, details?: Record<string, unknown>) {
    super(message, 'QUERY_ERROR', 5, { query, ...details });
  }
}

/**
 * 索引未构建异常
 */
export class IndexNotBuiltError extends AppError {
  constructor(message: string = '规则索引尚未构建，请先执行 load 命令加载数据') {
    super(message, 'INDEX_NOT_BUILT', 6);
  }
}

/**
 * 文件不存在异常
 */
export class FileNotFoundError extends AppError {
  constructor(filePath: string) {
    super(`文件不存在: ${filePath}`, 'FILE_NOT_FOUND', 7, { filePath });
  }
}

/**
 * 无效编码格式异常
 */
export class InvalidCodeFormatError extends AppError {
  constructor(code: string, codeType: string, details?: Record<string, unknown>) {
    super(`无效的${codeType}编码格式: ${code}`, 'INVALID_CODE_FORMAT', 8, { code, codeType, ...details });
  }
}

/**
 * 规则冲突异常
 */
export class RuleConflictError extends AppError {
  constructor(ruleId1: string, ruleId2: string, reason: string) {
    super(`规则冲突: ${ruleId1} 与 ${ruleId2} 存在矛盾 - ${reason}`, 'RULE_CONFLICT', 9, { ruleId1, ruleId2, reason });
  }
}

/**
 * 配置异常
 */
export class ConfigError extends AppError {
  constructor(message: string, configPath?: string) {
    super(message, 'CONFIG_ERROR', 10, { configPath });
  }
}
