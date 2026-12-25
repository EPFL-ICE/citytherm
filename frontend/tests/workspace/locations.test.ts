import { getSimulationPresetsForScenarioSlug } from '@/lib/simulation/simulationResultPlanesUtils'
import { getDepthProfilePoints, getPointDescription, resolvePoint } from '@/lib/workspace/locations'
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

it('keeps the existing underground map depths in the labels', () => {
  const planes = getSimulationPresetsForScenarioSlug()
  expect(planes.horizontal_underground.name).toBe('Horizontal - Underground (-0.2 m)')
  expect(planes.horizontal_underground_deep.name).toBe('Horizontal - Underground (-1 m)')
})

describe('getPointDescription', () => {
  it.each([
    [deep, 'Soil temperature'],
    [underground, 'Soil temperature'],
    [human, 'Air, radiation and comfort'],
    [{ ...human, p: 'horizontal_ground' }, 'Surface energy balance'],
    [{ ...human, p: 'horizontal_building_canopy' }, 'Air above the roof']
  ] as const)('describes the point on $0.p', (point, description) => {
    expect(getPointDescription(point)).toBe(description)
  })

  it.each([
    ['building_facade_windward', 'Façade energy budget, average over the wall'],
    ['building_facade_leeward', 'Façade energy budget, average over the wall'],
    ['building_roof', 'Roof energy budget, average over the roof']
  ])('describes the surface average for %s', (slug, description) => {
    expect(getPointDescription({ ...human, s: slug, p: null })).toBe(description)
  })

  it.each([8, 15])('describes canyon mid-height at %i m', (height) => {
    for (const side of ['windward', 'leeward']) {
      const description = getPointDescription({
        ...human,
        s: `urban_canyon_${side}_mid_height`,
        c: [118, 100, height],
        p: null
      })
      expect(description).toBe('Air at mid-building height')
    }
  })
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
