import { getPlaneAvailableHeightLevels } from '@/lib/simulation/simulationResultPlanesUtils'
import type { LocationSelection, TimeSeriesPoint } from './locations'

export type VariableSlug = string
export type VariableCategorySlug = string

export interface VariableAttributes {
  long_name: string
  units: string
  available_at: number[]
  group?: string
  category_slug: VariableCategorySlug
}

export interface VariableCategory {
  name: string
  variables: VariableSlug[]
}

export interface VariableCatalog {
  categories: Record<VariableCategorySlug, VariableCategory>
  variables: Record<VariableSlug, VariableAttributes>
}

export function isVariableAvailable(
  slug: VariableSlug,
  variable: VariableAttributes,
  location: LocationSelection,
  point: TimeSeriesPoint | null
): boolean {
  if (location.mode === 'plane') {
    if (!location.plane) return false
    if (variable.group === 'surface_level' || variable.group === 'building_data') return false

    const heights = getPlaneAvailableHeightLevels(location.plane)
    return heights.some((height) => variable.available_at.includes(height))
  }

  if (!point || !variable.available_at.includes(point.c[2])) return false

  const availableVariables = location.mode === 'depthPoint' ? point.d : point.v
  return availableVariables.includes(slug)
}

const categoryNames: Record<VariableCategorySlug, string> = {
  atmospheric: 'Atmosphere',
  comfort: 'Thermal comfort',
  sw_radiation: 'SW radiation',
  sw_radiation_horizontal: 'SW radiation (horizontal)'
}

const categoryOrder = [
  'atmospheric',
  'comfort',
  'sw_radiation',
  'sw_radiation_horizontal',
  'lw_radiation',
  'parameters',
  'heat_fluxes',
  'facade_wall_temp',
  'facade_sw',
  'facade_lw',
  'facade_conv_heat_transfer_coeff',
  'ground_parameter'
]

function categoryRank(slug: VariableCategorySlug): number {
  const index = categoryOrder.indexOf(slug)
  return index === -1 ? categoryOrder.length : index
}

export function getVariableCategories(catalog: VariableCatalog) {
  return Object.entries(catalog.categories)
    .sort(([a], [b]) => categoryRank(a) - categoryRank(b))
    .map(([slug, category]) => ({
      slug,
      name: categoryNames[slug] ?? category.name,
      variables: category.variables
    }))
}
