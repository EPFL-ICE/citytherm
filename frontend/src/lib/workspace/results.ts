import type { SimulationPlanePreset } from '@/lib/simulation/simulationResultPlanesUtils'
import type { TimeSeriesPointSlug } from './locations'
import type { MatrixData } from './Matrix'
import type { ScenarioSlug } from './scenarios'
import type { VariableSlug } from './variables'

export interface PlaneParams {
  scenario: ScenarioSlug
  variable: VariableSlug
  plane: SimulationPlanePreset
  time: string
}

export interface DifferenceMapParams extends PlaneParams {
  reference: ScenarioSlug
}

export interface PointParams {
  scenario: ScenarioSlug
  variable: VariableSlug
  point: TimeSeriesPointSlug
}

export interface MultiTimeSeriesParams {
  scenarios: ScenarioSlug[]
  variable: VariableSlug
  point: TimeSeriesPointSlug
}

export interface PlaneResult {
  data: MatrixData
}

export interface Coordinates {
  x: number
  y: number
  z?: number | null
}

export interface TimeSeriesResult {
  requested_coords?: Coordinates
  true_coords?: Coordinates
  data: { t: string; v: number | null }[]
}

export interface DepthProfileResult {
  requested_coords?: Coordinates
  true_coords?: Coordinates
  depths_m: number[]
  data: { t: string; v: (number | null)[] }[]
}
