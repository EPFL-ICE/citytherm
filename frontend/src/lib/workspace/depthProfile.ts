import type { DepthProfileResult } from './results'

export interface DepthChartOptions {
  label: string
  cutAt2m: boolean
  inferMinMax: boolean
}

export function toDepthChart(result: DepthProfileResult, options: DepthChartOptions) {
  let min = Infinity
  let max = -Infinity

  const series = result.data.map(({ t, v }) => {
    const data: [number, number][] = []
    v.forEach((value, i) => {
      const depth = result.depths_m[i]
      if (value == null || !Number.isFinite(value) || !Number.isFinite(depth)) return
      data.push([value, depth])
      min = Math.min(min, value)
      max = Math.max(max, value)
    })
    return { name: t.slice(11, 16), data }
  })

  if (!Number.isFinite(min)) return null

  const range: [number, number] = min === max ? [min - 0.1, max + 0.1] : [min, max]
  const depthRange: [number, number] = [0, 2]

  return {
    axisX: { name: options.label, overrideMinMax: options.inferMinMax ? range : undefined },
    axisY: { name: 'Depth (m)', overrideMinMax: options.cutAt2m ? depthRange : undefined },
    series
  }
}
