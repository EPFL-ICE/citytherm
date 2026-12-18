import type { LocationSelection, TimeSeriesPoint } from '@/lib/workspace/locations'
import { VariableCatalog } from '@/lib/workspace/variables'
import { describe, expect, it } from 'vitest'

const catalog = new VariableCatalog({
  categories: {
    other: { name: 'Other', variables: ['surface', 'wall', 'soil'] },
    comfort: { name: 'Comfort', variables: ['PET'] },
    atmospheric: { name: 'Atmospheric', variables: ['T'] }
  },
  variables: {
    T: {
      long_name: 'Air Temperature',
      units: '°C',
      available_at: [0.2, 17],
      category_slug: 'atmospheric'
    },
    PET: {
      long_name: 'PET',
      units: '°C',
      available_at: [17],
      category_slug: 'comfort'
    },
    surface: {
      long_name: 'Surface',
      units: '',
      available_at: [0.2],
      category_slug: 'other',
      group: 'surface_level'
    },
    wall: {
      long_name: 'Wall',
      units: '',
      available_at: [0.2],
      category_slug: 'other',
      group: 'building_data'
    },
    soil: {
      long_name: 'Soil Temperature',
      units: '°C',
      available_at: [-0.25],
      category_slug: 'other'
    }
  }
})

const ground: LocationSelection = { mode: 'plane', plane: 'horizontal_ground' }
const point: TimeSeriesPoint = {
  s: 'ground',
  n: 'Ground',
  c: [0, 0, 0.2],
  p: 'horizontal_ground',
  v: ['T', 'PET', 'surface'],
  d: []
}

describe('VariableCatalog', () => {
  it('orders and renames known categories and keeps additional categories last', () => {
    expect(catalog.categories).toEqual([
      { slug: 'atmospheric', name: 'Atmosphere', variables: ['T'] },
      { slug: 'comfort', name: 'Thermal comfort', variables: ['PET'] },
      { slug: 'other', name: 'Other', variables: ['surface', 'wall', 'soil'] }
    ])
  })

  it('adds units only when present', () => {
    expect(catalog.getLabel('T')).toBe('Air Temperature (°C)')
    expect(catalog.getLabel('surface')).toBe('Surface')
  })

  it('collapses only complete multi-variable groups in catalog order', () => {
    expect(catalog.collapseVariableNamesIntoFullGroups(['soil', 'T', 'wall', 'surface'])).toEqual([
      'Air Temperature',
      'Other'
    ])
    expect(catalog.collapseVariableNamesIntoFullGroups(['soil', 'surface'])).toEqual([
      'Surface',
      'Soil Temperature'
    ])
  })

  it.each(['unknown', 'toString'])('handles unknown slug %s', (slug) => {
    expect(catalog.getLabel(slug)).toBe(slug)
    expect(catalog.isAvailable(slug, ground, null)).toBe(false)
  })

  it('matches any plane height while excluding surface and building groups', () => {
    const vertical: LocationSelection = { mode: 'plane', plane: 'vertical_mid_canyon' }
    expect(catalog.getAvailableSlugs(ground, null)).toEqual(new Set(['T']))
    expect(catalog.getAvailableSlugs(vertical, null)).toEqual(new Set(['T', 'PET']))
  })

  it('requires both the point height and membership in its time series list', () => {
    const location: LocationSelection = { mode: 'point', point: point.s }
    expect(catalog.getAvailableSlugs(location, point)).toEqual(new Set(['T', 'surface']))
  })

  it('uses the depth list independently of the time series list', () => {
    const underground: TimeSeriesPoint = {
      s: 'underground',
      n: 'Underground',
      c: [0, 0, -0.25],
      p: 'horizontal_underground',
      v: [],
      d: ['soil', 'T']
    }
    const location: LocationSelection = { mode: 'depthPoint', point: underground.s }
    expect(catalog.getAvailableSlugs(location, underground)).toEqual(new Set(['soil']))
    expect(catalog.isAvailable('soil', { mode: 'point', point: underground.s }, underground)).toBe(
      false
    )
  })

  it('has no available variables while the selected point is unresolved', () => {
    expect(catalog.getAvailableSlugs({ mode: 'point', point: point.s }, null).size).toBe(0)
  })
})
