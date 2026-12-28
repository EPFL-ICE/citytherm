import type { CanonicalWorkspaceState } from '@/composables/useWorkspace'
import type { ExpectedValueRange } from '@/lib/simulation/graphAxis'
import {
  getPlaneAvailableHeightLevels,
  type SimulationPlanePreset
} from '@/lib/simulation/simulationResultPlanesUtils'
import type { LocationSelection, TimeSeriesPoint, TimeSeriesPointSlug } from './locations'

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
  disabledReason?: Availability
}

export interface VariableGroupOption {
  slug: VariableCategorySlug
  name: string
  variables: VariableOption[]
}

interface Availability {
  message: string
  plane?: SimulationPlanePreset
  point?: (side: 'windward' | 'leeward') => TimeSeriesPointSlug
}

const atGroundPoints: Availability = {
  message: 'In Time series, choose a 0.2 m canyon point.',
  point: (side) => `urban_canyon_${side}_ground`
}
const swAir: Availability = {
  message: 'Use an above-ground map. In Time series, choose a 1.4 m canyon point.',
  plane: 'horizontal_ground',
  point: (side) => `urban_canyon_${side}_human_height`
}

// First compatible preset and point in selector order. Point slugs are shared by all scenarios.
const availability = new Map<VariableCategorySlug, Availability>([
  [
    'atmospheric',
    {
      message:
        'Use an above-ground map. In Time series, choose an above-ground canyon point or Building canopy.',
      plane: 'horizontal_ground',
      point: atGroundPoints.point
    }
  ],
  [
    'comfort',
    {
      message:
        'Use a map at Pedestrian height (1.4 m) or a vertical map above ground. In Time series, choose a 1.4 m canyon point.',
      plane: 'horizontal_human_height',
      point: swAir.point
    }
  ],
  [
    'sw_radiation',
    {
      message: 'Use an above-ground map. In Time series, choose a canyon point at 0.2 m or 1.4 m.',
      plane: 'horizontal_ground',
      point: atGroundPoints.point
    }
  ],
  ['lw_radiation', atGroundPoints],
  ['ground_surface', atGroundPoints],
  ['heat_fluxes', atGroundPoints],
  [
    'facade',
    {
      message: 'In Time series, choose the windward or leeward Building façade.',
      point: (side) => `building_facade_${side}`
    }
  ],
  [
    'roof',
    {
      message: 'In Time series, choose Building roof.',
      point: () => 'building_roof'
    }
  ],
  [
    'soil',
    {
      message:
        'Use an underground map or Depth profile. In Time series, choose an underground canyon point.',
      plane: 'horizontal_underground',
      point: (side) => `urban_canyon_${side}_underground_deep`
    }
  ]
])

const unavailable = { message: 'Unavailable for this plot type and location.' }

type DisabledReason = {
  message: string
  easiestFix: Partial<CanonicalWorkspaceState>
}

export function getDisabledReason(
  item: VariableGroupOption | VariableOption,
  state: Partial<CanonicalWorkspaceState>
): DisabledReason | undefined {
  const members = 'variables' in item ? item.variables : [item]
  const destination = 'variables' in item ? availability.get(item.slug) : item.disabledReason
  if (!destination?.point || !state.variables || !members.length) return
  if (members.some((v) => !v.disabledReason)) return

  const variables = [...new Set([...state.variables, ...members.map((v) => v.slug)])]
  const { message, plane, point } = destination

  if (plane && (state.plotType === 'map' || state.plotType === 'differenceMap')) {
    return { message, easiestFix: { ...state, plane, variables } }
  }

  const side = 'point' in state && state.point?.includes('leeward') ? 'leeward' : 'windward'

  let scenarios = 'scenarios' in state ? state.scenarios : undefined
  if ('scenario' in state && state.scenario) {
    scenarios = [state.scenario]
    if ('reference' in state && state.reference) scenarios.push(state.reference)
  }
  if (!scenarios?.length) return

  return {
    message,
    easiestFix: { plotType: 'timeSeries', scenarios, point: point(side), variables }
  }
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

  getVariableDisabledReason(
    slug: VariableSlug,
    location: LocationSelection | null,
    point: TimeSeriesPoint | null
  ): Availability | undefined {
    if (!location) return { message: 'Select a scenario first.' }
    const variable = this.variables.get(slug)
    if (!variable) return { message: 'This variable is missing from the catalog.' }

    if (location.mode === 'plane') {
      if (variable.group !== 'surface_level' && variable.group !== 'building_data') {
        const heights = getPlaneAvailableHeightLevels(location.plane)
        if (heights.some((height) => variable.available_at.includes(height))) return undefined
      }
    } else {
      if (!point) return { message: 'No point selected under Location.' }
      const slugs = location.mode === 'depthPoint' ? point.d : point.v
      if (variable.available_at.includes(point.c[2]) && slugs.includes(slug)) return undefined
    }

    // SW radiation combines measurements from the air and the ground surface.
    if (variable.category_slug === 'sw_radiation') {
      return variable.group === 'surface_level' ? atGroundPoints : swAir
    }
    return availability.get(variable.category_slug) ?? unavailable
  }

  getAvailableVariables(
    location: LocationSelection | null,
    point: TimeSeriesPoint | null
  ): VariableGroupOption[] {
    return this.categories.map((category) => ({
      slug: category.slug,
      name: category.name,
      variables: category.variables.map((slug) => ({
        slug,
        label: this.getLabel(slug),
        disabledReason: this.getVariableDisabledReason(slug, location, point)
      }))
    }))
  }
}
