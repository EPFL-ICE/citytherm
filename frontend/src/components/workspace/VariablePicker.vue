<script setup lang="ts">
import CheckboxTree, { type CheckboxTreeItem } from '@/components/ui/CheckboxTree.vue'
import type { CanonicalWorkspaceState } from '@/composables/useWorkspace'
import {
  getDisabledReason,
  type VariableGroupOption,
  type VariableOption,
  type VariableSlug
} from '@/lib/workspace/variables'
import { computed } from 'vue'

const props = defineProps<{
  available: VariableGroupOption[] | null
  error: Error | null
  state: Partial<CanonicalWorkspaceState>
}>()

const selectedVariables = defineModel<VariableSlug[]>({ required: true })
const emit = defineEmits<{ fix: [state: Partial<CanonicalWorkspaceState>] }>()

function treeItem(item: VariableGroupOption | VariableOption) {
  const reason = getDisabledReason(item, props.state)
  const first = 'variables' in item ? item.variables[0] : item
  return {
    slug: item.slug,
    name: 'variables' in item ? item.name : item.label,
    disabledReason: reason?.message ?? first?.disabledReason?.message,
    onFix: reason ? () => emit('fix', reason.easiestFix) : undefined
  }
}

const items = computed<CheckboxTreeItem[] | null>(
  () =>
    props.available?.map((group) => ({
      ...treeItem(group),
      children: group.variables.map(treeItem)
    })) ?? null
)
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
