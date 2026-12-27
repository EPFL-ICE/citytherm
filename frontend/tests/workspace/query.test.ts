import { fromWorkspaceQuery, toWorkspaceQuery } from '@/lib/workspace/query'
import { expect, it } from 'vitest'

it('round-trips independent and custom scales in one parameter', () => {
  const query = {
    plotType: 'map',
    variables: 'T;PET',
    scenarios: 'S0;S3_3',
    plane: 'horizontal_human_height',
    time: 'time_12',
    mapScales: 'T:custom:-3.5:0;PET:independent'
  }
  const state = fromWorkspaceQuery(query)
  expect(state).toMatchObject({
    mapScales: { T: { mode: 'custom', min: -3.5, max: 0 }, PET: { mode: 'independent' } }
  })
  expect(toWorkspaceQuery(state)).toEqual(query)
})

it('omits defaults and keeps scales out of other plot types', () => {
  const mapScales = { T: { mode: 'common' } } as const
  expect(toWorkspaceQuery({ plotType: 'map', mapScales })).toEqual({ plotType: 'map' })
  for (const plotType of ['differenceMap', 'timeSeries', 'depthProfile']) {
    const state = fromWorkspaceQuery({ plotType, mapScales: 'T:custom:0:1' })
    expect(state).not.toHaveProperty('mapScales')
  }
})

it.each([
  'T:custom:0:',
  'T:custom: :2',
  'T:custom:3:2',
  'T:custom:1:1',
  'T:custom:NaN:2',
  'T:custom:1:Infinity',
  'T:custom:1:2:3',
  'T:independent:0',
  'T:unknown',
  ':independent'
])('ignores malformed entry %s without dropping valid overrides', (entry) => {
  const state = fromWorkspaceQuery({ mapScales: `${entry};PET:independent` })
  expect(toWorkspaceQuery(state).mapScales).toBe('PET:independent')
})

it.each([
  { cutAt2m: true, inferMinMax: false, encoded: undefined },
  { cutAt2m: false, inferMinMax: false, encoded: 'SoilTemp:full:fixed' },
  { cutAt2m: true, inferMinMax: true, encoded: 'SoilTemp:2m:infer' },
  { cutAt2m: false, inferMinMax: true, encoded: 'SoilTemp:full:infer' }
])('encodes depth axes as $encoded', ({ cutAt2m, inferMinMax, encoded }) => {
  const depthSettings = { SoilTemp: { cutAt2m, inferMinMax } }
  const query = toWorkspaceQuery({ plotType: 'depthProfile', depthSettings })
  if (encoded === undefined) {
    expect(query).toEqual({ plotType: 'depthProfile' })
    expect(fromWorkspaceQuery({ plotType: 'depthProfile' })).not.toHaveProperty('depthSettings')
  } else {
    const expected = { plotType: 'depthProfile', depthSettings: encoded }
    expect(query).toEqual(expected)
    expect(fromWorkspaceQuery(expected)).toMatchObject({ depthSettings })
  }
})

it('keeps valid depth settings in order and skips malformed entries', () => {
  const state = fromWorkspaceQuery({
    plotType: 'depthProfile',
    depthSettings: [
      'SoilTemp:2m:infer',
      'A:full',
      'B:3m:fixed',
      'C:full:auto',
      'D:full:infer:',
      ':full:infer',
      'SoilMoisture:full:fixed'
    ].join(';')
  })
  expect(toWorkspaceQuery(state).depthSettings).toBe('SoilTemp:2m:infer;SoilMoisture:full:fixed')
})

it('ignores repeated depth parameters and depth settings on other plot types', () => {
  const depthSettings = 'SoilTemp:full:infer'
  const repeated = fromWorkspaceQuery({
    plotType: 'depthProfile',
    depthSettings: [depthSettings, depthSettings]
  })
  expect(repeated).not.toHaveProperty('depthSettings')
  for (const plotType of ['map', 'differenceMap', 'timeSeries']) {
    expect(fromWorkspaceQuery({ plotType, depthSettings })).not.toHaveProperty('depthSettings')
  }
})
