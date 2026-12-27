import type { CanonicalWorkspaceState } from '@/composables/useWorkspace'
import type { SimulationPlanePreset } from '@/lib/simulation/simulationResultPlanesUtils'
import type { LocationQuery, LocationQueryRaw } from 'vue-router'
import { parseCustomScale, type MapColorScale, type MapScales } from './mapScales'
import type { VariableSlug } from './variables'

function encodeMapScales(scales: MapScales): string {
  const entries: string[] = []
  for (const [slug, scale] of Object.entries(scales)) {
    if (scale?.mode === 'independent') entries.push(`${slug}:independent`)
    if (scale?.mode === 'custom') entries.push(`${slug}:custom:${scale.min}:${scale.max}`)
  }
  return entries.join(';')
}

function decodeMapScales(value: string): MapScales {
  const entries: [VariableSlug, MapColorScale][] = []
  for (const entry of value.split(';')) {
    const [slug, mode, ...bounds] = entry.split(':')
    if (!slug) continue

    if (mode === 'independent' && bounds.length === 0) {
      entries.push([slug, { mode }])
    } else if (mode === 'custom' && bounds.length === 2) {
      const scale = parseCustomScale(bounds[0], bounds[1])
      if (scale) entries.push([slug, scale])
    }
  }
  return Object.fromEntries(entries)
}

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

  const encoded = scalar('mapScales')
  return {
    plotType: 'map',
    scenarios: list('scenarios'),
    plane,
    time,
    variables,
    ...(encoded ? { mapScales: decodeMapScales(encoded) } : {})
  }
}

export function toWorkspaceQuery(state: Partial<CanonicalWorkspaceState>): LocationQueryRaw {
  const query: LocationQueryRaw = {}
  for (const [key, value] of Object.entries(state)) {
    if (Array.isArray(value)) query[key] = value.join(';')
    else if (typeof value === 'string') query[key] = value
  }
  if (state.plotType === 'map' && state.mapScales) {
    const encoded = encodeMapScales(state.mapScales)
    if (encoded) query.mapScales = encoded
  }
  return query
}
