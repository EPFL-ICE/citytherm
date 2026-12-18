import { getSimulationPresetsForScenarioSlug } from '@/lib/simulation/simulationResultPlanesUtils'
import { getDepthProfilePoints, resolvePoint } from '@/lib/workspace/locations'
import { describe, expect, it } from 'vitest'
import { deep, human, leeward, points, underground } from './fixtures'

it.each([
  ['S0', 17],
  ['S1_1', 31],
  ['S6_6', 31]
] as const)('places the canopy plane one metre above the roof for %s', (scenario, height) => {
  const canopy = getSimulationPresetsForScenarioSlug(scenario).horizontal_building_canopy
  expect(canopy.plane.position.y).toBe(height)
  expect(canopy.name).toContain(`(${height} m)`)
})

describe('resolvePoint', () => {
  it('prefers an explicit selection over the plane', () => {
    expect(resolvePoint(points, leeward.s, human.p)).toBe(leeward)
  })

  it('falls back to a point matching the plane', () => {
    expect(resolvePoint(points, 'missing', human.p)).toBe(human)
  })

  it('falls back to the first point when no plane matches', () => {
    expect(resolvePoint(points, null, 'vertical_mid_building')).toBe(deep)
  })

  it('returns null without points', () => {
    expect(resolvePoint([], human.s, human.p)).toBeNull()
  })
})

describe('getDepthProfilePoints', () => {
  it('excludes above-ground points even when they have depth data', () => {
    expect(getDepthProfilePoints([{ ...human, d: ['SoilTemp'] }])).toEqual([])
  })

  it('excludes points without depth data', () => {
    expect(getDepthProfilePoints([{ ...underground, d: [] }])).toEqual([])
  })

  it('keeps the shallowest eligible point at each position regardless of depth order', () => {
    expect(getDepthProfilePoints(points)).toEqual([underground, leeward])
    expect(getDepthProfilePoints([underground, deep])).toEqual([underground])
  })
})
