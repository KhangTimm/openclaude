#!/usr/bin/env node
/**
 * Top-level launch script for local-agent-workflow v3.1.
 *
 * Usage:
 *   npx tsx launch.ts
 *   # or after build:
 *   node dist/launcher/main.mjs
 *
 * This launches the interactive wizard which configures and starts
 * an OpenClaude session pointed at your project folder.
 *
 * v3.1 changes:
 *   - Permission bypass: --dangerously-skip-permissions flag
 *   - Interactive mode: removed --print/-p (was one-shot, blocking permissions)
 *   - Settings fallback: writes .claude/settings.local.json with allow rules
 *   - Windows fix: no more shell:true deprecation warning (DEP0190)
 */

// Re-export — the actual logic is in src/launcher/main.ts
import './src/launcher/main.js'
