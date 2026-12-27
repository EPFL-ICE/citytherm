<script setup lang="ts">
import CheckboxTree, { type CheckboxTreeItem } from '@/components/ui/CheckboxTree.vue'
import type { VariableGroupOption, VariableSlug } from '@/lib/workspace/variables'
import { computed } from 'vue'

const props = defineProps<{
  available: VariableGroupOption[] | null
  error: Error | null
}>()

const selectedVariables = defineModel<VariableSlug[]>({ required: true })

const items = computed<CheckboxTreeItem[] | null>(() => {
  if (props.available === null) return null

  return props.available.map((category) => ({
    slug: category.slug,
    name: category.name,
    disabledReason: category.disabledReason,
    children: category.variables.map((variable) => ({
      slug: variable.slug,
      name: variable.label,
      enabled: variable.disabledReason == null
    }))
  }))
})
</script>

<template>
  <v-alert v-if="error" type="error" density="compact">Could not load variables.</v-alert>
  <v-progress-linear v-else-if="items === null" aria-label="Loading variables" indeterminate />
  <template v-else>
    <div class="text-body-2 text-medium-emphasis">
      Tick a group or open it to tick single variables
    </div>
    <CheckboxTree
      v-model="selectedVariables"
      :items="items"
      :initially-open="{ atmospheric: true, comfort: true }"
    />
  </template>
</template>
