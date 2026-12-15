import type { PlotType } from './plots'

export type ScenarioSlug = string

export interface Scenario {
  slug: ScenarioSlug
  id: string
  name: string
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
