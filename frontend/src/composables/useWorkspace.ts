import {
  getSimulationPresetsForScenarioSlug,
  type SimulationPlanePreset
} from '@/lib/simulation/simulationResultPlanesUtils'
import {
  getDepthProfilePoints,
  locationModeByPlotType,
  resolvePoint,
  type LocationSelection,
  type TimeSeriesPointSlug
} from '@/lib/workspace/locations'
import type { PlotType } from '@/lib/workspace/plots'
import {
  getMainScenario,
  scenarioModeByPlotType,
  type ScenarioSelection,
  type ScenarioSlug
} from '@/lib/workspace/scenarios'
import type { VariableSlug } from '@/lib/workspace/variables'
import { useTimeSeriesPointsQuery } from '@/queries/workspace/useTimeSeriesPointsQuery'
import { useVariablesQuery } from '@/queries/workspace/useVariablesQuery'
import { computed, reactive, ref } from 'vue'

const defaultScenario: ScenarioSlug = 'S3_3'

export function useWorkspace() {
  const plotType = ref<PlotType>('differenceMap')

  // Scenarios

  const scenarioMode = computed(() => scenarioModeByPlotType[plotType.value])
  const preferredScenarios = ref<ScenarioSlug[]>([defaultScenario])
  const preferredReference = ref<ScenarioSlug>('S0')

  const scenarios = computed<ScenarioSelection>({
    get() {
      const mode = scenarioMode.value
      if (mode === 'multiple') return { mode, scenarios: preferredScenarios.value }

      const scenario = preferredScenarios.value[0] ?? 'S0'
      if (mode === 'single') return { mode, scenario }

      const reference = preferredReference.value
      if (reference !== scenario) return { mode, scenario, reference }

      return { mode, scenario, reference: scenario === 'S0' ? defaultScenario : 'S0' }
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
  const plane = ref<SimulationPlanePreset>('horizontal_human_height')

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

  const time = ref('time_12')

  // Variables

  const variablesQuery = useVariablesQuery()
  const preferredVariables = ref<VariableSlug[]>(['T', 'PET'])

  const availableVariables = computed<Set<VariableSlug>>(() => {
    const catalog = variablesQuery.data.value
    if (!catalog || !mainScenario.value) return new Set()

    return catalog.getAvailableSlugs(location.value, selectedPoint.value)
  })

  const variables = computed<VariableSlug[]>({
    get() {
      return preferredVariables.value.filter((slug) => availableVariables.value.has(slug))
    },

    set(selection) {
      // Only replace preferences the user can edit at this location.
      const unavailable = preferredVariables.value.filter(
        (slug) => !availableVariables.value.has(slug)
      )

      preferredVariables.value = [...new Set([...unavailable, ...selection])]
    }
  })

  return reactive({
    plotType,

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

    availableVariables,
    variables
  })
}

export type Workspace = ReturnType<typeof useWorkspace>
