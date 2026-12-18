import type { Workspace } from '@/composables/useWorkspace'
import { getSimulationPlaneAvailableTimeSlots } from '@/lib/simulation/simulationResultPlanesUtils'
import { removePointHeight } from './locations'
import type { ScenarioCatalog, ScenarioSelection } from './scenarios'
import type { VariableCatalog } from './variables'

export const plotTypes = {
  map: 'Map',
  differenceMap: 'Difference map',
  timeSeries: 'Time series',
  depthProfile: 'Depth profile'
} as const

export type PlotType = keyof typeof plotTypes

const timeSlots = getSimulationPlaneAvailableTimeSlots()

function getScenarioSummary(selection: ScenarioSelection, catalog: ScenarioCatalog): string {
  switch (selection.mode) {
    case 'single':
      return catalog.getId(selection.scenario)
    case 'multiple':
      return selection.scenarios.map((slug) => catalog.getId(slug)).join(', ')
    case 'compareToReference':
      return `${catalog.getId(selection.scenario)} minus ${catalog.getId(selection.reference)}`
  }
}

function getLocationSummary(workspace: Workspace): string | undefined {
  if (workspace.locationMode === 'plane') {
    return workspace.availablePlanes.find((plane) => plane.slug === workspace.plane)?.name
  }

  const point = workspace.selectedPoint
  if (!point) return undefined

  return workspace.locationMode === 'depthPoint' ? removePointHeight(point.n) : point.n
}

export function getPlotSummary(
  workspace: Workspace,
  scenarios: ScenarioCatalog,
  variables: VariableCatalog
): string {
  const plotType = plotTypes[workspace.plotType]
  if (!workspace.mainScenario) return plotType

  const time =
    workspace.locationMode === 'plane'
      ? timeSlots.find((slot) => slot.timeSlug === workspace.time)?.label
      : undefined
  const names = variables.collapseVariableNamesIntoFullGroups(
    workspace.variables,
    workspace.availableVariables
  )

  return [
    plotType,
    getScenarioSummary(workspace.scenarios, scenarios),
    getLocationSummary(workspace),
    time,
    names.length > 3 ? `${workspace.variables.length} variables` : names.join(', ')
  ]
    .filter(Boolean)
    .join(' · ')
}
