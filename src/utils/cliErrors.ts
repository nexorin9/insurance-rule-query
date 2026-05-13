/**
 * 自定义错误类
 * 提供更详细的错误分类和处理建议
 */

/**
 * 错误代码枚举
 */
export enum ErrorCode {
  // 文件相关错误 (1000-1099)
  FILE_NOT_FOUND = 'FILE_NOT_FOUND',
  FILE_READ_ERROR = 'FILE_READ_ERROR',
  FILE_WRITE_ERROR = 'FILE_WRITE_ERROR',
  FILE_PARSE_ERROR = 'FILE_PARSE_ERROR',
  INVALID_FILE_FORMAT = 'INVALID_FILE_FORMAT',

  // 数据相关错误 (2000-2099)
  DATA_LOAD_ERROR = 'DATA_LOAD_ERROR',
  DATA_VALIDATION_ERROR = 'DATA_VALIDATION_ERROR',
  DATA_EMPTY = 'DATA_EMPTY',
  INVALID_RULE_FORMAT = 'INVALID_RULE_FORMAT',

  // 索引相关错误 (3000-3099)
  INDEX_NOT_BUILT = 'INDEX_NOT_BUILT',
  INDEX_CORRUPTED = 'INDEX_CORRUPTED',

  // 查询相关错误 (4000-4099)
  QUERY_ERROR = 'QUERY_ERROR',
  INVALID_QUERY_PARAMS = 'INVALID_QUERY_PARAMS',
  NO_RESULT = 'NO_RESULT',

  // 配置相关错误 (5000-5099)
  CONFIG_NOT_FOUND = 'CONFIG_NOT_FOUND',
  CONFIG_INVALID = 'CONFIG_INVALID',

  // 通用错误 (9000-9099)
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}

/**
 * CLI 错误类
 */
export class CliError extends Error {
  public readonly code: ErrorCode;
  public readonly context: string;
  public readonly suggestion?: string;

  constructor(code: ErrorCode, message: string, context: string = 'CLI', suggestion?: string) {
    super(message);
    this.name = 'CliError';
    this.code = code;
    this.context = context;
    this.suggestion = suggestion;
  }

  toString(): string {
    let result = `[${this.code}] ${this.message}`;
    if (this.suggestion) {
      result += `\n   建议: ${this.suggestion}`;
    }
    return result;
  }
}

/**
 * 文件错误工厂函数
 */
export function createFileNotFoundError(filePath: string, context: string = 'FileSystem'): CliError {
  return new CliError(
    ErrorCode.FILE_NOT_FOUND,
    `文件不存在: ${filePath}`,
    context,
    '请检查文件路径是否正确，或使用 --load 命令先加载数据文件'
  );
}

export function createFileReadError(filePath: string, originalError: Error, context: string = 'FileSystem'): CliError {
  return new CliError(
    ErrorCode.FILE_READ_ERROR,
    `无法读取文件: ${filePath}`,
    context,
    `文件可能正在被其他程序使用或损坏 (${originalError.message})`
  );
}

export function createFileParseError(filePath: string, parseError: Error | unknown, context: string = 'Parser'): CliError {
  const message = parseError instanceof Error ? parseError.message : String(parseError);
  return new CliError(
    ErrorCode.FILE_PARSE_ERROR,
    `无法解析文件: ${filePath}`,
    context,
    `请检查文件格式是否为有效的 JSON/YAML (${message})`
  );
}

export function createInvalidFormatError(expected: string, actual: string, context: string = 'Parser'): CliError {
  return new CliError(
    ErrorCode.INVALID_FILE_FORMAT,
    `不支持的文件格式: ${actual}`,
    context,
    `支持的格式: ${expected}`
  );
}

/**
 * 数据错误工厂函数
 */
export function createDataValidationError(validationErrors: string[], context: string = 'Validator'): CliError {
  const errorSummary = validationErrors.slice(0, 3).join('; ');
  return new CliError(
    ErrorCode.DATA_VALIDATION_ERROR,
    `规则数据校验失败: ${errorSummary}${validationErrors.length > 3 ? ` 等共 ${validationErrors.length} 个错误` : ''}`,
    context,
    '请检查规则文件格式，参考 data/sample-rules.json 查看正确格式'
  );
}

export function createEmptyDataError(context: string = 'DataLoader'): CliError {
  return new CliError(
    ErrorCode.DATA_EMPTY,
    '没有可用的规则数据',
    context,
    '请先使用 load 命令加载规则文件，或确认 data/ 目录下存在有效的规则文件'
  );
}

/**
 * 索引错误工厂函数
 */
export function createIndexNotBuiltError(context: string = 'QueryEngine'): CliError {
  return new CliError(
    ErrorCode.INDEX_NOT_BUILT,
    '规则索引未构建',
    context,
    '请先加载规则数据后再进行查询'
  );
}

/**
 * 查询错误工厂函数
 */
export function createInvalidQueryParamsError(paramName: string, reason: string, context: string = 'Query'): CliError {
  return new CliError(
    ErrorCode.INVALID_QUERY_PARAMS,
    `无效的查询参数 "${paramName}": ${reason}`,
    context,
    '请检查查询参数格式是否正确'
  );
}

export function createNoResultError(query: string, context: string = 'Query'): CliError {
  return new CliError(
    ErrorCode.NO_RESULT,
    `查询未返回任何结果: ${query}`,
    context,
    '请尝试使用 --fuzzy 参数进行模糊匹配'
  );
}