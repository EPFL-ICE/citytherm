import {
  catalogData,
  deep,
  human,
  leeward,
  points,
  underground
} from '@/lib/workspace/__tests__/fixtures'
import type { TimeSeriesPoint } from '@/lib/workspace/locations'
import { VariableCatalog } from '@/lib/workspace/variables'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, shallowRef } from 'vue'
import { useWorkspace } from './useWorkspace'

const catalog = shallowRef<VariableCatalog>()
const pointsByScenario = shallowRef<Record<string, TimeSeriesPoint[]>>({})

vi.mock('@/queries/workspace/useVariablesQuery', () => ({
  useVariablesQuery: () => ({ data: catalog })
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

  it('initializes the default difference map', () => {
    const workspace = useWorkspace()
    expect(workspace.plotType).toBe('differenceMap')
    expect(workspace.scenarios).toEqual({
      mode: 'compareToReference',
      scenario: 'S3_3',
      reference: 'S0'
    })
    expect(workspace.location).toEqual({ mode: 'plane', plane: human.p })
    expect(workspace.time).toBe('time_12')
    expect(workspace.variables).toEqual(['T', 'PET'])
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

  it('resolves a conflicting reference without overwriting the preference', () => {
    const workspace = useWorkspace()
    workspace.plotType = 'map'
    workspace.scenarios = { mode: 'multiple', scenarios: ['S0'] }
    workspace.plotType = 'differenceMap'
    expect(workspace.scenarios).toEqual({
      mode: 'compareToReference',
      scenario: 'S0',
      reference: 'S3_3'
    })
    workspace.plotType = 'map'
    workspace.scenarios = { mode: 'multiple', scenarios: ['S1_1'] }
    workspace.plotType = 'differenceMap'
    expect(workspace.scenarios).toMatchObject({ reference: 'S0' })
  })

  it('resolves a point compatible with the selected plane', () => {
    const workspace = useWorkspace()
    workspace.plotType = 'timeSeries'
    expect(workspace.selectedPoint).toEqual(human)
    expect(workspace.location).toEqual({ mode: 'point', point: human.s })
    expect(workspace.variables).toEqual(['T', 'PET'])
  })

  it('maintains independent time series and depth profile preferences', () => {
    const workspace = useWorkspace()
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
    workspace.plotType = 'timeSeries'
    workspace.point = deep.s
    workspace.scenarios = { mode: 'multiple', scenarios: ['S0'] }
    expect(workspace.point).toBe(human.s)
    workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3'] }
    expect(workspace.point).toBe(deep.s)
  })

  it('restores variables that were temporarily unavailable', () => {
    const workspace = useWorkspace()
    workspace.plane = underground.p
    expect(workspace.variables).toEqual([])
    workspace.plane = human.p
    expect(workspace.variables).toEqual(['T', 'PET'])
  })

  it('only replaces preferences for currently available variables', () => {
    const workspace = useWorkspace()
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
  })

  it('clears effective options while no scenario is selected', () => {
    const workspace = useWorkspace()
    workspace.plotType = 'map'
    workspace.scenarios = { mode: 'multiple', scenarios: [] }
    expect(workspace.mainScenario).toBeNull()
    expect(workspace.availablePlanes).toEqual([])
    expect(workspace.availableVariables.size).toBe(0)
    workspace.plotType = 'timeSeries'
    expect(workspace.availablePoints).toEqual([])
    expect(workspace.point).toBeNull()
    expect(workspace.variables).toEqual([])
  })

  it('preserves preferences as point and variable metadata reload independently', () => {
    const workspace = useWorkspace()
    workspace.plotType = 'timeSeries'
    workspace.point = deep.s
    workspace.variables = ['SoilTemp']
    pointsByScenario.value = {}
    catalog.value = undefined
    expect(workspace.point).toBeNull()
    expect(workspace.variables).toEqual([])
    pointsByScenario.value = { S3_3: points }
    expect(workspace.point).toBe(deep.s)
    expect(workspace.variables).toEqual([])
    catalog.value = new VariableCatalog(catalogData)
    expect(workspace.variables).toEqual(['SoilTemp'])
  })
})
