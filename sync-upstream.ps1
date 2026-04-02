# ============================================================================
# sync-upstream.ps1 — Sync your fork with Gitlawb/openclaude upstream
# ============================================================================
#
# PURPOSE:
#   Fetches the latest changes from the original Gitlawb/openclaude repo,
#   updates your 'main' branch to match upstream exactly, then merges those
#   changes into your 'my-features' branch (where your custom launcher,
#   Tavily fallback, etc. live).
#
# PREREQUISITES:
#   - Git installed and in PATH
#   - You cloned from your fork: https://github.com/KhangTimm/openclaude
#   - The 'upstream' remote points to: https://github.com/Gitlawb/openclaude
#
# USAGE:
#   cd E:\Programs\openclaude   (or wherever you cloned)
#   .\sync-upstream.ps1
#
# WHAT IT DOES (step by step):
#   1. Fetches all new commits from Gitlawb/openclaude (upstream)
#   2. Switches to 'main' and fast-forwards it to match upstream/main
#   3. Pushes the updated 'main' to your GitHub fork (origin)
#   4. Switches to 'my-features' and merges 'main' into it
#   5. If there are merge conflicts, pauses so you can resolve them
#   6. Pushes the updated 'my-features' to your GitHub fork
#
# MERGE CONFLICTS:
#   The most likely conflict files are:
#   - package.json (if upstream adds dependencies near where we added tsx)
#   - src/tools/WebSearchTool/WebSearchTool.ts (if upstream modifies isEnabled or call)
#   - README.md (we replaced it entirely — just keep ours or re-merge)
#   See CONFLICT-REFERENCE.md for exact line numbers.
# ============================================================================

$ErrorActionPreference = "Stop"

Write-Host "`n=== Step 1: Fetch upstream (Gitlawb/openclaude) ===" -ForegroundColor Cyan
git fetch upstream
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Could not fetch upstream. Is the remote configured?" -ForegroundColor Red
    Write-Host "Run: git remote add upstream https://github.com/Gitlawb/openclaude.git" -ForegroundColor Yellow
    exit 1
}

Write-Host "`n=== Step 2: Update main branch to match upstream ===" -ForegroundColor Cyan
git checkout main
if ($LASTEXITCODE -ne 0) { Write-Host "ERROR: Could not switch to main" -ForegroundColor Red; exit 1 }

git merge upstream/main --ff-only
if ($LASTEXITCODE -ne 0) {
    Write-Host "WARNING: Fast-forward failed. Main has diverged from upstream." -ForegroundColor Yellow
    Write-Host "Attempting regular merge..." -ForegroundColor Yellow
    git merge upstream/main -m "merge: sync main with upstream"
    if ($LASTEXITCODE -ne 0) {
        Write-Host "ERROR: Merge failed. Resolve conflicts, commit, then re-run." -ForegroundColor Red
        exit 1
    }
}

Write-Host "`n=== Step 3: Push updated main to your fork (origin) ===" -ForegroundColor Cyan
git push origin main
if ($LASTEXITCODE -ne 0) { Write-Host "ERROR: Could not push main to origin" -ForegroundColor Red; exit 1 }

Write-Host "`n=== Step 4: Merge main into my-features ===" -ForegroundColor Cyan
git checkout my-features
if ($LASTEXITCODE -ne 0) { Write-Host "ERROR: Could not switch to my-features" -ForegroundColor Red; exit 1 }

git merge main -m "merge: sync my-features with upstream $(Get-Date -Format 'yyyy-MM-dd')"
if ($LASTEXITCODE -ne 0) {
    Write-Host "`n" -NoNewline
    Write-Host "========================================" -ForegroundColor Yellow
    Write-Host "  MERGE CONFLICTS DETECTED" -ForegroundColor Yellow
    Write-Host "========================================" -ForegroundColor Yellow
    Write-Host "`nConflicted files:" -ForegroundColor Yellow
    git diff --name-only --diff-filter=U
    Write-Host "`nTo resolve:" -ForegroundColor Cyan
    Write-Host "  1. Open each conflicted file and resolve the <<<< ==== >>>> markers"
    Write-Host "  2. git add <resolved-file>"
    Write-Host "  3. git commit"
    Write-Host "  4. git push origin my-features"
    Write-Host "`nSee CONFLICT-REFERENCE.md for guidance on each file." -ForegroundColor Cyan
    exit 1
}

Write-Host "`n=== Step 5: Push updated my-features to your fork ===" -ForegroundColor Cyan
git push origin my-features
if ($LASTEXITCODE -ne 0) { Write-Host "ERROR: Could not push my-features to origin" -ForegroundColor Red; exit 1 }

Write-Host "`n========================================" -ForegroundColor Green
Write-Host "  SYNC COMPLETE" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host "main         -> matches upstream (Gitlawb/openclaude)"
Write-Host "my-features  -> your custom additions + latest upstream"
Write-Host "`nRun 'bun install && bun run build' to rebuild.`n"
