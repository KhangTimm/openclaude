/**
 * @fileoverview Interactive numbered-menu CLI wizard for local-agent-workflow v3.1.
 *
 * Guides the user through configuring and launching a session:
 * 1. Enter project folder path
 * 2. Enter prompt.txt path (optional — can also paste prompt interactively)
 * 3. Select orchestrator model (Sonnet by default)
 * 4. Select worker model (Haiku by default)
 * 5. Enter allowed file extensions
 * 6. Toggle internet capabilities (Tavily web search)
 * 7. Toggle project folder backup
 * → Sets environment variables → launches OpenClaude in the project folder
 */

import * as readline from 'readline'
import { stat, access, readFile, writeFile } from 'fs/promises'
import { resolve, isAbsolute, join } from 'path'
import {
  colors,
  log,
  logSuccess,
  logError,
  logInfo,
  logHeader,
  logDivider,
  printBanner,
} from './colors.js'
import {
  OPENROUTER_MODELS,
  getModelsByTier,
  DEFAULT_MODELS,
  type ModelEntry,
} from './models.js'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const IS_WINDOWS = process.platform === 'win32'

// ---------------------------------------------------------------------------
// Readline helpers
// ---------------------------------------------------------------------------

function createReadlineInterface(): readline.Interface {
  return readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  })
}

function question(rl: readline.Interface, prompt: string): Promise<string> {
  return new Promise<string>((resolve) => {
    rl.question(colors.prompt(`  ${prompt}: `), (answer) => {
      resolve(answer.trim())
    })
  })
}

function questionWithDefault(
  rl: readline.Interface,
  prompt: string,
  defaultValue: string,
): Promise<string> {
  return new Promise<string>((resolve) => {
    rl.question(
      colors.prompt(`  ${prompt}`) + colors.muted(` [${defaultValue}]`) + colors.prompt(': '),
      (answer) => {
        const trimmed = answer.trim()
        resolve(trimmed.length > 0 ? trimmed : defaultValue)
      },
    )
  })
}

function questionYesNo(
  rl: readline.Interface,
  prompt: string,
  defaultYes: boolean = true,
): Promise<boolean> {
  const hint = defaultYes ? 'Y/n' : 'y/N'
  return new Promise<boolean>((resolve) => {
    rl.question(
      colors.prompt(`  ${prompt}`) + colors.muted(` [${hint}]`) + colors.prompt(': '),
      (answer) => {
        const trimmed = answer.trim().toLowerCase()
        if (trimmed === '') resolve(defaultYes)
        else resolve(trimmed === 'y' || trimmed === 'yes')
      },
    )
  })
}

function questionNumber(
  rl: readline.Interface,
  prompt: string,
  min: number,
  max: number,
  defaultValue: number,
): Promise<number> {
  return new Promise<number>((resolve) => {
    const ask = (): void => {
      rl.question(
        colors.prompt(`  ${prompt}`) + colors.muted(` [${defaultValue}]`) + colors.prompt(': '),
        (answer) => {
          const trimmed = answer.trim()
          if (trimmed.length === 0) {
            resolve(defaultValue)
            return
          }
          const n = parseInt(trimmed, 10)
          if (isNaN(n) || n < min || n > max) {
            logError(`Please enter a number between ${min} and ${max}`)
            ask()
          } else {
            resolve(n)
          }
        },
      )
    }
    ask()
  })
}

// ---------------------------------------------------------------------------
// Path validation
// ---------------------------------------------------------------------------

async function validateDirectory(dirPath: string): Promise<string | null> {
  try {
    const info = await stat(dirPath)
    if (!info.isDirectory()) {
      return `"${dirPath}" is not a directory`
    }
    return null
  } catch {
    return `Directory "${dirPath}" does not exist or cannot be accessed`
  }
}

async function validateFile(filePath: string): Promise<string | null> {
  try {
    await access(filePath)
    const info = await stat(filePath)
    if (!info.isFile()) {
      return `"${filePath}" is not a file`
    }
    return null
  } catch {
    return `File "${filePath}" does not exist or cannot be accessed`
  }
}

