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

export interface VariableCatalogData {
  categories: Record<VariableCategorySlug, VariableCategory>
  variables: Record<VariableSlug, VariableAttributes>
}

export interface CatalogCategory {
  slug: VariableCategorySlug
  name: string
  variables: VariableSlug[]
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

export class VariableCatalog {
  private readonly variables: Map<VariableSlug, VariableAttributes>

  readonly categories: CatalogCategory[]

  constructor(data: VariableCatalogData) {
    this.variables = new Map(Object.entries(data.variables))

    this.categories = Object.entries(data.categories)
      .sort(([a], [b]) => categoryRank(a) - categoryRank(b))
      .map(([slug, category]) => ({
        slug,
        name: categoryNames[slug] ?? category.name,
        variables: category.variables
      }))
  }

  getName(slug: VariableSlug): string {
    return this.variables.get(slug)?.long_name ?? slug
  }

  getLabel(slug: VariableSlug): string {
    const name = this.getName(slug)
    const units = this.variables.get(slug)?.units

    return units ? `${name} (${units})` : name
  }

  collapseVariableNamesIntoFullGroups(slugs: VariableSlug[]): string[] {
    const selected = new Set(slugs)

    return this.categories.flatMap(({ name, variables }) => {
      const checked = variables.filter((slug) => selected.has(slug))

      if (variables.length > 1 && checked.length === variables.length) {
        return [name]
      }

      return checked.map((slug) => this.getName(slug))
    })
  }

  isAvailable(
    slug: VariableSlug,
    location: LocationSelection,
    point: TimeSeriesPoint | null
  ): boolean {
    const variable = this.variables.get(slug)
    if (!variable) return false

    if (location.mode === 'plane') {
      if (variable.group === 'surface_level') return false
      if (variable.group === 'building_data') return false

      const heights = getPlaneAvailableHeightLevels(location.plane)
      return heights.some((height) => variable.available_at.includes(height))
    }

    if (!point || !variable.available_at.includes(point.c[2])) return false

    const availableVariables = location.mode === 'depthPoint' ? point.d : point.v
    return availableVariables.includes(slug)
  }

  getAvailableSlugs(location: LocationSelection, point: TimeSeriesPoint | null): Set<VariableSlug> {
    return new Set(
      [...this.variables.keys()].filter((slug) => this.isAvailable(slug, location, point))
    )
  }
}
