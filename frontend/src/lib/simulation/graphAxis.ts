import type { SimulationResultVariable } from '@/stores/simulation/simulationResultVariables'

export interface GraphAxis {
  unit: string
  name: string
  cellSize: number
  min: number
  max: number
  valuesOverride?: number[]
  inversed?: boolean
}

export interface GraphAxes {
  x: GraphAxis
  y: GraphAxis
}

export function getFinalPositionFromIndexAndAxes(
  indexX: number,
  indexY: number,
  axes: GraphAxes,
  cellCenter = true
): { x: number; y: number } {
  const x = axes.x.valuesOverride
    ? axes.x.valuesOverride[indexX]
    : axes.x.min + indexX * axes.x.cellSize + (cellCenter ? axes.x.cellSize / 2 : 0)
  const y = axes.y.valuesOverride
    ? axes.y.valuesOverride[indexY]
    : axes.y.min + indexY * axes.y.cellSize + (cellCenter ? axes.y.cellSize / 2 : 0)
  return { x, y }
}

const verticalPlaneYAxisOverride = [
  0, 0.4, 0.8, 1.2, 1.6, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40,
  42, 44, 46, 48, 50, 52, 54, 56, 58, 60, 62, 64, 66, 68, 70, 72, 74, 76
]
const verticalUndergroundPlaneYAxisOverride = [
  0.005, 0.015, 0.025, 0.035, 0.05, 0.07, 0.09, 0.15, 0.25, 0.35, 0.45, 0.75, 1.25, 1.75, 2.25,
  2.75, 3.25, 3.75, 4.5
]

export function getGraphAxesForPlane(planeSlug: string): GraphAxes {
  if (planeSlug.startsWith('vertical')) {
    if (planeSlug.includes('underground')) {
      return {
        x: {
          name: 'Y',
          unit: 'm',
          cellSize: 2,
          min: 0,
          max: 100
        },
        y: {
          name: 'Z',
          unit: 'm',
          cellSize: 2,
          min: 0,
          max: 19,
          valuesOverride: verticalUndergroundPlaneYAxisOverride,
          inversed: true
        }
      }
    }
    return {
      x: {
        name: 'Y',
        unit: 'm',
        cellSize: 2,
        min: 0,
        max: 100
      },
      y: {
        name: 'Z',
        unit: 'm',
        cellSize: 2,
        min: 0,
        max: 41,
        valuesOverride: verticalPlaneYAxisOverride
      }
    }
  }

  return {
    x: {
      name: 'X',
      unit: 'm',
      cellSize: 2,
      min: 0,
      max: 100
    },
    y: {
      name: 'Y',
      unit: 'm',
      cellSize: 2,
      min: 0,
      max: 100
    }
  }
}

export interface ExpectedValueRange {
  min: number
  max: number
}

export function getExpectedValueRangeForVariable(
  variable: SimulationResultVariable,
  difference: boolean
): ExpectedValueRange {
  if (difference) {
    return {
      min: variable.valid_min - variable.valid_max,
      max: variable.valid_max - variable.valid_min
    }
  }

  return {
    min: variable.valid_min,
    max: variable.valid_max
  }
}
