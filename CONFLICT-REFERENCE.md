# Merge Conflict Reference

When running `sync-upstream.ps1`, merge conflicts may arise in files modified by both
upstream (Gitlawb/openclaude) and our `my-features` branch. This document lists every
modification we made to upstream files and how to resolve conflicts.

## Files We Added (NEW — never conflict)

These are entirely new files that don't exist in upstream. They'll never conflict:

```
launch.ts
prompt.txt
.env.example
src/launcher/main.ts
src/launcher/wizard.ts
src/launcher/backup.ts
src/launcher/models.ts
src/launcher/colors.ts
src/launcher/costTracker.ts
src/tools/WebSearchTool/tavilyFallback.ts
```

## Files We Modified (CONFLICT RISK)

### 1. `package.json` — LOW RISK

**What we changed:**
- Added `"launch"` and `"launch:build"` scripts (near end of `scripts` block)
- Added `"tsx": "^4.19.0"` to `devDependencies` (near end of block)

**Conflict scenario:** Upstream adds/removes scripts or devDependencies near the same location.

**Resolution:** Keep both — add our two scripts and tsx dependency alongside whatever upstream changed. Our additions are at the END of their respective blocks, so conflicts are rare.

**Our exact additions:**
```json
// In "scripts":
"launch": "tsx launch.ts",
"launch:build": "bun run build && tsx launch.ts"

// In "devDependencies":
"tsx": "^4.19.0"
```

### 2. `src/tools/WebSearchTool/WebSearchTool.ts` — MEDIUM RISK

**What we changed (3 insertions, all clearly marked):**

1. **Import (near top, after existing imports):**
   ```ts
   // --- local-agent-workflow: Tavily fallback for OpenRouter/non-Anthropic providers ---
   import { isTavilyAvailable, searchWithTavily, formatTavilyResults } from './tavilyFallback.js'
   ```

2. **`isEnabled()` method (before `return false`):**
   ```ts
   // --- local-agent-workflow: Enable when Tavily is available (OpenRouter, etc.) ---
   if (isTavilyAvailable()) {
     return true
   }
   ```

3. **`call()` method (after Codex check, before Anthropic web search):**
   ```ts
   // --- local-agent-workflow: Tavily fallback for non-Anthropic providers ---
   const provider = getAPIProvider()
   if (provider === 'openai' && isTavilyAvailable() && !isCodexResponsesWebSearchEnabled()) {
     // ... Tavily search logic ...
   }
   ```

**Conflict scenario:** Upstream modifies `isEnabled()` (adding new providers) or `call()` (changing the Codex/Anthropic flow).

**Resolution:** All our additions are clearly marked with `// --- local-agent-workflow:` comments. Find those markers and re-insert them at the equivalent locations in the updated file:
- Import: goes with the other imports at the top
- `isEnabled()`: goes right before the final `return false`
- `call()`: goes after the `isCodexResponsesWebSearchEnabled()` check and before the Anthropic `startTime`

### 3. `README.md` — ALWAYS CONFLICTS (by design)

**What we changed:** Entirely replaced with our custom documentation.

**Resolution:** Always keep **ours** (`my-features` version). Run:
```bash
git checkout --ours README.md
git add README.md
```

If upstream adds important new information, manually incorporate it into our README.

## Quick Conflict Resolution Commands

```powershell
# If only README conflicts (most common):
git checkout --ours README.md
git add README.md
git commit

# If package.json conflicts:
# Open package.json, keep both our additions and upstream changes, then:
git add package.json
git commit

# If WebSearchTool.ts conflicts:
# Look for our "--- local-agent-workflow:" markers, re-insert at equivalent spots
git add src/tools/WebSearchTool/WebSearchTool.ts
git commit
```
