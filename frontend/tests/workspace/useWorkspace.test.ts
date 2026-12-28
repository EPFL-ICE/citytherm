import { useWorkspace } from '@/composables/useWorkspace'
import type { TimeSeriesPoint } from '@/lib/workspace/locations'
import { VariableCatalog } from '@/lib/workspace/variables'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, shallowRef } from 'vue'
import { catalogData, deep, human, leeward, points, underground } from './fixtures'

const catalog = shallowRef<VariableCatalog>()
const pointsByScenario = shallowRef<Record<string, TimeSeriesPoint[]>>({})

vi.mock('@/queries/workspace/useVariablesQuery', () => ({
  useVariablesQuery: () => ({ data: catalog, error: null })
}))

vi.mock('@/queries/workspace/useTimeSeriesPointsQuery', () => ({
  useTimeSeriesPointsQuery: (scenario: () => string | null) => ({
    data: computed(() => {
      const slug = scenario()
      return slug ? pointsByScenario.value[slug] : undefined
    })
  })
}))

describe('useWorkspace', () => {
  beforeEach(() => {
    catalog.value = new VariableCatalog(catalogData)
    pointsByScenario.value = { S3_3: points, S0: [human] }
  })

  it('initializes the S0 air temperature map', () => {
    const workspace = useWorkspace()
    expect(workspace.plotType).toBe('map')
    expect(workspace.scenarios).toEqual({ mode: 'multiple', scenarios: ['S0'] })
    expect(workspace.location).toEqual({ mode: 'plane', plane: human.p })
    expect(workspace.time).toBe('time_12')
    expect(workspace.variables).toEqual(['T'])
  })

  it('retains hidden scales, replaces active ones and clears old preferences on import', () => {
    const workspace = useWorkspace()
    workspace.variables = ['T', 'PET']
    workspace.mapScales = { PET: { mode: 'independent' } }
    workspace.variables = ['T']
    expect(workspace.canonicalState).not.toHaveProperty('mapScales')

    workspace.mapScales = { T: { mode: 'custom', min: 18, max: 36 } }
    workspace.variables = ['T', 'PET']
    const scales = { T: { mode: 'custom', min: 18, max: 36 }, PET: { mode: 'independent' } }
    expect(workspace.mapScales).toEqual(scales)

    workspace.plotType = 'differenceMap'
    expect(workspace.canonicalState).not.toHaveProperty('mapScales')
    workspace.plotType = 'map'
    expect(workspace.mapScales).toEqual(scales)

    workspace.mapScales = { ...workspace.mapScales, T: { mode: 'common' } }
    expect(workspace.mapScales).toEqual({ PET: { mode: 'independent' } })
    workspace.variables = ['T']
    workspace.importState({})
    workspace.variables = ['T', 'PET']
    expect(workspace.mapScales).toEqual({})
  })

  it('keeps depth settings by variable across selections until the next import', () => {
    const variables = ['SoilTemp', 'SoilMoisture']
    catalog.value = new VariableCatalog({
      categories: { soil: { name: 'Soil', variables } },
      variables: {
        SoilTemp: catalogData.variables.SoilTemp,
        SoilMoisture: { ...catalogData.variables.SoilTemp, long_name: 'Soil moisture', units: '%' }
      }
    })
    const location = { ...underground, d: variables }
    pointsByScenario.value = { S3_3: [location, leeward], S0: [location] }
    const workspace = useWorkspace()
    const selection = { plotType: 'depthProfile', scenario: 'S3_3', variables } as const
    workspace.importState(selection)

    const temperature = { cutAt2m: false, inferMinMax: true }
    const moisture = { cutAt2m: true, inferMinMax: true }
    workspace.depthSettings = { SoilMoisture: moisture, SoilTemp: temperature }
    expect(Object.keys(workspace.depthSettings)).toEqual(variables)

    workspace.point = leeward.s
    expect(workspace.depthSettings).toEqual({ SoilTemp: temperature })
    workspace.depthSettings = { SoilTemp: { cutAt2m: true, inferMinMax: false } }
    expect(workspace.canonicalState).not.toHaveProperty('depthSettings')

    workspace.scenarios = { mode: 'single', scenario: 'S0' }
    expect(workspace.depthSettings).toEqual({ SoilMoisture: moisture })
    workspace.variables = ['SoilTemp']
    expect(workspace.canonicalState).not.toHaveProperty('depthSettings')
    workspace.variables = variables
    workspace.plotType = 'map'
    expect(workspace.canonicalState).not.toHaveProperty('depthSettings')
    workspace.plotType = 'depthProfile'
    expect(workspace.canonicalState).toMatchObject({ depthSettings: { SoilMoisture: moisture } })

    workspace.importState(selection)
    expect(workspace.depthSettings).toEqual({})
  })

  describe('importState', () => {
    it('resets all preferences, including those hidden by the current plot', () => {
      const workspace = useWorkspace()
      workspace.scenarios = { mode: 'compareToReference', scenario: 'S0', reference: 'S2_1' }
      workspace.plane = underground.p
      workspace.time = 'time_15'
      workspace.variables = ['SoilTemp']
      workspace.plotType = 'timeSeries'
      workspace.scenarios = { mode: 'multiple', scenarios: ['S0', 'S3_3'] }
      workspace.point = deep.s
      workspace.plotType = 'depthProfile'
      workspace.point = leeward.s

      workspace.importState({})
      const fresh = useWorkspace()
      expect(workspace.canonicalState).toStrictEqual(fresh.canonicalState)
      for (const plot of ['map', 'timeSeries', 'depthProfile'] as const) {
        workspace.plotType = plot
        fresh.plotType = plot
        expect(workspace.canonicalState).toStrictEqual(fresh.canonicalState)
      }
    })

    it('copies a difference map between workspaces', () => {
      const source = useWorkspace()
      const state = {
        plotType: 'differenceMap' as const,
        scenario: 'S0',
        reference: 'S2_1',
        plane: underground.p,
        time: 'time_15',
        variables: ['SoilTemp']
      }
      source.importState(state)
      const target = useWorkspace()
      target.importState(source.canonicalState)
      expect(target.canonicalState).toStrictEqual(state)
    })

    it('copies ordered arrays and preserves explicitly empty selections', () => {
      const workspace = useWorkspace()
      const scenarios = ['S0', 'S3_3']
      const variables = ['PET', 'T']
      workspace.importState({ plotType: 'map', scenarios, variables })
      scenarios.reverse()
      variables.reverse()
      expect(workspace.canonicalState).toMatchObject({
        scenarios: ['S0', 'S3_3'],
        variables: ['PET', 'T']
      })

      workspace.importState({ plotType: 'map', variables: [] })
      expect(workspace.variables).toEqual([])
      workspace.importState({ plotType: 'map', scenarios: [] })
      expect(workspace.canonicalState).toStrictEqual({ plotType: 'map', scenarios: [] })
    })

    it('keeps imported preferences when the current scenario requires a fallback', () => {
      const workspace = useWorkspace()
      workspace.importState({
        plotType: 'timeSeries',
        scenarios: ['S0'],
        point: deep.s,
        variables: ['SoilTemp']
      })
      expect(workspace.canonicalState).toMatchObject({ point: human.s, variables: [] })
      workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3'] }
      expect(workspace.canonicalState).toMatchObject({ point: deep.s, variables: ['SoilTemp'] })
    })

    it('resolves only the latest import when metadata arrives', () => {
      pointsByScenario.value = {}
      catalog.value = undefined
      const workspace = useWorkspace()
      workspace.importState({ plotType: 'timeSeries', scenarios: ['S0'], point: deep.s })
      const selection = { plotType: 'depthProfile', scenario: 'S3_3' } as const
      const depthSettings = { SoilTemp: { cutAt2m: false, inferMinMax: true } }
      const state = { ...selection, point: leeward.s, variables: ['SoilTemp'], depthSettings }
      workspace.importState(state)
      expect(workspace.canonicalState).toStrictEqual(selection)

      pointsByScenario.value = { S0: [human], S3_3: points }
      expect(workspace.canonicalState).toStrictEqual({ ...selection, point: leeward.s })
      catalog.value = new VariableCatalog(catalogData)
      expect(workspace.canonicalState).toStrictEqual(state)

      workspace.plotType = 'timeSeries'
      expect(workspace.point).toBe(human.s)
    })
  })

  it('exposes only the active plot settings in selection order', () => {
    const workspace = useWorkspace()
    workspace.plotType = 'map'
    workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3', 'S0'] }
    workspace.time = 'time_15'
    workspace.variables = ['PET', 'T']
    expect(workspace.canonicalState).toStrictEqual({
      plotType: 'map',
      scenarios: ['S3_3', 'S0'],
      plane: human.p,
      time: 'time_15',
      variables: ['PET', 'T']
    })

    workspace.plotType = 'depthProfile'
    expect(workspace.canonicalState).toStrictEqual({
      plotType: 'depthProfile',
      scenario: 'S3_3',
      point: underground.s,
      variables: []
    })

    workspace.plotType = 'timeSeries'
    expect(workspace.canonicalState).toStrictEqual({
      plotType: 'timeSeries',
      scenarios: ['S3_3', 'S0'],
      point: human.s,
      variables: ['PET', 'T']
    })
  })

  it.each([
    ['map', 'multiple', 'plane'],
    ['differenceMap', 'compareToReference', 'plane'],
    ['timeSeries', 'multiple', 'point'],
    ['depthProfile', 'single', 'depthPoint']
  ] as const)('derives the scenario and location modes for %s', (plot, scenarios, location) => {
    const workspace = useWorkspace()
    workspace.plotType = plot
    expect(workspace.scenarioMode).toBe(scenarios)
    expect(workspace.scenarios.mode).toBe(scenarios)
    expect(workspace.locationMode).toBe(location)
    expect(workspace.location.mode).toBe(location)
  })

  it('preserves secondary scenarios without duplicating the new main scenario', () => {
    const workspace = useWorkspace()
    workspace.plotType = 'map'
    workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3', 'S0', 'S1_1'] }
    workspace.plotType = 'depthProfile'
    workspace.scenarios = { mode: 'single', scenario: 'S1_1' }
    workspace.plotType = 'timeSeries'
    expect(workspace.scenarios).toEqual({ mode: 'multiple', scenarios: ['S1_1', 'S0'] })
  })

  it('preserves the preferred reference when editing multiple scenarios', () => {
    const workspace = useWorkspace()
    workspace.scenarios = { mode: 'compareToReference', scenario: 'S3_3', reference: 'S2_1' }
    workspace.plotType = 'map'
    workspace.scenarios = { mode: 'multiple', scenarios: ['S4_1', 'S3_3'] }
    workspace.plotType = 'differenceMap'
    expect(workspace.scenarios).toEqual({
      mode: 'compareToReference',
      scenario: 'S4_1',
      reference: 'S2_1'
    })
  })

  it('compares S1.1 against S0 without replacing the selected S0 map', () => {
    const workspace = useWorkspace()
    workspace.plotType = 'differenceMap'
    expect(workspace.canonicalState).toStrictEqual({
      plotType: 'differenceMap',
      scenario: 'S1_1',
      reference: 'S0',
      plane: human.p,
      time: 'time_12',
      variables: ['T']
    })
    workspace.plotType = 'map'
    expect(workspace.scenarios).toEqual({ mode: 'multiple', scenarios: ['S0'] })
    workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3'] }
    workspace.plotType = 'differenceMap'
    expect(workspace.scenarios).toMatchObject({ scenario: 'S3_3', reference: 'S0' })
  })

  it('resolves a point compatible with the selected plane', () => {
    const workspace = useWorkspace()
    workspace.plotType = 'timeSeries'
    expect(workspace.selectedPoint).toEqual(human)
    expect(workspace.location).toEqual({ mode: 'point', point: human.s })
    expect(workspace.variables).toEqual(['T'])
  })

  it('maintains independent time series and depth profile preferences', () => {
    const workspace = useWorkspace()
    workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3'] }
    workspace.plotType = 'timeSeries'
    workspace.point = deep.s
    workspace.plotType = 'depthProfile'
    expect(workspace.point).toBe(underground.s)
    workspace.point = leeward.s
    workspace.plotType = 'timeSeries'
    expect(workspace.point).toBe(deep.s)
    workspace.plotType = 'depthProfile'
    expect(workspace.point).toBe(leeward.s)
  })

  it('falls back when a scenario lacks the preferred point and restores it on return', () => {
    const workspace = useWorkspace()
    workspace.importState({ plotType: 'timeSeries', scenarios: ['S3_3'], variables: ['T', 'PET'] })
    workspace.point = deep.s
    workspace.scenarios = { mode: 'multiple', scenarios: ['S0'] }
    expect(workspace.point).toBe(human.s)
    expect(workspace.canonicalState).toMatchObject({ point: human.s, variables: ['T', 'PET'] })
    workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3'] }
    expect(workspace.point).toBe(deep.s)
    expect(workspace.canonicalState).toMatchObject({ point: deep.s, variables: [] })
  })

  it('restores variables that were temporarily unavailable', () => {
    const workspace = useWorkspace()
    workspace.variables = ['T', 'PET']
    workspace.plane = underground.p
    expect(workspace.variables).toEqual([])
    workspace.plane = human.p
    expect(workspace.variables).toEqual(['T', 'PET'])
  })

  it('only replaces preferences for currently available variables', () => {
    const workspace = useWorkspace()
    workspace.variables = ['T', 'PET']
    workspace.plane = underground.p
    workspace.variables = ['SoilTemp']
    workspace.plane = human.p
    expect(workspace.variables).toEqual(['T', 'PET'])
    workspace.variables = ['PET']
    workspace.plane = underground.p
    expect(workspace.variables).toEqual(['SoilTemp'])
    workspace.plane = human.p
    expect(workspace.variables).toEqual(['PET'])
  })

  it('preserves an explicitly empty variable selection', () => {
    const workspace = useWorkspace()
    workspace.variables = []
    workspace.plotType = 'timeSeries'
    expect(workspace.variables).toEqual([])
    expect(workspace.canonicalState.variables).toStrictEqual([])
  })

  it('keeps map settings while the variable catalog loads', () => {
    catalog.value = undefined
    const workspace = useWorkspace()
    workspace.plane = underground.p
    const map = {
      plotType: 'map',
      scenarios: ['S0'],
      plane: underground.p,
      time: 'time_12'
    }
    expect(workspace.availableVariables).toBeNull()
    expect(workspace.enabledVariableSlugs.size).toBe(0)
    expect(workspace.canonicalState).toStrictEqual(map)

    catalog.value = new VariableCatalog(catalogData)
    expect(workspace.availableVariables).toHaveLength(3)
    expect(workspace.canonicalState).toStrictEqual({ ...map, variables: [] })
  })

  it('clears effective options while no scenario is selected', () => {
    const workspace = useWorkspace()
    workspace.plotType = 'map'
    workspace.scenarios = { mode: 'multiple', scenarios: [] }
    expect(workspace.mainScenario).toBeNull()
    expect(workspace.availablePlanes).toEqual([])
    expect(workspace.enabledVariableSlugs.size).toBe(0)
    expect(workspace.availableVariables?.map((group) => group.slug)).toEqual(
      Object.keys(catalogData.categories)
    )
    expect(
      workspace.availableVariables?.every((group) =>
        group.variables.every(
          (variable) => variable.disabledReason?.message === 'Select a scenario first.'
        )
      )
    ).toBe(true)
    expect(workspace.canonicalState).toStrictEqual({ plotType: 'map', scenarios: [] })
    workspace.plotType = 'timeSeries'
    expect(workspace.availablePoints).toEqual([])
    expect(workspace.point).toBeNull()
    expect(workspace.variables).toEqual([])
    expect(workspace.canonicalState).toStrictEqual({ plotType: 'timeSeries', scenarios: [] })
  })

  it('omits point and variables when no depth point is eligible', () => {
    const workspace = useWorkspace()
    workspace.plotType = 'depthProfile'
    workspace.scenarios = { mode: 'single', scenario: 'S0' }
    expect(workspace.canonicalState).toStrictEqual({ plotType: 'depthProfile', scenario: 'S0' })
  })

  it('preserves preferences as point and variable metadata reload independently', () => {
    const workspace = useWorkspace()
    workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3'] }
    workspace.plotType = 'timeSeries'
    workspace.point = deep.s
    workspace.variables = ['SoilTemp']
    const selection = { plotType: 'timeSeries', scenarios: ['S3_3'] }
    pointsByScenario.value = {}
    expect(workspace.canonicalState).toStrictEqual(selection)
    catalog.value = undefined
    expect(workspace.point).toBeNull()
    expect(workspace.variables).toEqual([])
    pointsByScenario.value = { S3_3: points }
    expect(workspace.point).toBe(deep.s)
    expect(workspace.variables).toEqual([])
    expect(workspace.canonicalState).toStrictEqual({ ...selection, point: deep.s })
    catalog.value = new VariableCatalog(catalogData)
    expect(workspace.variables).toEqual(['SoilTemp'])
    expect(workspace.canonicalState).toStrictEqual({
      ...selection,
      point: deep.s,
      variables: ['SoilTemp']
    })
  })
})
