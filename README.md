# 医保规则可解释查询工具

面向医保窗口人员和导医的可解释查询工具：输入患者诊断码、手术操作码或收费项目码，快速查出该条目在医保报销中的命中/拒绝路径，并给出通俗中文解释。解决窗口人员被患者追问「为什么不能报」时无法即时回答的痛点。

## 功能特性

- **多维度查询**：支持诊断码（ICD-10）、手术操作码、收费项目码查询
- **可解释输出**：将规则命中路径翻译成窗口人员能看懂的中文说明
- **原因码体系**：标准化原因码（RC001-RC099），便于统计和分类
- **交互式 REPL**：窗口人员可逐条输入，即时得到解释
- **批量查询**：支持 CSV 文件批量查询，输出汇总报告
- **模糊匹配**：输入编码不存在时，提供相似编码建议
- **多格式导出**：支持 JSON、YAML 格式导出

## 技术栈

- Node.js + TypeScript
- Commander（CLI 框架）
- Chalk（彩色输出）
- AJV（JSON Schema 校验）
- YAML（配置文件）
- Inquirer（交互式提示）

## 安装

```bash
npm install
npm run build
```

## 使用方法

### 查询命令

```bash
# 按诊断码查询
npm run start -- query -d "J18.900"

# 按手术码查询
npm run start -- query -s "36.1"

# 按收费项目码查询
npm run start -- query -i "001"

# 组合查询
npm run start -- query -d "J18.900" -s "36.1"

# 输出到文件
npm run start -- query -d "J18.900" -o result.txt

# 指定输出格式
npm run start -- query -d "J18.900" -f json
```

### 交互式 REPL 模式

```bash
npm run start -- repl
```

### 批量查询

```bash
npm run start -- batch-query -i queries.csv -o report.html
```

### 加载数据

```bash
npm run start -- load -f data/sample-rules.json
npm run start -- load -d data/
```

### 导出规则

```bash
npm run start -- export -f rules.yaml
```

### 数据校验

```bash
npm run start -- validate -f data/sample-rules.json
```

## 数据格式

医保规则采用 JSON 格式存储：

```json
{
  "code": "001",
  "type": "diagnosis",
  "name": "肺炎",
  "reimbursement": "partial",
  "conditions": [
    {
      "field": "age",
      "operator": ">=",
      "value": 18
    }
  ],
  "reasonCode": "RC001",
  "description": "限成人肺炎报销"
}
```

## 配置

支持配置文件 `config.json`，搜索路径：
1. 用户主目录 `~/.insurance-rule-query.json`
2. 当前目录 `./config.json`

## 命令行选项

- `-V, --version`：显示版本号
- `-h, --help`：显示帮助信息
- `--verbose`：显示详细调试信息
- `--silent`：静默模式，不输出日志

---

## 常见问题

### Q: 查询结果为空怎么办？
A: 请检查输入的编码格式是否正确。本工具支持 ICD-10 诊断码（如 J18.900）、手术操作码（如 36.1）和收费项目码（如 001）。可使用 `--fuzzy` 参数开启模糊匹配，系统会推荐相似编码。

### Q: 如何加载自己的医保规则数据？
A: 使用 `load` 命令加载 JSON 或 YAML 格式的规则文件：
```bash
npm run start -- load -f my-rules.json
npm run start -- load -d ./rules/
```

### Q: 批量查询的 CSV 文件格式是什么？
A: CSV 文件应包含以下列（至少有一列）：
- `diagnosis`：诊断码
- `surgery`：手术操作码
- `item`：收费项目码

示例：
```csv
diagnosis,surgery,item
J18.900,,001
,I50.000,002
J20.900,36.1,
```

### Q: 规则数据支持哪些格式？
A: 目前支持 JSON 和 YAML 两种格式。JSON 格式适合程序读取，YAML 格式适合人类阅读和版本管理。

### Q: 如何查看查询历史？
A: 每次查询后会自动保存到 `logs/query-history.jsonl`。使用 `--history` 参数可查看最近查询：
```bash
npm run start -- query --history
```

### Q: 配置文件放在哪里？
A: 配置文件 `config.json` 按以下顺序查找：
1. 用户主目录：`~/.insurance-rule-query.json`
2. 当前目录：`./config.json`
3. 使用 `--config` 参数指定路径

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
