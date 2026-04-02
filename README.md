# Local Agent Workflow v3.1

A production-grade local agentic workflow built on **Claude Code's architecture** (via OpenClaude) with **OpenRouter** support for any model, a **GUI wizard** for easy setup, and **project folder** safety features.

## What's New in v3.1 (Permission & Launch Fixes)

v3.1 fixes the critical issues from v3.0 where the agent session could not write files:

| Issue | v3.0 (broken) | v3.1 (fixed) |
|---|---|---|
| **Launch mode** | `--print -p <prompt>` (one-shot, non-interactive) | Interactive mode with positional prompt arg |
| **Permissions** | Default mode — blocked all writes, edits, bash, web | `--dangerously-skip-permissions` auto-approves all |
| **Permission fallback** | Only CLAUDE.md (not enforceable) | `.claude/settings.local.json` with allow rules |
| **Windows spawn** | `shell: true` → DEP0190 deprecation warning | `shell: false` — direct node.exe invocation |
| **Entrypoint** | Not set | `CLAUDE_CODE_ENTRYPOINT=local-agent` (trusted launcher) |

### Root Cause Analysis

Claude Code's permission system requires **interactive user approval** for every tool call (FileWrite, FileEdit, Bash, WebSearch, etc.) in the default permission mode. The CLAUDE.md file only provides *instructions* to the LLM — it does **not** configure the actual permission system.

In v3.0, the `--print -p` flags ran OpenClaude in one-shot mode, which:
1. Made it non-interactive (no TUI to approve permissions)
2. Set `shouldAvoidPermissionPrompts = true` → all tools denied
3. The agent could only read files but never write/edit/execute anything

### How v3.1 Fixes It

1. **`--dangerously-skip-permissions` flag**: Sets `permissionMode = 'bypassPermissions'` which auto-allows ALL tool calls at step 2a of the permission chain (see `src/utils/permissions/permissions.ts:1268-1281`)
2. **`.claude/settings.local.json`**: Writes explicit `permissions.allow` rules for every tool as a belt-and-suspenders fallback
3. **`CLAUDE_CODE_ENTRYPOINT=local-agent`**: Bypasses the sandbox-only safety check for `--dangerously-skip-permissions` (see `setup.ts:421`)
4. **Interactive mode**: Removes `--print` so the TUI renders properly and can handle any edge cases that bypass mode doesn't cover

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│  Launcher Wizard (interactive CLI)                       │
│  ─ Project folder selection                              │
│  ─ Model selection (orchestrator + worker)               │
│  ─ Internet toggle (Tavily web search)                   │
│  ─ Backup creation                                       │
│  ─ CLAUDE.md injection (permissions + context)           │
│  ─ .claude/settings.local.json (permission allow rules)  │
├─────────────────────────────────────────────────────────┤
│  OpenClaude Core (Claude Code architecture)              │
│  ─ Full tool system: Bash, FileRead/Write/Edit,          │
│    Glob, Grep, Agent, Tasks, Todo, WebSearch, MCP        │
│  ─ Sub-agent orchestration (AgentTool)                   │
│  ─ Adversarial verification agent                        │
│  ─ Task queue with dependency resolution                 │
│  ─ Context compaction (/compact)                         │
│  ─ Streaming, permission system, memory                  │
├─────────────────────────────────────────────────────────┤
│  OpenAI Shim (openaiShim.ts)                             │
│  ─ Translates Anthropic SDK ↔ OpenAI Chat Completions   │
│  ─ Works with OpenRouter, DeepSeek, Ollama, etc.         │
├─────────────────────────────────────────────────────────┤
│  OpenRouter / Any OpenAI-compatible API                  │
│  ─ 200+ models available                                 │
│  ─ Sonnet as orchestrator, Haiku as worker (default)     │
└─────────────────────────────────────────────────────────┘
```

## Quick Start

### Prerequisites

- **Node.js** >= 20.0.0
- **Bun** (for building OpenClaude core) — `npm install -g bun`
- **OpenRouter API key** — get one at [openrouter.ai/keys](https://openrouter.ai/keys)
- **Tavily API key** (optional, for web search) — get one at [tavily.com](https://tavily.com)

### Setup

```bash
# 1. Install dependencies
bun install

# 2. Build the OpenClaude core
bun run build

# 3. Create your .env file
cp .env.example .env
# Edit .env with your API keys:
#   OPENROUTER_API_KEY=sk-or-v1-...
#   TAVILY_API_KEY=tvly-...  (optional)

# 4. Launch the wizard
npx tsx launch.ts
# or
bun run launch
```

### What the Wizard Does

1. **Project folder** — asks where your files live
2. **Prompt file** — optionally loads a prompt.txt with your task
3. **Orchestrator model** — the main brain (default: Claude Sonnet 4.6)
4. **Worker model** — for sub-agents (default: Claude Haiku 4.5)
5. **File extensions** — which files agents can touch
6. **Internet toggle** — enable/disable web search (requires Tavily key)
7. **Backup** — creates a timestamped copy of your project folder
8. Writes a `CLAUDE.md` with permissions + context into your project
9. Writes `.claude/settings.local.json` with tool allow rules
10. Launches OpenClaude with `--dangerously-skip-permissions` in interactive mode

### Direct Launch (skip wizard)

If you want to launch OpenClaude directly with environment variables:

```bash
# Set env vars
export CLAUDE_CODE_USE_OPENAI=1
export OPENAI_BASE_URL=https://openrouter.ai/api/v1
export OPENAI_API_KEY=sk-or-v1-your-key
export OPENAI_MODEL=anthropic/claude-sonnet-4.6
export ANTHROPIC_SMALL_FAST_MODEL=anthropic/claude-haiku-4.5
export CLAUDE_CODE_ENTRYPOINT=local-agent

