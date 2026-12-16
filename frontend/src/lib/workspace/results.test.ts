import { describe, expect, it } from 'vitest'
import { toDepthChart } from './depthProfile'
import {
  getMatrixRange,
  getSharedRange,
  getSymmetricRange,
  mergeRanges,
  subtractMatrices
} from './heatmap'
import { toTimeSeriesChart } from './timeSeries'

describe('workspace maps', () => {
  it('reports only finite matrix ranges and merges the remaining contributions', () => {
    expect(getMatrixRange([])).toBeNull()
    expect(getMatrixRange([[null]])).toBeNull()
    expect(
      getMatrixRange([
        [null, 0],
        [3, -2]
      ])
    ).toEqual({ min: -2, max: 3 })
    expect(getMatrixRange([[5]])).toEqual({ min: 4.9, max: 5.1 })

    const ranges = new Map([
      ['S0', { min: -2, max: 3 }],
      ['S3_3', { min: 1, max: 6 }]
    ])
    expect(mergeRanges(ranges.values())).toEqual({ min: -2, max: 6 })
    ranges.clear()
    expect(mergeRanges(ranges.values())).toBeUndefined()
  })

  it('subtracts the reference, preserving missing cells in either matrix', () => {
    const scenario = [
      [3, 0, null],
      [2, 5]
    ]
    const reference = [[1, 4, 0], [null]]
    const difference = subtractMatrices(scenario, reference)
    expect(difference).toEqual([
      [2, -4, null],
      [null, null]
    ])
    expect(getSymmetricRange(difference)).toEqual({ min: -4, max: 4 })
    expect(getSharedRange([scenario, reference])).toEqual({ min: 0, max: 5 })
  })

  it('keeps a finite, non-empty scale for empty, missing and constant values', () => {
    for (const matrix of [[], [[null]], [[0]], [[3, 3]]]) {
      const { min, max } = getSymmetricRange(matrix)
      expect(Number.isFinite(max)).toBe(true)
      expect(max).toBeGreaterThan(0)
      expect(min).toBe(-max)
    }
  })
})

it('aligns scenarios by time, dropping missing samples and preserving zeros', () => {
  const a = {
    data: [
      { t: '01:00:00', v: 0 },
      { t: '02:00:00', v: 7 },
      { t: '03:00:00', v: null },
      { t: '04:00:00', v: 2 }
    ]
  }
  const b = {
    data: [
      { t: '04:00:00', v: 5 },
      { t: '03:00:00', v: 3 },
      { t: '01:00:00', v: 1 }
    ]
  }
  expect(
    toTimeSeriesChart([
      { scenario: 'A', result: a },
      { scenario: 'B', result: b }
    ])
  ).toEqual({
    axisX: { name: 'Time', slots: [{ name: '01:00' }, { name: '04:00' }] },
    series: [
      { name: 'A', data: [0, 2] },
      { name: 'B', data: [1, 5] }
    ]
  })
})

it('pairs values with their original depth and applies the requested bounds', () => {
  const result = {
    depths_m: [0.25, 1.25, 3.25],
    data: [{ t: '2025-07-01 24:00:58', v: [18, null, 16] }]
  }
  const options = { label: 'Temperature', cutAt2m: true, inferMinMax: true }
  expect(toDepthChart(result, options)).toEqual({
    axisX: { name: 'Temperature', overrideMinMax: [16, 18] },
    axisY: { name: 'Depth (m)', overrideMinMax: [0, 2] },
    series: [
      {
        name: '24:00',
        data: [
          [18, 0.25],
          [16, 3.25]
        ]
      }
    ]
  })
  const full = toDepthChart(result, { ...options, cutAt2m: false, inferMinMax: false })
  expect(full?.axisX.overrideMinMax).toBeUndefined()
  expect(full?.axisY.overrideMinMax).toBeUndefined()
  expect(toDepthChart({ ...result, data: [] }, options)).toBeNull()
})
