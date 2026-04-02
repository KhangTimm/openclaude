/**
 * @fileoverview Cost tracking service for local-agent-workflow v3.1.
 *
 * Tracks token usage and estimated USD cost per agent across a workflow run.
 * Uses model pricing from the models registry to compute costs.
 */

import { findModel } from './models.js'

export interface TokenUsage {
  input_tokens: number
  output_tokens: number
}

export interface CostEntry {
  agent: string
  model: string
  usage: TokenUsage
  estimatedCost: number
  timestamp: Date
}

export class CostTracker {
  private entries: CostEntry[] = []

  addUsage(agent: string, model: string, usage: TokenUsage): CostEntry {
    const modelInfo = findModel(model)
    const inputCost = modelInfo
      ? (usage.input_tokens / 1_000_000) * modelInfo.inputPrice
      : 0
    const outputCost = modelInfo
      ? (usage.output_tokens / 1_000_000) * modelInfo.outputPrice
      : 0

    const entry: CostEntry = {
      agent,
      model,
      usage,
      estimatedCost: inputCost + outputCost,
      timestamp: new Date(),
    }

    this.entries.push(entry)
    return entry
  }

  getTotalCost(): number {
    return this.entries.reduce((sum, e) => sum + e.estimatedCost, 0)
  }

  getTotalUsage(): TokenUsage {
    return this.entries.reduce(
      (acc, e) => ({
        input_tokens: acc.input_tokens + e.usage.input_tokens,
        output_tokens: acc.output_tokens + e.usage.output_tokens,
      }),
      { input_tokens: 0, output_tokens: 0 },
    )
  }

  getSummary(): string {
    const total = this.getTotalCost()
    const usage = this.getTotalUsage()
    const lines = [
      `Total estimated cost: $${total.toFixed(4)}`,
      `Total tokens: ${usage.input_tokens.toLocaleString()} in / ${usage.output_tokens.toLocaleString()} out`,
      '',
      'Per-agent breakdown:',
    ]

    const byAgent = new Map<string, { cost: number; input: number; output: number }>()
    for (const entry of this.entries) {
      const existing = byAgent.get(entry.agent) ?? { cost: 0, input: 0, output: 0 }
      existing.cost += entry.estimatedCost
      existing.input += entry.usage.input_tokens
      existing.output += entry.usage.output_tokens
      byAgent.set(entry.agent, existing)
    }

    for (const [agent, data] of byAgent) {
      lines.push(
        `  ${agent}: $${data.cost.toFixed(4)} (${data.input.toLocaleString()} in / ${data.output.toLocaleString()} out)`,
      )
    }

    return lines.join('\n')
  }

  getEntries(): CostEntry[] {
    return [...this.entries]
  }
}
