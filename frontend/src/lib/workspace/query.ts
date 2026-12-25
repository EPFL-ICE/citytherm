import type { CanonicalWorkspaceState } from '@/composables/useWorkspace'
import type { SimulationPlanePreset } from '@/lib/simulation/simulationResultPlanesUtils'
import type { LocationQuery, LocationQueryRaw } from 'vue-router'

export function fromWorkspaceQuery(query: LocationQuery): Partial<CanonicalWorkspaceState> {
  function scalar(key: string) {
    const value = query[key]
    return typeof value === 'string' && value !== '' ? value : undefined
  }

  function list(key: string) {
    const value = query[key]
    return typeof value === 'string' ? value.split(';').filter(Boolean) : undefined
  }

  const { plotType } = query
  const variables = list('variables')
  if (plotType === 'timeSeries') {
    return { plotType, scenarios: list('scenarios'), point: scalar('point'), variables }
  }
  if (plotType === 'depthProfile') {
    return { plotType, scenario: scalar('scenario'), point: scalar('point'), variables }
  }

  const plane = scalar('plane') as SimulationPlanePreset | undefined
  const time = scalar('time')

  if (plotType === 'differenceMap') {
    return {
      plotType,
      scenario: scalar('scenario'),
      reference: scalar('reference'),
      plane,
      time,
      variables
    }
  }

  return { plotType: 'map', scenarios: list('scenarios'), plane, time, variables }
}

export function toWorkspaceQuery(state: Partial<CanonicalWorkspaceState>): LocationQueryRaw {
  const query: LocationQueryRaw = {}
  for (const [key, value] of Object.entries(state)) {
    query[key] = Array.isArray(value) ? value.join(';') : value
  }
  return query
}
