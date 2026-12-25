<script setup lang="ts">
import QueryState from '@/components/ui/QueryState.vue'
import type { Scenario, ScenarioSelection, ScenarioSlug } from '@/lib/workspace/scenarios'
import { useScenariosQuery } from '@/queries/workspace/useScenariosQuery'
import { ref } from 'vue'

const props = defineProps<{ openOnMount?: boolean }>()
const selection = defineModel<ScenarioSelection>({ required: true })

const menu = ref(props.openOnMount ?? false)
const scenariosQuery = useScenariosQuery()

function itemPropsFor(field: 'scenario' | 'reference') {
  const otherField = field === 'scenario' ? 'reference' : 'scenario'

  return (scenario: Scenario) => ({
    title: scenariosQuery.data.value?.getLabel(scenario.slug) ?? scenario.slug,
    value: scenario.slug,
    disabled:
      selection.value.mode === 'compareToReference' && scenario.slug === selection.value[otherField]
  })
}

const scenarioItemProps = itemPropsFor('scenario')
const referenceItemProps = itemPropsFor('reference')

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
    <template #ok="{ data: catalog }">
      <div class="d-flex flex-column ga-2">
        <v-select
          v-if="selection.mode === 'multiple'"
          v-model:menu="menu"
          label="Scenario(s)"
          :items="catalog.list"
          :item-props="scenarioItemProps"
          :model-value="selection.scenarios"
          multiple
          density="compact"
          hide-details
          @update:model-value="selectScenarios"
        />

        <template v-else>
          <v-select
            label="Scenario"
            :items="catalog.list"
            :item-props="scenarioItemProps"
            :model-value="selection.scenario"
            density="compact"
            hide-details
            @update:model-value="selectScenario"
          />

          <v-select
            v-if="selection.mode === 'compareToReference'"
            label="Reference"
            :items="catalog.list"
            :item-props="referenceItemProps"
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
