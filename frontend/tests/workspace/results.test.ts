import { toDepthChart } from '@/lib/workspace/depthProfile'
import { toTimeSeriesChart } from '@/lib/workspace/timeSeries'
import { expect, it } from 'vitest'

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

it('pads constant depth values after excluding invalid samples and depths', () => {
  const result = {
    depths_m: [0.25, 0.75, NaN, 1.25],
    data: [{ t: '2025-07-01 12:00:00', v: [0, Infinity, 12, 0] }]
  }
  const options = { label: 'Temperature', cutAt2m: false, inferMinMax: true }
  const chart = toDepthChart(result, options)
  expect(chart?.axisX.overrideMinMax).toEqual([-0.1, 0.1])
  expect(chart?.series[0].data).toEqual([
    [0, 0.25],
    [0, 1.25]
  ])
})
