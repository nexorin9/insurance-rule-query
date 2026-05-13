# Insurance Rule Explainable Query Tool

An explainable query tool for insurance window staff and guides: input patient diagnosis codes, surgical procedure codes, or billing item codes to quickly find the hit/reject path for that entry in medical insurance reimbursement, with plain Chinese explanations. Solves the pain point where window staff cannot immediately answer when patients ask "Why can't this be reimbursed?"

## Features

- **Multi-dimensional Query**: Supports diagnosis code (ICD-10), surgical procedure code, and billing item code queries
- **Explainable Output**: Translates rule matching paths into Chinese explanations that window staff can understand
- **Reason Code System**: Standardized reason codes (RC001-RC099) for easy statistics and classification
- **Interactive REPL**: Window staff can input queries line by line and get immediate explanations
- **Batch Query**: Supports CSV file batch queries and generates summary reports
- **Fuzzy Matching**: When an input code doesn't exist, provides similar code suggestions
- **Multi-format Export**: Supports JSON and YAML format export

## Tech Stack

- Node.js + TypeScript
- Commander (CLI framework)
- Chalk (colored output)
- AJV (JSON Schema validation)
- YAML (configuration files)
- Inquirer (interactive prompts)

## Installation

```bash
npm install
npm run build
```

## Usage

### Query Command

```bash
# Query by diagnosis code
npm run start -- query -d "J18.900"

# Query by surgery code
npm run start -- query -s "36.1"

# Query by billing item code
npm run start -- query -i "001"

# Combined query
npm run start -- query -d "J18.900" -s "36.1"

# Output to file
npm run start -- query -d "J18.900" -o result.txt

# Specify output format
npm run start -- query -d "J18.900" -f json
```

### Interactive REPL Mode

```bash
npm run start -- repl
```

### Batch Query

```bash
npm run start -- batch-query -i queries.csv -o report.html
```

### Load Data

```bash
npm run start -- load -f data/sample-rules.json
npm run start -- load -d data/
```

### Export Rules

```bash
npm run start -- export -f rules.yaml
```

### Data Validation

```bash
npm run start -- validate -f data/sample-rules.json
```

## Data Format

Medical insurance rules are stored in JSON format:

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

## Configuration

Supports configuration file `config.json`, searched in order:
1. User home directory `~/.insurance-rule-query.json`
2. Current directory `./config.json`

## Command Options

- `-V, --version`: Display version number
- `-h, --help`: Display help information
- `--verbose`: Display detailed debug information
- `--silent`: Silent mode, no log output

---

## FAQ

### Q: What to do if query results are empty?
A: Please check if the input code format is correct. This tool supports ICD-10 diagnosis codes (e.g., J18.900), surgical procedure codes (e.g., 36.1), and billing item codes (e.g., 001). You can use the `--fuzzy` parameter to enable fuzzy matching, and the system will recommend similar codes.

### Q: How to load my own medical insurance rule data?
A: Use the `load` command to load rule files in JSON or YAML format:
```bash
npm run start -- load -f my-rules.json
npm run start -- load -d ./rules/
```

### Q: What is the CSV file format for batch queries?
A: The CSV file should contain the following columns (at least one):
- `diagnosis`: Diagnosis code
- `surgery`: Surgical procedure code
- `item`: Billing item code

Example:
```csv
diagnosis,surgery,item
J18.900,,001
,I50.000,002
J20.900,36.1,
```

### Q: What formats do rule data support?
A: Currently supports JSON and YAML formats. JSON format is suitable for program reading, while YAML format is suitable for human reading and version control.

### Q: How to view query history?
A: After each query, it is automatically saved to `logs/query-history.jsonl`. Use the `--history` parameter to view recent queries:
```bash
npm run start -- query --history
```

### Q: Where should the configuration file be placed?
A: The configuration file `config.json` is searched in the following order:
1. User home directory: `~/.insurance-rule-query.json`
2. Current directory: `./config.json`
3. Use `--config` parameter to specify a path