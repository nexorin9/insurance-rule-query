/**
 * 工具函数统一导出
 */

// 错误类
export {
  AppError,
  DataLoadError,
  ParseError,
  ValidationError,
  QueryError,
  IndexNotBuiltError,
  FileNotFoundError,
  InvalidCodeFormatError,
  RuleConflictError,
  ConfigError,
  type ValidationErrorDetail
} from './errors';

// CLI 错误类
export {
  CliError,
  ErrorCode,
  createFileNotFoundError,
  createFileReadError,
  createFileParseError,
  createInvalidFormatError,
  createDataValidationError,
  createEmptyDataError,
  createIndexNotBuiltError,
  createInvalidQueryParamsError,
  createNoResultError
} from './cliErrors';

// 格式化工具
export {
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
  formatOperatorValue,
  formatFileSize,
  formatDuration
} from './formatters';

// 校验工具
export {
  validateICD10,
  validateSurgeryCode,
  validateItemCode,
  validateOrganizationCode,
  validateDate,
  validateRuleId,
  validateReasonCode,
  validatePercent,
  validateReimbursementRate,
  validateAmount,
  validateNotEmpty,
  validateRequired,
  validateICDCodes,
  validateFieldType,
  validateEnum,
  validateRuleObject
} from './validators';

// 日志工具
export {
  LogLevel,
  setLogLevel,
  getLogLevel,
  enableFileLogging,
  disableFileLogging,
  debug,
  info,
  warn,
  error,
  success,
  infoTitle,
  divider,
  list,
  tableHeader,
  tableRow,
  progress,
  silent,
  withLevel
} from './logger';

// 数据加载器
export {
  DataLoader,
  loadFromFile,
  loadFromDirectory,
  validateRuleSet,
  type DataLoaderOptions,
  type LoadResult
} from './dataLoader';

// YAML 导出
export {
  YamlExporter,
  exportRulesToYaml,
  exportRuleSetToYaml,
  rulesToYamlString,
  type YamlExporterOptions
} from './yamlExporter';

// 配置管理
export {
  loadConfig,
  tryLoadConfig,
  saveConfig,
  generateDefaultConfig,
  configExists,
  getConfigPathHint,
  validateConfig,
  type AppConfig
} from './config';

// 模糊匹配
export {
  FuzzyMatcher,
  levenshteinDistance,
  type FuzzyMatchResult
} from './fuzzyMatcher';