# Optional: Tavily web search
export TAVILY_API_KEY=tvly-your-key
export AGENT_ENABLE_WEB_SEARCH=1

# Launch with permission bypass
cd /path/to/your/project
node /path/to/local-agent-workflow_v3_1/dist/cli.mjs --dangerously-skip-permissions
```

## Model Recommendations

| Role | Recommended | Cost | Notes |
|---|---|---|---|
| Orchestrator | `anthropic/claude-sonnet-4.6` | $3/$15/M | Best tool use + reasoning |
| Worker | `anthropic/claude-haiku-4.5` | $0.8/$4/M | Fast, cheap, good tool use |
| Simple tasks | `qwen/qwen3-235b-a22b` | $0.13/$0.6/M | Budget option for bulk work |

## Internet Capabilities

When enabled via the wizard (or `AGENT_ENABLE_WEB_SEARCH=1`), the WebSearch tool
uses **Tavily API** as a fallback when running through OpenRouter. This is because
Anthropic's server-side `web_search_20250305` tool only works with their first-party
API, not through OpenRouter's proxy.

The Tavily fallback provides:
- Real-time web search results
- Direct answers when available
- Source URLs for citation
- Domain filtering support

## Permission System Deep Dive

Claude Code's permission system is a multi-layer chain (see `src/utils/permissions/permissions.ts`):

1. **Deny rules** (highest priority) — explicit tool/content denials
2. **Ask rules** — require interactive confirmation
3. **Safety checks** — protect .git/, .claude/, shell configs (bypass-immune)
4. **Mode check** — `bypassPermissions` mode auto-allows at this step
5. **Allow rules** — from settings.json
6. **Default** — prompt user (requires interactive TUI)

Our approach uses **two layers** to ensure tools work:

- **Primary**: `--dangerously-skip-permissions` → `bypassPermissions` mode → step 4 auto-allows
- **Fallback**: `.claude/settings.local.json` with `permissions.allow` rules → step 5 allows

## Files Changed from OpenClaude Base

```
NEW FILES:
  src/launcher/main.ts       — Entry point: .env → wizard → backup → CLAUDE.md → settings → launch
  src/launcher/wizard.ts     — Interactive 7-step configuration wizard
  src/launcher/backup.ts     — Timestamped project folder backup
  src/launcher/models.ts     — OpenRouter model registry (3 tiers, 15 models)
  src/launcher/colors.ts     — ANSI terminal color helpers
  src/launcher/costTracker.ts — Token usage + cost estimation
  src/tools/WebSearchTool/tavilyFallback.ts — Tavily web search for OpenRouter
  launch.ts                  — Top-level launch script
  .env / .env.example        — API key configuration
  prompt.txt                 — Example task prompt

MODIFIED FILES:
  src/tools/WebSearchTool/WebSearchTool.ts — Added Tavily fallback path
  package.json               — Added launcher scripts + tsx dependency
  README.md                  — This file
```

## Project Structure

```
local-agent-workflow_v3_1/
├── .env                          # Your API keys (gitignored)
├── .env.example                  # Template
├── launch.ts                     # Entry point — run this
├── prompt.txt                    # Example task prompt
├── README.md
├── package.json
├── src/
│   ├── launcher/                 # NEW — wizard + backup + models
│   │   ├── main.ts               # v3.1: --dangerously-skip-permissions + settings.json
│   │   ├── wizard.ts
│   │   ├── backup.ts
│   │   ├── models.ts
│   │   ├── colors.ts
│   │   └── costTracker.ts
│   ├── tools/                    # OpenClaude tool system
│   │   ├── AgentTool/            # Sub-agent orchestration
│   │   ├── BashTool/
│   │   ├── FileEditTool/
│   │   ├── FileReadTool/
│   │   ├── FileWriteTool/
│   │   ├── GlobTool/
│   │   ├── GrepTool/
│   │   ├── TaskCreateTool/       # Production task queue
│   │   ├── TaskGetTool/
│   │   ├── TaskUpdateTool/
│   │   ├── TodoWriteTool/        # Progress tracking
│   │   ├── WebSearchTool/        # + Tavily fallback
│   │   ├── WebFetchTool/
│   │   └── ...
│   ├── services/api/
│   │   ├── openaiShim.ts         # Anthropic ↔ OpenAI translation
│   │   └── client.ts
│   └── ...                       # Full Claude Code architecture
├── bin/openclaude                # CLI binary
├── scripts/                      # Build + provider scripts
└── dist/                         # Built output (after bun run build)
```

## Version History

- **v3.1** — Permission & launch fixes (this version)
  - Fixed: `--print -p` → interactive mode with `--dangerously-skip-permissions`
  - Fixed: Windows DEP0190 deprecation warning
  - Added: `.claude/settings.local.json` with allow rules
  - Added: `CLAUDE_CODE_ENTRYPOINT=local-agent` env var
- **v3.0** — Initial release (OpenClaude base + launcher wizard + Tavily fallback)
- **v2.3** — Custom orchestrator (deprecated — buggy task queue, weak verification)

## License

OpenClaude core: See OpenClaude's license (educational/research purposes).
Launcher additions: MIT.
