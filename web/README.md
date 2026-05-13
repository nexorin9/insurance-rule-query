# Web 版本说明

本目录包含医保规则查询工具的纯前端 Web 版本。

## 启动方式

由于浏览器安全策略限制，本版本需要通过 HTTP 服务器访问，不能直接通过 `file://` 协议打开。

### 方式一：使用 Python（推荐）

```bash
# 在本目录下运行
python -m http.server 8080
# 然后访问 http://localhost:8080
```

### 方式二：使用 Node.js

```bash
# 全局安装 http-server
npm install -g http-server
# 在本目录下运行
http-server -p 8080
```

### 方式三：使用 VS Code 的 Live Server 插件

如果你使用 VS Code，可以安装 Live Server 插件，然后右键点击 `index.html` 选择 "Open with Live Server"。

### 方式四：使用 npx

```bash
npx http-server -p 8080
```

## 功能说明

Web 版本功能与 CLI 版本一致，包括：

- 按诊断码（ICD-10）、手术操作码、收费项目码查询
- 查询结果可解释输出
- 历史记录保存在 localStorage
- 结果导出和复制

## 数据加载

Web 版本会自动加载 `data/sample-rules.json` 中的示例数据。