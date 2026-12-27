import type { VariableSlug } from './variables'

type CustomScale = { mode: 'custom'; min: number; max: number }

export type MapColorScale = { mode: 'common' } | { mode: 'independent' } | CustomScale

export type MapScales = Partial<Record<VariableSlug, MapColorScale>>

export const commonScale = { mode: 'common' } as const

export function parseCustomScale(lower: string, upper: string): CustomScale | null {
  if (!lower.trim() || !upper.trim()) return null

  const min = Number(lower)
  const max = Number(upper)
  if (!Number.isFinite(min) || !Number.isFinite(max) || min >= max) return null

  return { mode: 'custom', min, max }
}
