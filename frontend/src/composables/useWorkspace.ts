import {
  getSimulationPlaneAvailableTimeSlots,
  getSimulationPresetsForScenarioSlug,
  type SimulationPlanePreset
} from '@/lib/simulation/simulationResultPlanesUtils'
import { isDefaultDepthSettings, type DepthSettingsByVariable } from '@/lib/workspace/depthProfile'
import {
  getDepthProfilePoints,
  locationModeByPlotType,
  resolvePoint,
  type LocationSelection,
  type TimeSeriesPointSlug
} from '@/lib/workspace/locations'
import type { MapScales } from '@/lib/workspace/mapScales'
import type { PlotType } from '@/lib/workspace/plots'
import {
  getMainScenario,
  scenarioModeByPlotType,
  type ScenarioSelection,
  type ScenarioSlug
} from '@/lib/workspace/scenarios'
import { getEnabledVariableSlugs, type VariableSlug } from '@/lib/workspace/variables'
import { useTimeSeriesPointsQuery } from '@/queries/workspace/useTimeSeriesPointsQuery'
import { useVariablesQuery } from '@/queries/workspace/useVariablesQuery'
import { computed, reactive, ref } from 'vue'

const defaultScenario: ScenarioSlug = 'S0'
const comparisonScenario: ScenarioSlug = 'S1_1'
const defaultPlane: SimulationPlanePreset = 'horizontal_human_height'
const defaultTime = 'time_12'

// Scenarios change plane geometry but share the same preset keys.
const planes = getSimulationPresetsForScenarioSlug()
const timeSlugs = new Set(getSimulationPlaneAvailableTimeSlots().map((slot) => slot.timeSlug))

function isPlaneSlug(value: string): value is SimulationPlanePreset {
  return Object.prototype.hasOwnProperty.call(planes, value)
}

function isTimeSlug(value: string): boolean {
  return timeSlugs.has(value)
}

export type CanonicalWorkspaceState = { variables: VariableSlug[] } & (
  | {
      plotType: 'map'
      scenarios: ScenarioSlug[]
      mapScales?: MapScales
      plane: SimulationPlanePreset
      time: string
    }
  | {
      plotType: 'differenceMap'
      scenario: ScenarioSlug
      reference: ScenarioSlug
      plane: SimulationPlanePreset
      time: string
    }
  | { plotType: 'timeSeries'; scenarios: ScenarioSlug[]; point: TimeSeriesPointSlug }
  | {
      plotType: 'depthProfile'
      scenario: ScenarioSlug
      point: TimeSeriesPointSlug
      depthSettings?: DepthSettingsByVariable
    }
)

