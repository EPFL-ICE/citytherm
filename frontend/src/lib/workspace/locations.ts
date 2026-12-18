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
