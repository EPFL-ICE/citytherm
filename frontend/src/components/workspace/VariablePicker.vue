<script setup lang="ts">
import CheckboxTree, { type CheckboxTreeItem } from '@/components/ui/CheckboxTree.vue'
import QueryState from '@/components/ui/QueryState.vue'
import type { LocationSelection } from '@/lib/workspace/locations'
import { getMainScenario, type ScenarioSelection } from '@/lib/workspace/scenarios'
import type { VariableSlug } from '@/lib/workspace/variables'
import { useTimeSeriesPointsQuery } from '@/queries/workspace/useTimeSeriesPointsQuery'
import { useVariablesQuery } from '@/queries/workspace/useVariablesQuery'
import { computed, watchPostEffect } from 'vue'

const props = defineProps<{
  location: LocationSelection
  scenarios: ScenarioSelection
}>()

const selectedVariables = defineModel<VariableSlug[]>({ required: true })

const variablesQuery = useVariablesQuery()
const mainScenario = computed(() => getMainScenario(props.scenarios))
const pointsQuery = useTimeSeriesPointsQuery(() =>
  props.location.mode === 'plane' ? null : mainScenario.value
)

const selectedPoint = computed(() => {
  const location = props.location
  if (location.mode === 'plane') return null

  return pointsQuery.data.value?.find((point) => point.s === location.point) ?? null
})

const enabledVariables = computed(() => {
  const catalog = variablesQuery.data.value
  if (!catalog) return new Set<VariableSlug>()

  return catalog.getAvailableSlugs(props.location, selectedPoint.value)
})

const items = computed<CheckboxTreeItem[]>(() => {
  const catalog = variablesQuery.data.value
  if (!catalog) return []

  return catalog.categories.map((category) => ({
    slug: category.slug,
    name: category.name,
    children: category.variables.map((slug) => ({
      slug,
      name: catalog.getLabel(slug),
      enabled: enabledVariables.value.has(slug)
    }))
  }))
})

// Let the location picker set its default before validating a cached catalog.
watchPostEffect(() => {
  if (variablesQuery.status.value !== 'success') return
  if (
    props.location.mode !== 'plane' &&
    mainScenario.value &&
    pointsQuery.status.value !== 'success'
  ) {
    return
  }

  const validSelection = selectedVariables.value.filter((slug) => enabledVariables.value.has(slug))

  if (validSelection.length !== selectedVariables.value.length) {
    selectedVariables.value = validSelection
  }
})
</script>

<template>
  <QueryState :query="variablesQuery" error-message="Could not load variables.">
    <template #ok>
      <CheckboxTree
        v-model="selectedVariables"
        :items="items"
        :initially-open="{ atmospheric: true, comfort: true }"
      />
    </template>
  </QueryState>
</template>
