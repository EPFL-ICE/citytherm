<script setup lang="ts">
import type { Scenario, ScenarioSelection, ScenarioSlug } from '@/lib/workspace/scenarios'

const props = defineProps<{
  scenarios: Scenario[]
}>()

const selection = defineModel<ScenarioSelection>({ required: true })

function scenarioTitle(scenario: Scenario): string {
  return `${scenario.id} — ${scenario.name}`
}

function scenariosExcept(slug: ScenarioSlug): Scenario[] {
  return props.scenarios.filter((scenario) => scenario.slug !== slug)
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
  <div class="d-flex flex-column ga-2">
    <v-select
      v-if="selection.mode === 'multiple'"
      label="Scenarios"
      :items="props.scenarios"
      :item-title="scenarioTitle"
      item-value="slug"
      :model-value="selection.scenarios"
      @update:model-value="selectScenarios"
      multiple
      density="compact"
      hide-details
    />

    <template v-else>
      <v-select
        label="Scenario"
        :items="
          selection.mode === 'compareToReference'
            ? scenariosExcept(selection.reference)
            : props.scenarios
        "
        :item-title="scenarioTitle"
        item-value="slug"
        :model-value="selection.scenario"
        @update:model-value="selectScenario"
        density="compact"
        hide-details
      />

      <v-select
        v-if="selection.mode === 'compareToReference'"
        label="Reference"
        :items="scenariosExcept(selection.scenario)"
        :item-title="scenarioTitle"
        item-value="slug"
        :model-value="selection.reference"
        @update:model-value="selectReference"
        density="compact"
        hide-details
      />
    </template>
  </div>
</template>
