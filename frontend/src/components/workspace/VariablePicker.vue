<script setup lang="ts">
import CheckboxTree, { type CheckboxTreeItem } from '@/components/ui/CheckboxTree.vue'
import QueryState from '@/components/ui/QueryState.vue'
import type { VariableSlug } from '@/lib/workspace/variables'
import { useVariablesQuery } from '@/queries/workspace/useVariablesQuery'
import { computed } from 'vue'

const props = defineProps<{
  available: ReadonlySet<VariableSlug>
}>()

const selectedVariables = defineModel<VariableSlug[]>({ required: true })
const variablesQuery = useVariablesQuery()

const items = computed<CheckboxTreeItem[]>(() => {
  const catalog = variablesQuery.data.value
  if (!catalog) return []

  return catalog.categories.map((category) => ({
    slug: category.slug,
    name: category.name,
    children: category.variables.map((slug) => ({
      slug,
      name: catalog.getLabel(slug),
      enabled: props.available.has(slug)
    }))
  }))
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
