import type { PlotType } from '@/components/workspace/PlotTypeSelect.vue'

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

export function changeScenarioSelectionMode(
  selection: ScenarioSelection,
  mode: ScenarioSelectionMode
): ScenarioSelection {
  if (selection.mode === mode) return selection

  const scenario =
    selection.mode === 'multiple' ? (selection.scenarios[0] ?? 'S3_3') : selection.scenario

  switch (mode) {
    case 'single':
      return { mode, scenario }

    case 'compareToReference':
      return {
        mode,
        scenario,
        reference: scenario === 'S0' ? 'S3_3' : 'S0'
      }

    case 'multiple':
      return { mode, scenarios: [scenario] }
  }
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
