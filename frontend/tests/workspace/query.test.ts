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
