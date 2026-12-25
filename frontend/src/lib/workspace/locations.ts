import type { SimulationPlanePreset } from '@/lib/simulation/simulationResultPlanesUtils'
import type { PlotType } from './plots'

export type LocationMode = 'plane' | 'point' | 'depthPoint'

export const locationModeByPlotType = {
  map: 'plane',
  differenceMap: 'plane',
  timeSeries: 'point',
  depthProfile: 'depthPoint'
} as const satisfies Record<PlotType, LocationMode>

export type TimeSeriesPointSlug = string

export type LocationSelection =
  | {
      mode: 'plane'
      plane: SimulationPlanePreset
    }
  | {
      mode: 'point' | 'depthPoint'
      point: TimeSeriesPointSlug | null
    }

export interface TimeSeriesPoint {
  n: string
  s: TimeSeriesPointSlug
  c: [number, number, number]
  v: string[]
  d: string[]
  p: SimulationPlanePreset | null
}

export function removePointHeight(name: string): string {
  return name.replace(/\s*\([^)]*\)$/, '')
}

export function getPointDescription(point: TimeSeriesPoint): string {
  switch (point.p) {
    case 'horizontal_underground':
    case 'horizontal_underground_deep':
      return 'Soil temperature'
    case 'horizontal_ground':
      return 'Surface energy balance'
    case 'horizontal_human_height':
      return 'Air, radiation and comfort'
    case 'horizontal_building_canopy':
      return 'Air above the roof'
  }

  switch (point.s) {
    case 'urban_canyon_windward_mid_height':
    case 'urban_canyon_leeward_mid_height':
      return 'Air at mid-building height'
    case 'building_facade_windward':
    case 'building_facade_leeward':
      return 'Façade energy budget, average over the wall'
    case 'building_roof':
      return 'Roof energy budget, average over the roof'
    default:
      return ''
  }
}

export function resolvePoint(
  points: TimeSeriesPoint[],
  preferred: TimeSeriesPointSlug | null,
  plane: SimulationPlanePreset
): TimeSeriesPoint | null {
  return (
    points.find((point) => point.s === preferred) ??
    points.find((point) => point.p === plane) ??
    points[0] ??
    null
  )
}

export function getDepthProfilePoints(points: TimeSeriesPoint[]): TimeSeriesPoint[] {
  const closestByPosition = new Map<string, TimeSeriesPoint>()

  for (const point of points) {
    const [x, y, z] = point.c

    if (z >= 0 || point.d.length === 0) continue

    const key = `${x}_${y}`
    const previous = closestByPosition.get(key)

    if (!previous || z > previous.c[2]) {
      closestByPosition.set(key, point)
    }
  }

  return Array.from(closestByPosition.values())
}
