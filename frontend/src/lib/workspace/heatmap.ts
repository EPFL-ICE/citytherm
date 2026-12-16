import {
  getMinMax,
  getMinMaxAcrossMultipleScenarios
} from '@/components/simulation/heatmap/heatmapUtils'
import type { ExpectedValueRange } from '@/lib/simulation/graphAxis'
import type { Matrix } from './results'

export function subtractMatrices(scenario: Matrix, reference: Matrix): Matrix {
  return scenario.map((row, i) =>
    row.map((value, j) => {
      const baseline = reference[i]?.[j]
      return value == null || baseline == null ? null : value - baseline
    })
  )
}

export function getMatrixRange(matrix: Matrix): ExpectedValueRange | null {
  const { min, max } = getMinMax(matrix)
  if (!Number.isFinite(min) || !Number.isFinite(max)) return null
  return { min, max }
}

export function mergeRanges(ranges: Iterable<ExpectedValueRange>): ExpectedValueRange | undefined {
  let min = Infinity
  let max = -Infinity

  for (const range of ranges) {
    min = Math.min(min, range.min)
    max = Math.max(max, range.max)
  }

  if (!Number.isFinite(min) || !Number.isFinite(max)) return undefined
  return { min, max }
}

export function getSharedRange(matrices: Matrix[]): ExpectedValueRange {
  const { min, max } = getMinMaxAcrossMultipleScenarios(matrices)
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: 0, max: 1 }
  return { min, max }
}

export function getSymmetricRange(difference: Matrix): ExpectedValueRange {
  const { min, max } = getSharedRange([difference])
  const limit = Math.max(Math.abs(min), Math.abs(max))
  return { min: -limit, max: limit }
}
