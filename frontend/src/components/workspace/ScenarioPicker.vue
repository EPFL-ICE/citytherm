<script setup lang="ts">
import QueryState from '@/components/ui/QueryState.vue'
import type { Scenario, ScenarioSelection, ScenarioSlug } from '@/lib/workspace/scenarios'
import { useScenariosQuery } from '@/queries/workspace/useScenariosQuery'

const selection = defineModel<ScenarioSelection>({ required: true })

const scenariosQuery = useScenariosQuery()

function scenarioTitle(scenario: Scenario): string {
  return `${scenario.id} — ${scenario.name}`
}

function scenariosExcept(scenarios: Scenario[], slug: ScenarioSlug): Scenario[] {
  return scenarios.filter((scenario) => scenario.slug !== slug)
}

function selectScenario(scenario: ScenarioSlug) {
  if (selection.value.mode !== 'multiple') {
    selection.value = { ...selection.value, scenario }
  }
}

function selectReference(reference: ScenarioSlug) {
  if (selection.value.mode === 'compareToReference') {
    selection.value = { ...selection.value, reference }
  }
}

function selectScenarios(scenarios: ScenarioSlug[]) {
  selection.value = { mode: 'multiple', scenarios }
}
</script>

<template>
  <QueryState :query="scenariosQuery" error-message="Could not load scenarios.">
    <template #ok="{ data: scenarios }">
      <div class="d-flex flex-column ga-2">
        <v-select
          v-if="selection.mode === 'multiple'"
          label="Scenarios"
          :items="scenarios"
          :item-title="scenarioTitle"
          item-value="slug"
          :model-value="selection.scenarios"
          multiple
          density="compact"
          hide-details
          @update:model-value="selectScenarios"
        />

        <template v-else>
          <v-select
            label="Scenario"
            :items="
              selection.mode === 'compareToReference'
                ? scenariosExcept(scenarios, selection.reference)
                : scenarios
            "
            :item-title="scenarioTitle"
            item-value="slug"
            :model-value="selection.scenario"
            density="compact"
            hide-details
            @update:model-value="selectScenario"
          />

          <v-select
            v-if="selection.mode === 'compareToReference'"
            label="Reference"
            :items="scenariosExcept(scenarios, selection.scenario)"
            :item-title="scenarioTitle"
            item-value="slug"
            :model-value="selection.reference"
            density="compact"
            hide-details
            @update:model-value="selectReference"
          />
        </template>
      </div>
    </template>
  </QueryState>
</template>
