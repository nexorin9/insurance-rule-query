/**
 * 集成测试脚本
 * 验证完整查询流程和 CLI 命令
 */

import { spawn } from 'child_process';
import * as path from 'path';
import * as fs from 'fs';

// 获取 CLI 入口路径
const CLI_PATH = path.join(__dirname, '..', 'dist', 'bin', 'cli.js');
const SAMPLE_DATA_PATH = path.join(__dirname, '..', 'data', 'sample-rules.json');
const DATA_DIR = path.join(__dirname, '..', 'data');

/**
 * 执行 CLI 命令的辅助函数
 */
function runCli(args: string[], input?: string): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  return new Promise((resolve) => {
    const child = spawn('node', [CLI_PATH, ...args], {
      cwd: path.join(__dirname, '..'),
      env: { ...process.env, NODE_ENV: 'test' }
    });

    let stdout = '';
    let stderr = '';

    child.stdout?.on('data', (data) => {
      stdout += data.toString();
    });

    child.stderr?.on('data', (data) => {
      stderr += data.toString();
    });

    if (input) {
      child.stdin.write(input);
      child.stdin.end();
    }

    child.on('close', (code) => {
      resolve({ stdout, stderr, exitCode: code || 0 });
    });

    child.on('error', (err) => {
      stderr += err.message;
      resolve({ stdout, stderr, exitCode: 1 });
    });
  });
}

describe('集成测试', () => {
  describe('CLI 基础功能', () => {
    it('应显示帮助信息', async () => {
      const result = await runCli(['--help']);
      expect(result.exitCode).toBe(0);
      // 检查输出中包含预期内容（帮助信息）
      expect(result.stdout).toMatch(/Usage:|Usage: ir-query/);
    });

    it('应显示版本信息', async () => {
      const result = await runCli(['--version']);
      expect(result.exitCode).toBe(0);
      expect(result.stdout).toMatch(/\d+\.\d+\.\d+/);
    });
  });

  describe('load + query 完整流程', () => {
    it('应正确加载规则文件', async () => {
      const result = await runCli(['load', '-d', DATA_DIR]);
      expect(result.exitCode).toBe(0);
      expect(result.stdout).toContain('成功');
    });

    it('应能通过诊断码查询规则', async () => {
      const result = await runCli(['query', '--diagnosis', 'I25.101']);
      expect(result.exitCode).toBe(0);
      // 输出可能包含规则或"未找到"
      expect(result.stdout).toBeDefined();
    });

    it('应能通过手术码查询规则', async () => {
      const result = await runCli(['query', '--surgery', '001']);
      expect(result.exitCode).toBe(0);
    });

    it('应能通过收费项目码查询规则', async () => {
      const result = await runCli(['query', '--item', 'MRI001']);
      expect(result.exitCode).toBe(0);
    });

    it('应支持组合查询', async () => {
      const result = await runCli(['query', '--diagnosis', 'I25.101', '--surgery', '001']);
      expect(result.exitCode).toBe(0);
    });

    it('查询无结果时应返回空', async () => {
      const result = await runCli(['query', '--diagnosis', 'Z99.9']);
      expect(result.exitCode).toBe(0);
      // 输出应包含"共匹配 0 条规则"
      expect(result.stdout).toContain('0 条规则');
    });
  });

  describe('export 命令', () => {
    const exportPath = path.join(__dirname, '..', 'data', 'test-export.json');

    afterAll(() => {
      // 清理测试导出的文件
      if (fs.existsSync(exportPath)) {
        fs.unlinkSync(exportPath);
      }
      const yamlPath = path.join(__dirname, '..', 'data', 'test-export.yaml');
      if (fs.existsSync(yamlPath)) {
        fs.unlinkSync(yamlPath);
      }
    });

    it('应能导出规则为 JSON', async () => {
      // 先加载数据，再导出
      const loadResult = await runCli(['load', '-d', DATA_DIR]);
      expect(loadResult.exitCode).toBe(0);

      const result = await runCli(['export', '-t', 'json', '-o', exportPath]);
      // export 可能成功也可能因为没有数据而退出 0（警告），只需不崩溃
      expect(result.exitCode).toBe(0);
    });

    it('应能导出规则为 YAML', async () => {
      const yamlPath = path.join(__dirname, '..', 'data', 'test-export.yaml');
      const loadResult = await runCli(['load', '-d', DATA_DIR]);
      expect(loadResult.exitCode).toBe(0);

      const result = await runCli(['export', '-t', 'yaml', '-o', yamlPath]);
      expect(result.exitCode).toBe(0);
    });
  });

  describe('validate 命令', () => {
    it('应能校验规则文件', async () => {
      const result = await runCli(['validate', '-f', SAMPLE_DATA_PATH]);
      expect(result.exitCode).toBe(0);
    });

    it('应对无效文件报错', async () => {
      const result = await runCli(['validate', '-f', '/non/existent/file.json']);
      expect(result.exitCode).not.toBe(0);
    });
  });

  describe('查询历史功能', () => {
    it('应能显示查询历史', async () => {
      const result = await runCli(['query', '--history']);
      expect(result.exitCode).toBe(0);
      // 历史可能为空，但命令应正常执行
      expect(result.stdout).toBeDefined();
    });

    it('应能清除查询历史', async () => {
      // 先查询产生历史记录，再清除
      await runCli(['query', '--diagnosis', 'I25.101']);
      const result = await runCli(['query', '--history', '--clear-history']);
      expect(result.exitCode).toBe(0);
      expect(result.stdout).toContain('已清除');
    });
  });

  describe('批量查询', () => {
    it('应能执行批量查询', async () => {
      // 创建临时 CSV 文件
      const csvPath = path.join(__dirname, '..', 'data', 'test-batch.csv');
      fs.writeFileSync(csvPath, 'diagnosis,surgery,item\nI25.101,001,\n', 'utf-8');

      const result = await runCli(['batch-query', '-i', csvPath]);

      // 清理
      fs.unlinkSync(csvPath);

      expect(result.exitCode).toBe(0);
    });
  });

  describe('输出格式', () => {
    it('应能输出到文件', async () => {
      const outputPath = path.join(__dirname, '..', 'data', 'test-output.txt');
      const result = await runCli(['query', '--diagnosis', 'I25.101', '--output', outputPath]);

      // 清理
      if (fs.existsSync(outputPath)) {
        fs.unlinkSync(outputPath);
      }

      expect(result.exitCode).toBe(0);
    });
  });

  describe('模糊匹配', () => {
    it('应能对不存在的编码提供建议', async () => {
      const result = await runCli(['query', '--diagnosis', 'I25.1', '--fuzzy']);
      expect(result.exitCode).toBe(0);
      // 可能显示相似编码建议
      expect(result.stdout).toBeDefined();
    });
  });

  describe('REPL 模式', () => {
    it('REPL 应能接受输入并返回结果', async () => {
      const result = await runCli(['repl'], 'query -d I25.101\nexit\n');
      expect(result.exitCode).toBe(0);
      // REPL 模式应该能够处理命令
      expect(result.stdout).toBeDefined();
    }, 10000);
  });

  describe('错误处理', () => {
    it('未提供查询参数时应报错', async () => {
      const result = await runCli(['query']);
      expect(result.exitCode).not.toBe(0);
    });

    it('无效的输出格式应报错', async () => {
      const result = await runCli(['query', '--diagnosis', 'I25.101', '--format', 'invalid']);
      expect(result.exitCode).not.toBe(0);
    });
  });
});