/**
 * @fileoverview OpenRouter model registry with presets.
 *
 * Groups models into tiers: premium, standard, and budget.
 * Prices are approximate input/output costs per million tokens.
 */

export type ModelTier = 'premium' | 'standard' | 'budget'

export interface ModelEntry {
  readonly id: string
  readonly name: string
  /** Approximate cost per million input tokens (USD) */
  readonly inputPrice: number
  /** Approximate cost per million output tokens (USD) */
  readonly outputPrice: number
  readonly tier: ModelTier
  readonly contextWindow?: number
}

/**
 * Curated list of popular OpenRouter models.
 * Update prices from https://openrouter.ai/models as needed.
 */
export const OPENROUTER_MODELS: ModelEntry[] = [
  // ── Premium ─────────────────────────────────────────
  {
    id: 'anthropic/claude-opus-4',
    name: 'Claude Opus 4',
    inputPrice: 15.0,
    outputPrice: 75.0,
    tier: 'premium',
    contextWindow: 200000,
  },
  {
    id: 'anthropic/claude-opus-4-5',
    name: 'Claude Opus 4.5',
    inputPrice: 15.0,
    outputPrice: 75.0,
    tier: 'premium',
    contextWindow: 200000,
  },
  {
    id: 'openai/gpt-4o',
    name: 'GPT-4o',
    inputPrice: 2.5,
    outputPrice: 10.0,
    tier: 'premium',
    contextWindow: 128000,
  },
  {
    id: 'openai/o3',
    name: 'OpenAI o3',
    inputPrice: 10.0,
    outputPrice: 40.0,
    tier: 'premium',
    contextWindow: 200000,
  },
  {
    id: 'google/gemini-2.5-pro',
    name: 'Gemini 2.5 Pro',
    inputPrice: 3.5,
    outputPrice: 10.5,
    tier: 'premium',
    contextWindow: 1000000,
  },

  // ── Standard ────────────────────────────────────────
  {
    id: 'anthropic/claude-sonnet-4.6',
    name: 'Claude Sonnet 4.6',
    inputPrice: 3.0,
    outputPrice: 15.0,
    tier: 'standard',
    contextWindow: 200000,
  },
  {
    id: 'anthropic/claude-3-7-sonnet',
    name: 'Claude 3.7 Sonnet',
    inputPrice: 3.0,
    outputPrice: 15.0,
    tier: 'standard',
    contextWindow: 200000,
  },
  {
    id: 'deepseek/deepseek-r1',
    name: 'DeepSeek R1',
    inputPrice: 0.55,
    outputPrice: 2.19,
    tier: 'standard',
    contextWindow: 163840,
  },
  {
    id: 'openai/gpt-4o-mini',
    name: 'GPT-4o Mini',
    inputPrice: 0.15,
    outputPrice: 0.6,
    tier: 'standard',
    contextWindow: 128000,
  },
  {
    id: 'google/gemini-2.0-flash-001',
    name: 'Gemini 2.0 Flash',
    inputPrice: 0.1,
    outputPrice: 0.4,
    tier: 'standard',
    contextWindow: 1048576,
  },

  // ── Budget ──────────────────────────────────────────
  {
    id: 'deepseek/deepseek-chat-v3-0324',
    name: 'DeepSeek Chat v3',
    inputPrice: 0.27,
    outputPrice: 1.1,
    tier: 'budget',
    contextWindow: 163840,
  },
  {
    id: 'qwen/qwen3-235b-a22b',
    name: 'Qwen3 235B',
    inputPrice: 0.13,
    outputPrice: 0.6,
    tier: 'budget',
    contextWindow: 131072,
  },
  {
    id: 'mistralai/devstral-small',
    name: 'Devstral Small',
    inputPrice: 0.1,
    outputPrice: 0.3,
    tier: 'budget',
    contextWindow: 131072,
  },
  {
    id: 'anthropic/claude-haiku-4.5',
    name: 'Claude Haiku 4.5',
    inputPrice: 0.8,
    outputPrice: 4.0,
    tier: 'budget',
    contextWindow: 200000,
  },
  {
    id: 'meta-llama/llama-4-maverick',
    name: 'Llama 4 Maverick',
    inputPrice: 0.18,
    outputPrice: 0.6,
    tier: 'budget',
    contextWindow: 131072,
  },
]

export function getModelsByTier(tier: ModelTier): ModelEntry[] {
  return OPENROUTER_MODELS.filter(m => m.tier === tier)
}

export function findModel(id: string): ModelEntry | undefined {
  return OPENROUTER_MODELS.find(m => m.id === id)
}

export function formatModelForDisplay(model: ModelEntry, index: number): string {
  const price = `$${model.inputPrice}/$${model.outputPrice}/M tokens`
  return `  ${index}. ${model.name} (${model.id})\n     ${price}`
}

/**
 * Default model recommendations per role (your preferred setup).
 */
export const DEFAULT_MODELS = {
  orchestrator: 'anthropic/claude-sonnet-4.6',
  worker: 'anthropic/claude-haiku-4.5',
  simple: 'qwen/qwen3-235b-a22b',
} as const
