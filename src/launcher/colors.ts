/**
 * @fileoverview ANSI color helpers for the launcher wizard.
 *
 * Automatically disables color when the terminal doesn't support it
 * (NO_COLOR env var or non-TTY output).
 */

const ENABLED = !process.env['NO_COLOR'] && process.stdout.isTTY !== false

const RESET  = '\x1b[0m'
const BOLD   = '\x1b[1m'
const DIM    = '\x1b[2m'

const FG_RED     = '\x1b[31m'
const FG_GREEN   = '\x1b[32m'
const FG_YELLOW  = '\x1b[33m'
const FG_BLUE    = '\x1b[34m'
const FG_MAGENTA = '\x1b[35m'
const FG_CYAN    = '\x1b[36m'
const FG_WHITE   = '\x1b[37m'
const FG_GRAY    = '\x1b[90m'

function wrap(code: string, text: string): string {
  if (!ENABLED) return text
  return `${code}${text}${RESET}`
}

export const colors = {
  red:     (s: string) => wrap(FG_RED, s),
  green:   (s: string) => wrap(FG_GREEN, s),
  yellow:  (s: string) => wrap(FG_YELLOW, s),
  blue:    (s: string) => wrap(FG_BLUE, s),
  magenta: (s: string) => wrap(FG_MAGENTA, s),
  cyan:    (s: string) => wrap(FG_CYAN, s),
  white:   (s: string) => wrap(FG_WHITE, s),
  gray:    (s: string) => wrap(FG_GRAY, s),
  bold:    (s: string) => wrap(BOLD, s),
  dim:     (s: string) => wrap(DIM, s),

  success: (s: string) => wrap(FG_GREEN, s),
  error:   (s: string) => wrap(FG_RED, s),
  warning: (s: string) => wrap(FG_YELLOW, s),
  info:    (s: string) => wrap(FG_CYAN, s),
  muted:   (s: string) => wrap(FG_GRAY, s),
  header:  (s: string) => wrap(BOLD + FG_CYAN, s),
  prompt:  (s: string) => wrap(FG_YELLOW, s),
}

export function log(message: string): void {
  console.log(message)
}

export function logSuccess(message: string): void {
  console.log(colors.green(`✓ ${message}`))
}

export function logError(message: string): void {
  console.error(colors.red(`✗ ${message}`))
}

export function logWarning(message: string): void {
  console.log(colors.yellow(`⚠ ${message}`))
}

export function logInfo(message: string): void {
  console.log(colors.cyan(`ℹ ${message}`))
}

export function logHeader(message: string): void {
  console.log('\n' + colors.header(`  ${message}`) + '\n')
}

export function logDivider(): void {
  const width = process.stdout.columns ?? 60
  console.log(colors.gray('─'.repeat(Math.min(width, 60))))
}

export function logStep(step: number, total: number, message: string): void {
  const stepStr = colors.cyan(`[${step}/${total}]`)
  console.log(`${stepStr} ${message}`)
}

export function printMenu(title: string, options: string[]): void {
  console.log('')
  console.log(colors.bold(title))
  options.forEach((opt, i) => {
    console.log(colors.cyan(`  ${i + 1}.`) + ` ${opt}`)
  })
  console.log('')
}

export function printBanner(): void {
  const banner = [
    '',
    colors.cyan('  ╔══════════════════════════════════════════╗'),
    colors.cyan('  ║') + colors.bold('   Local Agent Workflow  v3.1.0           ') + colors.cyan('║'),
    colors.cyan('  ║') + colors.muted('   OpenClaude + OpenRouter · Any Model    ') + colors.cyan('║'),
    colors.cyan('  ╚══════════════════════════════════════════╝'),
    '',
  ]
  banner.forEach(line => console.log(line))
}
