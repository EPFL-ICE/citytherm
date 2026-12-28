import type { LocationSelection, TimeSeriesPoint } from '@/lib/workspace/locations'
import {
  getDisabledReason,
  getEnabledVariableSlugs,
  VariableCatalog
} from '@/lib/workspace/variables'
import { describe, expect, it } from 'vitest'

const catalog = new VariableCatalog({
  categories: {
    comfort: { name: 'Thermal comfort', variables: ['PET'] },
    atmospheric: { name: 'Atmosphere', variables: ['T'] },
    ground_surface: { name: 'Ground surface', variables: ['surface'] },
    facade: {
      name: 'Building façade (façade average)',
      variables: ['$Fac_WallTempNode1Outside']
    },
    roof: {
      name: 'Roof surface (roof average)',
      variables: ['ZFac_WallTempNode1Outside']
    },
    soil: { name: 'Soil', variables: ['soil'] }
  },
  variables: {
    T: {
      long_name: 'Air temperature',
      units: '°C',
      available_at: [0.2, 1.4, 8, 15, 17, 31],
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
      category_slug: 'ground_surface',
      group: 'surface_level'
    },
    $Fac_WallTempNode1Outside: {
      long_name: 'Façade surface temperature',
      units: '°C',
      available_at: [1.4, 16, 17, 30, 31],
      category_slug: 'facade',
      group: 'building_data'
    },
    ZFac_WallTempNode1Outside: {
      long_name: 'Roof surface temperature',
      units: '°C',
      available_at: [1.4, 16, 17, 30, 31],
      category_slug: 'roof',
      group: 'building_data'
    },
    soil: {
      long_name: 'Soil temperature',
      units: '°C',
      available_at: [-0.25],
      category_slug: 'soil'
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

function enabledSlugs(location: LocationSelection, point: TimeSeriesPoint | null) {
  return getEnabledVariableSlugs(catalog.getAvailableVariables(location, point))
}

describe('VariableCatalog', () => {
  it('preserves category names and order from the exporter', () => {
    expect(catalog.categories.map((category) => category.name)).toEqual([
      'Thermal comfort',
      'Atmosphere',
      'Ground surface',
      'Building façade (façade average)',
      'Roof surface (roof average)',
      'Soil'
    ])
  })

  it('adds units only when present', () => {
    expect(catalog.getLabel('T')).toBe('Air temperature (°C)')
    expect(catalog.getLabel('surface')).toBe('Surface')
  })

  it('distinguishes façade and roof labels', () => {
    expect(catalog.getLabel('$Fac_WallTempNode1Outside')).toBe('Façade surface temperature (°C)')
    expect(catalog.getLabel('ZFac_WallTempNode1Outside')).toBe('Roof surface temperature (°C)')
  })

  it('keeps single-variable names in catalog order without units', () => {
    expect(
      catalog.collapseVariableNamesIntoFullGroups(['soil', 'T'], new Set(['T', 'soil']))
    ).toEqual(['Air temperature', 'Soil temperature'])
  })

  it('collapses all available SW variables into one group', () => {
    const air = ['QSWDir', 'QSWDiff', 'QSWRefl']
    const surface = ['QSWDirHor', 'QSWDiffHor', 'QSWReflRecHor']
    const variables = [...air, ...surface]

    const swCatalog = new VariableCatalog({
      categories: {
        sw_radiation: { name: 'SW radiation', variables }
      },
      variables: Object.fromEntries(
        variables.map((slug) => [
          slug,
          {
            long_name: slug,
            units: 'W/m²',
            available_at: [],
            category_slug: 'sw_radiation'
          }
        ])
      )
    })

    expect(swCatalog.collapseVariableNamesIntoFullGroups(air, new Set(air))).toEqual([
      'SW radiation'
    ])
    expect(swCatalog.collapseVariableNamesIntoFullGroups(surface, new Set(surface))).toEqual([
      'SW radiation'
    ])
    expect(
      swCatalog.collapseVariableNamesIntoFullGroups(['QSWDir', 'QSWDiff'], new Set(air))
    ).toEqual(['QSWDir', 'QSWDiff'])
  })

  it.each(['unknown', 'toString'])('handles unknown slug %s', (slug) => {
    expect(catalog.getLabel(slug)).toBe(slug)
    expect(catalog.getVariableDisabledReason(slug, ground, null)?.message).toBe(
      'This variable is missing from the catalog.'
    )
  })

  it('keeps every category and gives disabled groups their location notes', () => {
    const groups = catalog.getAvailableVariables(ground, null)
    const state = {
      plotType: 'map' as const,
      scenarios: ['S0'],
      plane: 'horizontal_ground' as const,
      time: 'time_7',
      variables: ['T']
    }
    expect(groups.map((group) => [group.slug, getDisabledReason(group, state)?.message])).toEqual([
      [
        'comfort',
        'Use a map at Pedestrian height (1.4 m) or a vertical map above ground. In Time series, choose a 1.4 m canyon point.'
      ],
      ['atmospheric', undefined],
      ['ground_surface', 'In Time series, choose a 0.2 m canyon point.'],
      ['facade', 'In Time series, choose the windward or leeward Building façade.'],
      ['roof', 'In Time series, choose Building roof.'],
      [
        'soil',
        'Use an underground map or Depth profile. In Time series, choose an underground canyon point.'
      ]
    ])
    expect(groups[1].variables).toEqual([{ slug: 'T', label: 'Air temperature (°C)' }])
    const soil = groups.find((group) => group.slug === 'soil')!
    expect(getDisabledReason(soil, state)?.easiestFix).toEqual({
      ...state,
      plane: 'horizontal_underground',
      variables: ['T', 'soil']
    })
    const surface = groups.find((group) => group.slug === 'ground_surface')!
    expect(getDisabledReason(surface, state)?.easiestFix).toEqual({
      plotType: 'timeSeries',
      scenarios: ['S0'],
      point: 'urban_canyon_windward_ground',
      variables: ['T', 'surface']
    })
  })

  it('provides the same-side point and the complete group in the explanation', () => {
    const slugs = ['SensHeatFlux', 'LatentHeatFlux', 'SoilHeatFlux']
    const fluxes = new VariableCatalog({
      categories: { heat_fluxes: { name: 'Surface heat fluxes', variables: slugs } },
      variables: Object.fromEntries(
        slugs.map((slug) => [
          slug,
          {
            long_name: slug,
            units: 'W/m²',
            available_at: [0.2],
            group: 'surface_level',
            category_slug: 'heat_fluxes'
          }
        ])
      )
    })
    const leeward = { ...point, s: 'urban_canyon_leeward_human_height' }
    const [group] = fluxes.getAvailableVariables({ mode: 'point', point: leeward.s }, leeward)
    const state = {
      plotType: 'timeSeries' as const,
      point: leeward.s,
      scenarios: ['S0'],
      variables: []
    }
    expect(getDisabledReason(group, state)).toEqual({
      message: 'In Time series, choose a 0.2 m canyon point.',
      easiestFix: { ...state, point: 'urban_canyon_leeward_ground', variables: slugs }
    })
  })

  it('only explains SW radiation as a group when neither air nor surface is available', () => {
    const shared = { units: 'W/m²', available_at: [0.2], category_slug: 'sw_radiation' }
    const sw = new VariableCatalog({
      categories: { sw_radiation: { name: 'SW radiation', variables: ['air', 'surface'] } },
      variables: {
        air: { ...shared, long_name: 'Air' },
        surface: { ...shared, long_name: 'Surface', group: 'surface_level' }
      }
    })

    const [mapGroup] = sw.getAvailableVariables(ground, null)
    expect(getDisabledReason(mapGroup, { plotType: 'map', variables: [] })).toBeUndefined()
    expect(mapGroup.variables.map((v) => v.disabledReason?.message)).toEqual([
      undefined,
      'In Time series, choose a 0.2 m canyon point.'
    ])

    const [pointGroup] = sw.getAvailableVariables({ mode: 'point', point: point.s }, point)
    expect(
      getDisabledReason(pointGroup, { plotType: 'timeSeries', scenarios: ['S0'], variables: [] })
    ).toBeUndefined()
    expect(pointGroup.variables.map((v) => v.disabledReason?.message)).toEqual([
      'Use an above-ground map. In Time series, choose a 1.4 m canyon point.',
      undefined
    ])

    const [soilGroup] = sw.getAvailableVariables(
      { mode: 'plane', plane: 'horizontal_underground' },
      null
    )
    expect(getDisabledReason(soilGroup, { plotType: 'map', variables: [] })?.message).toBe(
      'Use an above-ground map. In Time series, choose a canyon point at 0.2 m or 1.4 m.'
    )
  })

  it('matches any plane height while excluding surface and building groups', () => {
    const vertical: LocationSelection = { mode: 'plane', plane: 'vertical_mid_canyon' }
    expect(enabledSlugs(ground, null)).toEqual(new Set(['T']))
    expect(enabledSlugs(vertical, null)).toEqual(new Set(['T', 'PET']))
  })

  it('requires both the point height and membership in its time series list', () => {
    const location: LocationSelection = { mode: 'point', point: point.s }
    expect(enabledSlugs(location, point)).toEqual(new Set(['T', 'surface']))
  })

  it.each([8, 15])('supports atmospheric variables at %s m', (height) => {
    const canyon: TimeSeriesPoint = {
      s: 'urban_canyon_windward_mid_height',
      n: `Urban canyon, windward (${height} m)`,
      c: [118, 100, height],
      p: null,
      v: ['T'],
      d: []
    }

    const location: LocationSelection = {
      mode: 'point',
      point: canyon.s
    }

    expect(enabledSlugs(location, canyon)).toEqual(new Set(['T']))
  })

  it.each([16, 30])('supports roof variables at %s m', (height) => {
    const roof: TimeSeriesPoint = {
      s: 'building_roof',
      n: `Building roof (${height} m)`,
      c: [118, 118, height],
      p: null,
      v: ['ZFac_WallTempNode1Outside'],
      d: []
    }

    const location: LocationSelection = {
      mode: 'point',
      point: roof.s
    }

    expect(enabledSlugs(location, roof)).toEqual(new Set(['ZFac_WallTempNode1Outside']))
  })

  it('distinguishes façade and air variables at identical coordinates', () => {
    const air: TimeSeriesPoint = {
      s: 'urban_canyon_windward_human_height',
      n: 'Urban canyon, windward (1.4 m)',
      c: [118, 100, 1.4],
      p: 'horizontal_human_height',
      v: ['T'],
      d: []
    }

    const facade: TimeSeriesPoint = {
      s: 'building_facade_windward',
      n: 'Building façade, windward',
      c: [118, 100, 1.4],
      p: null,
      v: ['$Fac_WallTempNode1Outside'],
      d: []
    }

    expect(enabledSlugs({ mode: 'point', point: air.s }, air)).toEqual(new Set(['T']))
    expect(enabledSlugs({ mode: 'point', point: facade.s }, facade)).toEqual(
      new Set(['$Fac_WallTempNode1Outside'])
    )
    expect(
      catalog.getVariableDisabledReason('T', { mode: 'point', point: facade.s }, facade)?.message
    ).toBe(
      'Use an above-ground map. In Time series, choose an above-ground canyon point or Building canopy.'
    )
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
    expect(enabledSlugs(location, underground)).toEqual(new Set(['soil']))
    expect(
      catalog.getVariableDisabledReason(
        'soil',
        { mode: 'point', point: underground.s },
        underground
      )?.message
    ).toContain('Depth profile')
  })

  it('has no available variables while the selected point is unresolved', () => {
    const groups = catalog.getAvailableVariables({ mode: 'point', point: point.s }, null)
    expect(getEnabledVariableSlugs(groups).size).toBe(0)
    expect(
      groups.every((group) =>
        group.variables.every(
          (v) => v.disabledReason?.message === 'No point selected under Location.'
        )
      )
    ).toBe(true)
  })
})