export function useWorkspace() {
  const plotType = ref<PlotType>('map')

  // Scenarios

  const scenarioMode = computed(() => scenarioModeByPlotType[plotType.value])
  const preferredScenarios = ref<ScenarioSlug[]>([defaultScenario])
  const preferredReference = ref<ScenarioSlug>(defaultScenario)

  const scenarios = computed<ScenarioSelection>({
    get() {
      const mode = scenarioMode.value
      if (mode === 'multiple') return { mode, scenarios: preferredScenarios.value }

      const scenario = preferredScenarios.value[0] ?? defaultScenario
      if (mode === 'single') return { mode, scenario }

      const reference = preferredReference.value
      if (reference !== scenario) return { mode, scenario, reference }

      return {
        mode,
        scenario: reference === defaultScenario ? comparisonScenario : defaultScenario,
        reference
      }
    },

    set(selection) {
      if (selection.mode === 'multiple') {
        preferredScenarios.value = selection.scenarios
        return
      }

      const remaining = preferredScenarios.value
        .slice(1)
        .filter((slug) => slug !== selection.scenario)

      preferredScenarios.value = [selection.scenario, ...remaining]

      if (selection.mode === 'compareToReference') {
        preferredReference.value = selection.reference
      }
    }
  })

  const mainScenario = computed(() => getMainScenario(scenarios.value))

  // Plane

  const locationMode = computed(() => locationModeByPlotType[plotType.value])
  const preferredPlane = ref<SimulationPlanePreset>(defaultPlane)

  const plane = computed<SimulationPlanePreset>({
    get() {
      return isPlaneSlug(preferredPlane.value) ? preferredPlane.value : defaultPlane
    },

    set(value) {
      preferredPlane.value = value
    }
  })

  const availablePlanes = computed(() => {
    if (!mainScenario.value) return []

    return Object.values(getSimulationPresetsForScenarioSlug(mainScenario.value))
  })

  // Point

  const preferredPoint = ref<TimeSeriesPointSlug | null>(null)
  const preferredDepthPoint = ref<TimeSeriesPointSlug | null>(null)

  const pointsQuery = useTimeSeriesPointsQuery(() =>
    locationMode.value === 'plane' ? null : mainScenario.value
  )

  const availablePoints = computed(() => {
    if (locationMode.value === 'plane' || !mainScenario.value) return []

    const points = pointsQuery.data.value ?? []
    return locationMode.value === 'depthPoint' ? getDepthProfilePoints(points) : points
  })

  const selectedPoint = computed(() => {
    const preferred =
      locationMode.value === 'depthPoint' ? preferredDepthPoint.value : preferredPoint.value

    return resolvePoint(availablePoints.value, preferred, plane.value)
  })

  const point = computed<TimeSeriesPointSlug | null>({
    get() {
      return selectedPoint.value?.s ?? null
    },

    set(slug) {
      if (locationMode.value === 'depthPoint') {
        preferredDepthPoint.value = slug
      } else {
        preferredPoint.value = slug
      }
    }
  })

  // Effective location and time

  const location = computed<LocationSelection>(() => {
    const mode = locationMode.value

    if (mode === 'plane') return { mode, plane: plane.value }

    return { mode, point: point.value }
  })

  const preferredTime = ref(defaultTime)

  const time = computed<string>({
    get() {
      return isTimeSlug(preferredTime.value) ? preferredTime.value : defaultTime
    },

    set(value) {
      preferredTime.value = value
    }
  })

  // Variables

  const { data: variableCatalog, error: variablesError } = useVariablesQuery()
  const preferredVariables = ref<VariableSlug[]>(['T'])

  const availableVariables = computed(() => {
    const catalog = variableCatalog.value
    if (!catalog) return null

    return catalog.getAvailableVariables(
      mainScenario.value ? location.value : null,
      selectedPoint.value
    )
  })
  const enabledVariableSlugs = computed(() =>
    getEnabledVariableSlugs(availableVariables.value ?? [])
  )

  const variables = computed<VariableSlug[]>({
    get() {
      return preferredVariables.value.filter((slug) => enabledVariableSlugs.value.has(slug))
    },

    set(selection) {
      // Only replace preferences the user can edit at this location.
      const unavailable = preferredVariables.value.filter(
        (slug) => !enabledVariableSlugs.value.has(slug)
      )

      preferredVariables.value = [...new Set([...unavailable, ...selection])]
    }
  })

  // Map color scales

  const preferredMapScales = ref<MapScales>({})

  const mapScales = computed<MapScales>({
    get() {
      const active: MapScales = {}
      if (plotType.value !== 'map' || !mainScenario.value) return active

      for (const slug of variables.value) {
        const scale = preferredMapScales.value[slug]
        if (scale && scale.mode !== 'common') active[slug] = { ...scale }
      }
      return active
    },

    set(next) {
      if (plotType.value !== 'map' || !mainScenario.value) return

      // Keep preferences for hidden rows. Common is the implicit default.
      const preferred = { ...preferredMapScales.value }
      for (const slug of variables.value) {
        const scale = next[slug]
        if (!scale || scale.mode === 'common') delete preferred[slug]
        else preferred[slug] = { ...scale }
      }
      preferredMapScales.value = preferred
    }
  })

  // Depth profile axes

  const preferredDepthSettings = ref<DepthSettingsByVariable>({})

  const depthSettings = computed<DepthSettingsByVariable>({
    get() {
      const active: DepthSettingsByVariable = {}
      if (plotType.value !== 'depthProfile' || !point.value) return active

      for (const slug of variables.value) {
        const settings = preferredDepthSettings.value[slug]
        if (settings && !isDefaultDepthSettings(settings)) active[slug] = { ...settings }
      }
      return active
    },

    set(next) {
      if (plotType.value !== 'depthProfile' || !point.value) return

      // Only replace settings for visible plots.
      const preferred = { ...preferredDepthSettings.value }
      for (const slug of variables.value) {
        const settings = next[slug]
        if (!settings || isDefaultDepthSettings(settings)) delete preferred[slug]
        else preferred[slug] = { ...settings }
      }
      preferredDepthSettings.value = preferred
    }
  })

  // Canonical state

  function variableFields() {
    // An empty selection is meaningful only once the catalog has loaded.
    return variableCatalog.value ? { variables: [...variables.value] } : {}
  }

  function mapFields() {
    if (!mainScenario.value) return {}
    return { plane: plane.value, time: time.value, ...variableFields() }
  }

  function pointFields() {
    if (point.value === null) return {}
    return { point: point.value, ...variableFields() }
  }

  const canonicalState = computed<Partial<CanonicalWorkspaceState>>(() => {
    const selection = scenarios.value

    if (selection.mode === 'compareToReference') {
      return {
        plotType: 'differenceMap',
        scenario: selection.scenario,
        reference: selection.reference,
        ...mapFields()
      }
    }

    if (selection.mode === 'single') {
      const settings = depthSettings.value
      return {
        plotType: 'depthProfile',
        scenario: selection.scenario,
        ...pointFields(),
        ...(Object.keys(settings).length ? { depthSettings: settings } : {})
      }
    }

    const selectedScenarios = [...selection.scenarios]
    if (plotType.value === 'map') {
      const scales = mapScales.value
      return {
        plotType: 'map',
        scenarios: selectedScenarios,
        ...mapFields(),
        ...(Object.keys(scales).length ? { mapScales: scales } : {})
      }
    }

    return { plotType: 'timeSeries', scenarios: selectedScenarios, ...pointFields() }
  })

  function importState(state: Partial<CanonicalWorkspaceState>): void {
    const scenario = 'scenario' in state ? state.scenario : undefined
    const list = 'scenarios' in state ? state.scenarios : undefined

    plotType.value = state.plotType ?? 'map'
    preferredScenarios.value = list ? [...list] : [scenario ?? defaultScenario]
    preferredReference.value =
      ('reference' in state ? state.reference : undefined) ?? defaultScenario
    preferredPlane.value = ('plane' in state ? state.plane : undefined) ?? defaultPlane
    preferredTime.value = ('time' in state ? state.time : undefined) ?? defaultTime
    preferredPoint.value = state.plotType === 'timeSeries' ? (state.point ?? null) : null
    preferredDepthPoint.value = state.plotType === 'depthProfile' ? (state.point ?? null) : null
    const defaults = plotType.value === 'depthProfile' ? ['SoilTemp'] : ['T']
    preferredVariables.value = [...(state.variables ?? defaults)]
    // The catalog may still be loading, so there may be no active rows yet.
    preferredMapScales.value = state.plotType === 'map' ? { ...state.mapScales } : {}
    preferredDepthSettings.value =
      state.plotType === 'depthProfile' ? { ...state.depthSettings } : {}
  }

  return reactive({
    plotType,
    canonicalState,
    importState,

    scenarioMode,
    scenarios,
    mainScenario,

    locationMode,
    location,

    availablePlanes,
    plane,

    availablePoints,
    point,
    selectedPoint,

    time,

    variableCatalog,
    variablesError,
    availableVariables,
    enabledVariableSlugs,
    variables,
    mapScales,
    depthSettings
  })
}

export type Workspace = ReturnType<typeof useWorkspace>
