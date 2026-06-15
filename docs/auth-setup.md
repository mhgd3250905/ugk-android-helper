# 配置 AI Provider（让真 Agent 规划可用）

TUI 默认用 pi-coding-agent 的真 Agent 来读需求、生成动作链。Agent 需要一个 AI provider 的认证。
配好后，TUI 启动时会自动读取，无需改代码。

> 不想配 Agent？也可以用 `npm run tui:local`（`--no-agent`），用确定性规划器，不需要任何 key。

## 方式一：交互式登录（推荐，最简单）

```cmd
npm run login
```

这会启动 pi 的交互界面。输入 `/login`，然后选一个 provider：

- **Claude Pro/Max**（Anthropic 订阅）
- **ChatGPT Plus/Pro（Codex）**（OpenAI 订阅）
- **GitHub Copilot**

凭据自动写入 `~/.pi/agent/auth.json`（权限 0600），TUI 启动时自动读取。

## 方式二：API Key（环境变量）

如果你有某个 provider 的 API key，设环境变量后直接启动 TUI：

```cmd
:: Anthropic (Claude)
set ANTHROPIC_API_KEY=sk-ant-你的key
npm run tui

:: OpenAI
set OPENAI_API_KEY=sk-你的key
npm run tui

:: DeepSeek（便宜）
set DEEPSEEK_API_KEY=sk-你的key
npm run tui

:: Google Gemini
set GEMINI_API_KEY=你的key
npm run tui
```

## 方式三：写 auth.json 文件（优先级最高，高于环境变量）

把 key 写进 `~/.pi/agent/auth.json`（用户目录下）：

```json
{
  "anthropic": { "type": "api_key", "key": "sk-ant-你的key" }
}
```

### key 字段的高级用法

pi 的 auth.json 支持从密码管理器动态取 key，避免明文存放：

```json
{
  "anthropic": { "type": "api_key", "key": "!op read 'op://vault/anthropic/credential'" }
}
```

- `"!命令"` —— 执行命令，用 stdout 作为 key（如 1Password CLI、macOS 钥匙串）
- `"$ENV_VAR"` —— 从环境变量取值
- 普通字符串 —— 直接当 key 用

## pi 支持的全部 provider

| Provider | 环境变量 |
|----------|---------|
| Anthropic | `ANTHROPIC_API_KEY` |
| OpenAI | `OPENAI_API_KEY` |
| DeepSeek | `DEEPSEEK_API_KEY` |
| Google Gemini | `GEMINI_API_KEY` |
| xAI (Grok) | `XAI_API_KEY` |
| OpenRouter（一个 key 接多家） | `OPENROUTER_API_KEY` |
| Kimi (月之暗面) | `KIMI_API_KEY` |
| MiniMax | `MINIMAX_API_KEY` / `MINIMAX_CN_API_KEY` |
| 小米 MiMo | `XIAOMI_API_KEY` |
| ZAI / ZAI(中国) | `ZAI_API_KEY` / `ZAI_CODING_CN_API_KEY` |
| Mistral | `MISTRAL_API_KEY` |
| Groq | `GROQ_API_KEY` |
| Together AI | `TOGETHER_API_KEY` |
| NVIDIA NIM | `NVIDIA_API_KEY` |
| Azure OpenAI | `AZURE_OPENAI_API_KEY` + `AZURE_OPENAI_BASE_URL` |
| Amazon Bedrock | `AWS_ACCESS_KEY_ID` + `AWS_SECRET_ACCESS_KEY` |

完整列表见 pi 官方文档：`node_modules/@earendil-works/pi-coding-agent/docs/providers.md`

## 解析优先级

pi 按以下顺序找凭据（找到即停）：

1. CLI `--api-key` flag
2. `auth.json` 里的条目
3. 环境变量
4. `models.json` 自定义 provider key

## 配好后怎么用

```cmd
npm run tui
```

在底部输入框输入自然语言需求（如"验证血糖值显示和 Bolus 按钮存在"），回车。
真 Agent 会读需求、生成动作链、在真机上串行执行、三栏实时显示进度。
