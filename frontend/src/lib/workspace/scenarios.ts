import type { PlotType } from './plots'

export type ScenarioSlug = string

export interface Scenario {
  slug: ScenarioSlug
  id: string
  name: string
  description?: string
  primaryAnalysisFocus?: string
}

export function formatScenario({ id, name }: Scenario): string {
  return `${id} — ${name}`
}

export interface ScenarioCatalogData {
  scenarios: Record<ScenarioSlug, Scenario>
}

export function getScenario(
  scenarios: Record<ScenarioSlug, Scenario>,
  slug: ScenarioSlug
): Scenario | undefined {
  return Object.prototype.hasOwnProperty.call(scenarios, slug) ? scenarios[slug] : undefined
}

export class ScenarioCatalog {
  private readonly bySlug: Record<ScenarioSlug, Scenario>
  readonly list: Scenario[]

  constructor(data: ScenarioCatalogData) {
    this.bySlug = data.scenarios
    this.list = Object.values(this.bySlug)
  }

  get(slug: ScenarioSlug): Scenario | undefined {
    return getScenario(this.bySlug, slug)
  }

  getId(slug: ScenarioSlug): string {
    return this.get(slug)?.id ?? slug
  }

  getLabel(slug: ScenarioSlug): string {
    const scenario = this.get(slug)
    return scenario ? formatScenario(scenario) : slug
  }
}

export type ScenarioSelectionMode = 'single' | 'compareToReference' | 'multiple'

export const scenarioModeByPlotType = {
  map: 'multiple',
  differenceMap: 'compareToReference',
  timeSeries: 'multiple',
  depthProfile: 'single'
} as const satisfies Record<PlotType, ScenarioSelectionMode>

export type ScenarioSelection =
  | {
      mode: 'single'
      scenario: ScenarioSlug
    }
  | {
      mode: 'compareToReference'
      scenario: ScenarioSlug
      reference: ScenarioSlug
    }
  | {
      mode: 'multiple'
      scenarios: ScenarioSlug[]
    }

export function getMainScenario(selection: ScenarioSelection): ScenarioSlug | null {
  switch (selection.mode) {
    case 'single':
    case 'compareToReference':
      return selection.scenario

    case 'multiple':
      return selection.scenarios[0] ?? null
  }
}
