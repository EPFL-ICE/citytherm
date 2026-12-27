import { Range } from './Range'
import type { DepthProfileResult } from './results'
import type { VariableSlug } from './variables'

export interface DepthChartOptions {
  label: string
  cutAt2m: boolean
  inferMinMax: boolean
}

export type DepthSettings = Pick<DepthChartOptions, 'cutAt2m' | 'inferMinMax'>
export type DepthSettingsByVariable = Partial<Record<VariableSlug, DepthSettings>>

export const defaultDepthSettings: DepthSettings = { cutAt2m: true, inferMinMax: false }

export function isDefaultDepthSettings(settings: DepthSettings): boolean {
  return (
    settings.cutAt2m === defaultDepthSettings.cutAt2m &&
    settings.inferMinMax === defaultDepthSettings.inferMinMax
  )
}

export function toDepthChart(result: DepthProfileResult, options: DepthChartOptions) {
  const range = new Range()

  const series = result.data.map(({ t, v }) => {
    const data: [number, number][] = []
    v.forEach((value, i) => {
      const depth = result.depths_m[i]
      if (value == null || !Number.isFinite(value) || !Number.isFinite(depth)) return
      data.push([value, depth])
      range.encompass(value)
    })
    return { name: t.slice(11, 16), data }
  })

  if (range.isEmpty) return null

  const overrideMinMax = options.inferMinMax ? range.padIfConstant().toTuple() : undefined
  const depthRange: [number, number] = [0, 2]

  return {
    axisX: { name: options.label, overrideMinMax },
    axisY: { name: 'Depth (m)', overrideMinMax: options.cutAt2m ? depthRange : undefined },
    series
  }
}
