import type { TimeSeriesPoint } from '@/lib/workspace/locations'
import type { VariableCatalogData } from '@/lib/workspace/variables'

const humanHeight = 1.4000000953674316

export const human = {
  s: 'human',
  n: 'Windward (1.4m)',
  c: [118, 100, humanHeight],
  p: 'horizontal_human_height',
  v: ['T', 'PET'],
  d: []
} satisfies TimeSeriesPoint

export const underground = {
  s: 'underground',
  n: 'Windward (-0.25m)',
  c: [118, 100, -0.25],
  p: 'horizontal_underground',
  v: ['SoilTemp'],
  d: ['SoilTemp']
} satisfies TimeSeriesPoint

export const deep: TimeSeriesPoint = {
  ...underground,
  s: 'deep',
  n: 'Windward (-1.25m)',
  c: [118, 100, -1.25],
  p: 'horizontal_underground_deep'
}

export const leeward: TimeSeriesPoint = {
  ...underground,
  s: 'leeward',
  n: 'Leeward (-0.25m)',
  c: [100, 118, -0.25]
}

export const points = [deep, underground, leeward, human]

export const catalogData: VariableCatalogData = {
  categories: {
    atmospheric: { name: 'Atmosphere', variables: ['T'] },
    comfort: { name: 'Thermal comfort', variables: ['PET'] },
    soil: { name: 'Soil', variables: ['SoilTemp'] }
  },
  variables: {
    T: {
      long_name: 'Air temperature',
      valid_min: 10,
      valid_max: 50,
      units: '°C',
      available_at: [0.2, humanHeight],
      category_slug: 'atmospheric'
    },
    PET: {
      long_name: 'PET',
      valid_min: -50,
      valid_max: 150,
      units: '°C',
      available_at: [humanHeight],
      category_slug: 'comfort'
    },
    SoilTemp: {
      long_name: 'Soil temperature',
      units: '°C',
      available_at: [-0.25, -1.25],
      category_slug: 'soil'
    }
  }
}