function normalizePath(inputPath: string, baseDir: string = process.cwd()): string {
  if (inputPath.startsWith('~')) {
    const home = process.env['HOME'] ?? process.env['USERPROFILE'] ?? ''
    inputPath = home + inputPath.slice(1)
  }
  if (IS_WINDOWS) {
    inputPath = inputPath.replace(/\//g, '\\')
  }
  return isAbsolute(inputPath) ? inputPath : resolve(baseDir, inputPath)
}

// ---------------------------------------------------------------------------
// Model selection
// ---------------------------------------------------------------------------

function buildModelMenu(): { options: string[]; models: ModelEntry[] } {
  const models: ModelEntry[] = []
  const options: string[] = []

  const tiers: Array<{ tier: string; label: string }> = [
    { tier: 'premium', label: '── Premium ──────────────────────────────' },
    { tier: 'standard', label: '── Standard ─────────────────────────────' },
    { tier: 'budget', label: '── Budget ───────────────────────────────' },
  ]

  for (const { tier, label } of tiers) {
    options.push(colors.gray(label))
    models.push(null as unknown as ModelEntry) // placeholder for section header

    const tierModels = getModelsByTier(tier as 'premium' | 'standard' | 'budget')
    for (const model of tierModels) {
      const price = `${colors.muted(`$${model.inputPrice}/$${model.outputPrice}/M`)}`
      options.push(`${colors.bold(model.name)}  ${price}\n     ${colors.muted(model.id)}`)
      models.push(model)
    }
  }

  return { options, models }
}

async function selectModel(
  rl: readline.Interface,
  role: string,
  defaultModelId: string,
): Promise<string> {
  const { options, models } = buildModelMenu()

  const selectableModels = models.filter(Boolean)

  logHeader(`Select ${role} model`)

  let displayIndex = 1
  for (let i = 0; i < options.length; i++) {
    if (models[i] === null) {
      log(options[i]!)
    } else {
      const lines = options[i]!.split('\n')
      log(`  ${colors.cyan(String(displayIndex) + '.')} ${lines[0]}`)
      for (let l = 1; l < lines.length; l++) {
        log(`     ${lines[l]}`)
      }
      displayIndex++
    }
  }

  const defaultIndex = selectableModels.findIndex(m => m.id === defaultModelId)
  const defaultDisplay = defaultIndex >= 0 ? String(defaultIndex + 1) : '1'

  while (true) {
    const answer = await questionWithDefault(
      rl,
      `Enter number (1-${selectableModels.length})`,
      defaultDisplay,
    )
    const n = parseInt(answer, 10)
    if (!isNaN(n) && n >= 1 && n <= selectableModels.length) {
      const selected = selectableModels[n - 1]!
      logSuccess(`Selected: ${selected.name} (${selected.id})`)
      return selected.id
    }
    logError(`Please enter a number between 1 and ${selectableModels.length}`)
  }
}

// ---------------------------------------------------------------------------
// Config types
// ---------------------------------------------------------------------------

export interface LaunchConfig {
  /** Absolute path to the project folder to operate on */
  projectDir: string
  /** Path to the prompt.txt file (optional) */
  promptFile?: string
  /** OpenRouter model ID for the orchestrator/main loop */
  orchestratorModel: string
  /** OpenRouter model ID for worker agents (sub-agents, haiku-tier) */
  workerModel: string
  /** Allowed file extensions for modifications */
  allowedExtensions: string[]
  /** Whether to enable internet capabilities (Tavily web search) */
  enableInternet: boolean
  /** Whether to create a backup before starting */
  enableBackup: boolean
  /** The initial prompt text to feed to the session (optional) */
  initialPrompt?: string
}

// ---------------------------------------------------------------------------
// Interactive session
// ---------------------------------------------------------------------------

/**
 * Run the interactive configuration wizard.
 * Returns the completed config.
 */
export async function runWizard(): Promise<LaunchConfig> {
  printBanner()

  const rl = createReadlineInterface()

  try {
    // ── Step 1: Project Folder ──
    logHeader('Step 1/7 — Project Folder')
    logInfo('Enter the path to the folder you want agents to work on.')
    logInfo(IS_WINDOWS
      ? 'Example: C:\\Users\\You\\projects\\my-project'
      : 'Example: /home/you/projects/my-project')

    let projectDir = ''
    while (true) {
      const input = await question(rl, 'Project folder path')
      if (!input) {
        logError('Project folder path is required')
        continue
      }
      const normalized = normalizePath(input)
      const err = await validateDirectory(normalized)
      if (err) {
        logError(err)
        continue
      }
      projectDir = normalized
      logSuccess(`Project folder: ${projectDir}`)
      break
    }

    logDivider()

    // ── Step 2: Prompt File (optional) ──
    logHeader('Step 2/7 — Prompt File (optional)')
    logInfo('Enter the path to your prompt.txt file, or leave empty to type prompt later.')
    logInfo('If relative, it\'s resolved from the project folder.')

    let promptFile: string | undefined
    let initialPrompt: string | undefined
    const promptInput = await questionWithDefault(rl, 'Prompt file path (optional)', '')
    if (promptInput) {
      const normalized = normalizePath(promptInput, projectDir)
      const err = await validateFile(normalized)
      if (err) {
        logError(err)
        logInfo('Skipping prompt file — you can type your prompt in the OpenClaude session.')
      } else {
        promptFile = normalized
        logSuccess(`Prompt file: ${promptFile}`)
        try {
          initialPrompt = await readFile(promptFile, 'utf8')
          logInfo(`Prompt preview: ${initialPrompt.slice(0, 100).replace(/\n/g, ' ')}...`)
        } catch {
          logError('Could not read prompt file — continuing without it.')
        }
      }
    } else {
      logInfo('No prompt file — you\'ll type your prompt directly in the OpenClaude session.')
    }

    logDivider()

    // ── Step 3: Orchestrator Model ──
    const orchestratorModel = await selectModel(
      rl,
      'orchestrator (main loop)',
      DEFAULT_MODELS.orchestrator,
    )
    logDivider()

    // ── Step 4: Worker Model ──
    const workerModel = await selectModel(
      rl,
      'worker (sub-agents)',
      DEFAULT_MODELS.worker,
    )
    logDivider()

    // ── Step 5: Allowed File Extensions ──
    logHeader('Step 5/7 — Allowed File Extensions')
    logInfo('Which file extensions can agents read/modify?')
    logInfo('Enter comma-separated list, e.g.: .md,.txt,.json,.yaml,.ts')

    const defaultExts = '.md,.txt,.json,.yaml,.yml,.ts,.js,.py,.css,.html,.pdf,.csv,.xml,.sh,.bat,.ps1'
    const extsInput = await questionWithDefault(rl, 'File extensions', defaultExts)
    const allowedExtensions = extsInput
      .split(',')
      .map(e => e.trim())
      .filter(e => e.length > 0)
      .map(e => e.startsWith('.') ? e : `.${e}`)
    logSuccess(`Allowed extensions: ${allowedExtensions.join(', ')}`)

    logDivider()

    // ── Step 6: Internet Capabilities ──
    logHeader('Step 6/7 — Internet Capabilities')
    logInfo('Enable web search (requires TAVILY_API_KEY in .env)?')
    logInfo('This lets agents search the internet for current information.')

    const hasTavily = !!process.env['TAVILY_API_KEY']
    if (!hasTavily) {
      logWarning('TAVILY_API_KEY not found in environment. Web search will be disabled.')
    }
    const enableInternet = hasTavily
      ? await questionYesNo(rl, 'Enable internet capabilities?', true)
      : false

    if (enableInternet) {
      logSuccess('Internet capabilities: ENABLED')
    } else {
      logInfo('Internet capabilities: disabled')
    }

    logDivider()

    // ── Step 7: Backup ──
    logHeader('Step 7/7 — Project Backup')
    logInfo('Create a timestamped backup of your project folder before starting?')

    const enableBackup = await questionYesNo(rl, 'Create backup?', true)
    if (enableBackup) {
      logSuccess('Backup: will be created before agents start')
    } else {
      logInfo('Backup: skipped')
    }

    logDivider()

    // ── Summary ──
    const config: LaunchConfig = {
      projectDir,
      promptFile,
      orchestratorModel,
      workerModel,
      allowedExtensions,
      enableInternet,
      enableBackup,
      initialPrompt,
    }

    logHeader('Configuration Summary')
    log(colors.bold('  Project:       ') + projectDir)
    log(colors.bold('  Prompt:        ') + (promptFile ?? '(interactive)'))
    log(colors.bold('  Orchestrator:  ') + orchestratorModel)
    log(colors.bold('  Worker:        ') + workerModel)
    log(colors.bold('  Extensions:    ') + allowedExtensions.join(', '))
    log(colors.bold('  Internet:      ') + (enableInternet ? 'ENABLED' : 'disabled'))
    log(colors.bold('  Backup:        ') + (enableBackup ? 'YES' : 'no'))

    logDivider()

    const proceed = await questionYesNo(rl, 'Launch agent session?', true)
    if (!proceed) {
      logInfo('Cancelled. Configuration was not saved.')
      rl.close()
      process.exit(0)
    }

    rl.close()
    return config

  } catch (err) {
    rl.close()
    throw err
  }
}

// ---------------------------------------------------------------------------
// Environment builder
// ---------------------------------------------------------------------------

/**
 * Build the environment variables object needed to launch OpenClaude
 * with OpenRouter configuration.
 */
export function buildEnvironment(config: LaunchConfig): Record<string, string> {
  const env: Record<string, string> = {
    // Tell OpenClaude to use the OpenAI-compatible shim
    CLAUDE_CODE_USE_OPENAI: '1',
    // OpenRouter endpoint
    OPENAI_BASE_URL: 'https://openrouter.ai/api/v1',
    // The main loop model (orchestrator)
    OPENAI_MODEL: config.orchestratorModel,
    // Worker model for sub-agents — passed via ANTHROPIC_SMALL_FAST_MODEL
    // OpenClaude's getSmallFastModel() checks this first
    ANTHROPIC_SMALL_FAST_MODEL: config.workerModel,
  }

  // API key from current process env
  const apiKey = process.env['OPENROUTER_API_KEY'] ?? process.env['OPENAI_API_KEY']
  if (apiKey) {
    env['OPENAI_API_KEY'] = apiKey
  }

  // Tavily key for internet capabilities
  if (config.enableInternet && process.env['TAVILY_API_KEY']) {
    env['TAVILY_API_KEY'] = process.env['TAVILY_API_KEY']
    env['AGENT_ENABLE_WEB_SEARCH'] = '1'
  }

  return env
}

function logWarning(message: string): void {
  console.log(colors.yellow(`⚠ ${message}`))
}
