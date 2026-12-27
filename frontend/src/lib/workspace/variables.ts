import type { ExpectedValueRange } from '@/lib/simulation/graphAxis'
import { getPlaneAvailableHeightLevels } from '@/lib/simulation/simulationResultPlanesUtils'
import type { LocationSelection, TimeSeriesPoint } from './locations'

export type VariableSlug = string
export type VariableCategorySlug = string

export interface VariableAttributes {
  long_name: string
  units: string
  valid_min?: number
  valid_max?: number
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

export interface CatalogCategory extends VariableCategory {
  slug: VariableCategorySlug
}

export interface VariableOption {
  slug: VariableSlug
  label: string
  disabledReason?: string
}

export interface VariableGroupOption {
  slug: VariableCategorySlug
  name: string
  disabledReason?: string
  variables: VariableOption[]
}

const atGroundPoints = 'In Time series, choose a 0.2 m canyon point.'
const swAir = 'Use an above-ground map. In Time series, choose a 1.4 m canyon point.'
const availabilityDescriptions = new Map<VariableCategorySlug, string>([
  [
    'atmospheric',
    'Use an above-ground map. In Time series, choose an above-ground canyon point or Building canopy.'
  ],
  [
    'comfort',
    'Use a map at Pedestrian height (1.4 m) or a vertical map above ground. In Time series, choose a 1.4 m canyon point.'
  ],
  [
    'sw_radiation',
    'Use an above-ground map. In Time series, choose a canyon point at 0.2 m or 1.4 m.'
  ],
  ['lw_radiation', atGroundPoints],
  ['ground_surface', atGroundPoints],
  ['heat_fluxes', atGroundPoints],
  ['facade', 'In Time series, choose the windward or leeward Building façade.'],
  ['roof', 'In Time series, choose Building roof.'],
  [
    'soil',
    'Use an underground map or Depth profile. In Time series, choose an underground canyon point.'
  ]
])

function availabilityDescription(category: VariableCategorySlug): string {
  return availabilityDescriptions.get(category) ?? 'Unavailable for this plot type and location.'
}

function groupDisabledReason(category: VariableCategorySlug, variables: VariableOption[]) {
  if (variables.some((variable) => variable.disabledReason == null)) return undefined

  // Mixed groups need the description covering all their locations.
  const reason = variables[0]?.disabledReason
  return reason && variables.every((variable) => variable.disabledReason === reason)
    ? reason
    : availabilityDescription(category)
}

export function getEnabledVariableSlugs(groups: VariableGroupOption[]): Set<VariableSlug> {
  const enabled = new Set<VariableSlug>()
  for (const group of groups) {
    for (const variable of group.variables) {
      if (variable.disabledReason == null) enabled.add(variable.slug)
    }
  }
  return enabled
}

export class VariableCatalog {
  private readonly variables: Map<VariableSlug, VariableAttributes>

  readonly categories: CatalogCategory[]

  constructor(data: VariableCatalogData) {
    this.variables = new Map(Object.entries(data.variables))

    this.categories = Object.entries(data.categories).map(([slug, category]) => ({
      slug,
      ...category
    }))
  }

  getName(slug: VariableSlug): string {
    return this.variables.get(slug)?.long_name ?? slug
  }

  getCustomRange(slug: VariableSlug): ExpectedValueRange | undefined {
    const variable = this.variables.get(slug)
    const min = variable?.valid_min
    const max = variable?.valid_max
    if (
      min == null ||
      max == null ||
      !Number.isFinite(min) ||
      !Number.isFinite(max) ||
      min >= max
    ) {
      return undefined
    }
    return { min, max }
  }

  getLabel(slug: VariableSlug): string {
    const name = this.getName(slug)
    const units = this.variables.get(slug)?.units

    return units ? `${name} (${units})` : name
  }

  collapseVariableNamesIntoFullGroups(
    slugs: VariableSlug[],
    available: ReadonlySet<VariableSlug>
  ): string[] {
    const selected = new Set(slugs)

    return this.categories.flatMap(({ name, variables }) => {
      const enabled = variables.filter((slug) => available.has(slug))
      const checked = enabled.filter((slug) => selected.has(slug))

      if (enabled.length > 1 && checked.length === enabled.length) {
        return [name]
      }

      return checked.map((slug) => this.getName(slug))
    })
  }

  getDisabledReason(
    slug: VariableSlug,
    location: LocationSelection | null,
    point: TimeSeriesPoint | null
  ): string | undefined {
    if (!location) return 'Select a scenario first.'
    const variable = this.variables.get(slug)
    if (!variable) return 'This variable is missing from the catalog.'

    if (location.mode === 'plane') {
      if (variable.group !== 'surface_level' && variable.group !== 'building_data') {
        const heights = getPlaneAvailableHeightLevels(location.plane)
        if (heights.some((height) => variable.available_at.includes(height))) return undefined
      }
    } else {
      if (!point) return 'No point selected under Location.'
      const slugs = location.mode === 'depthPoint' ? point.d : point.v
      if (variable.available_at.includes(point.c[2]) && slugs.includes(slug)) return undefined
    }

    // SW radiation combines measurements from the air and the ground surface.
    if (variable.category_slug === 'sw_radiation') {
      return variable.group === 'surface_level' ? atGroundPoints : swAir
    }
    return availabilityDescription(variable.category_slug)
  }

  getAvailableVariables(
    location: LocationSelection | null,
    point: TimeSeriesPoint | null
  ): VariableGroupOption[] {
    return this.categories.map((category) => {
      const variables = category.variables.map((slug) => ({
        slug,
        label: this.getLabel(slug),
        disabledReason: this.getDisabledReason(slug, location, point)
      }))

      return {
        slug: category.slug,
        name: category.name,
        variables,
        disabledReason: groupDisabledReason(category.slug, variables)
      }
    })
  }
}
