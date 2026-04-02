/**
 * @fileoverview Backup system for local-agent-workflow v3.1.
 *
 * Before agents modify any files, creates a timestamped backup of the
 * entire project folder so the user can always restore to the original state.
 */

import { cp, access } from 'fs/promises'
import { basename, dirname, join, resolve } from 'path'
import { colors, logSuccess, logInfo, logError } from './colors.js'

export interface BackupResult {
  backupDir: string
  timestamp: string
  success: boolean
  error?: string
}

/**
 * Create a timestamped backup of the given project folder.
 *
 * Example: C:\Users\You\myproject → C:\Users\You\myproject_backup_20260401_133000
 */
export async function createBackup(projectDir: string): Promise<BackupResult> {
  const normalizedDir = resolve(projectDir)
  const timestamp = formatTimestamp(new Date())
  const folderName = basename(normalizedDir)
  const parentDir = dirname(normalizedDir)
  const backupDir = join(parentDir, `${folderName}_backup_${timestamp}`)

  logInfo(`Creating backup of ${colors.bold(normalizedDir)}`)
  logInfo(`Backup location: ${colors.bold(backupDir)}`)

  try {
    await access(normalizedDir)
  } catch {
    const error = `Project folder "${normalizedDir}" does not exist or is not accessible`
    logError(error)
    return { backupDir, timestamp, success: false, error }
  }

  try {
    await cp(normalizedDir, backupDir, {
      recursive: true,
      errorOnExist: false,
    })

    logSuccess(`Backup created at: ${backupDir}`)
    return { backupDir, timestamp, success: true }
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err)
    logError(`Failed to create backup: ${error}`)
    return { backupDir, timestamp, success: false, error }
  }
}

function formatTimestamp(date: Date): string {
  const pad = (n: number, len = 2): string => String(n).padStart(len, '0')
  const year  = date.getFullYear()
  const month = pad(date.getMonth() + 1)
  const day   = pad(date.getDate())
  const hours = pad(date.getHours())
  const mins  = pad(date.getMinutes())
  const secs  = pad(date.getSeconds())
  return `${year}${month}${day}_${hours}${mins}${secs}`
}
