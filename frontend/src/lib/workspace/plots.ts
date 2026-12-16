import type { Workspace } from '@/composables/useWorkspace'
import { getSimulationPlaneAvailableTimeSlots } from '@/lib/simulation/simulationResultPlanesUtils'
import { removePointHeight } from './locations'
import type { Scenario, ScenarioSlug } from './scenarios'

export const plotTypes = {
  map: 'Map',
  differenceMap: 'Difference map',
  timeSeries: 'Time series',
  depthProfile: 'Depth profile'
} as const

export type PlotType = keyof typeof plotTypes

const timeSlots = getSimulationPlaneAvailableTimeSlots()

export function getPlotTitle(workspace: Workspace, scenarios: Scenario[]): string {
  const { plotType, selectedPoint, scenarios: selection } = workspace

  function scenarioId(slug: ScenarioSlug) {
    return scenarios.find((scenario) => scenario.slug === slug)?.id ?? slug
  }

  switch (plotType) {
    case 'map': {
      const plane = workspace.availablePlanes.find((p) => p.slug === workspace.plane)
      const time = timeSlots.find((t) => t.timeSlug === workspace.time)
      if (!plane || !time) return plotTypes.map

      return `Map at ${plane.name}, at ${time.label}`
    }

    case 'differenceMap': {
      if (selection.mode !== 'compareToReference') return plotTypes.differenceMap

      const scenario = scenarioId(selection.scenario)
      const reference = scenarioId(selection.reference)
      return `Difference map, ${scenario} − ${reference}`
    }

    case 'timeSeries':
      return selectedPoint ? `Time series at ${selectedPoint.n}` : plotTypes.timeSeries

    case 'depthProfile':
      return selectedPoint
        ? `Depth profile at ${removePointHeight(selectedPoint.n)}`
        : plotTypes.depthProfile
  }
}
