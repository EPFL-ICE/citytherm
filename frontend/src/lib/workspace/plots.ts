export const plotTypes = {
  map: 'Map',
  differenceMap: 'Difference map',
  timeSeries: 'Time series',
  depthProfile: 'Depth profile'
} as const

export type PlotType = keyof typeof plotTypes
