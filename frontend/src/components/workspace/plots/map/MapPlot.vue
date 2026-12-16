<script setup lang="ts">
import QueryState from '@/components/ui/QueryState.vue'
import type { ExpectedValueRange } from '@/lib/simulation/graphAxis'
import { getMatrixRange } from '@/lib/workspace/heatmap'
import type { PlaneParams } from '@/lib/workspace/results'
import { usePlaneQuery } from '@/queries/workspace/usePlaneQuery'
import { computed, onBeforeUnmount, watch } from 'vue'
import WorkspaceHeatmap from '../WorkspaceHeatmap.vue'

const props = defineProps<PlaneParams & { customRange?: ExpectedValueRange }>()

const emit = defineEmits<{
  dataRange: [range: ExpectedValueRange | null]
}>()

const planeQuery = usePlaneQuery(() => props)

const dataRange = computed(() => {
  const state = planeQuery.state.value
  if (state.status !== 'success') return null

  return getMatrixRange(state.data.data)
})

watch(dataRange, (range) => emit('dataRange', range), { immediate: true })
onBeforeUnmount(() => emit('dataRange', null))
</script>

<template>
  <QueryState :query="planeQuery" error-message="Could not load map.">
    <template #ok="{ data }">
      <WorkspaceHeatmap
        :matrix="data.data"
        :plane="plane"
        :variable="variable"
        :custom-range="customRange ?? dataRange ?? undefined"
      />
    </template>
  </QueryState>
</template>
