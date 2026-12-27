<script setup lang="ts">
import QueryState from '@/components/ui/QueryState.vue'
import { differenceColormap } from '@/config/simulationVariablesConfig'
import { Range } from '@/lib/workspace/Range'
import type { DifferenceMapParams } from '@/lib/workspace/results'
import { useDifferenceMapQuery } from '@/queries/workspace/useDifferenceMapQuery'
import { computed } from 'vue'
import WorkspaceHeatmap from '../WorkspaceHeatmap.vue'

const props = defineProps<DifferenceMapParams>()
const query = useDifferenceMapQuery(() => props)
const range = computed(() =>
  (query.data.value?.range ?? new Range(0, 1)).padIfConstant().symmetric()
)
</script>

<template>
  <QueryState :query="query" error-message="Could not load difference map.">
    <template #ok="{ data }">
      <WorkspaceHeatmap
        :matrix="data"
        :plane="plane"
        :variable="variable"
        :custom-range="range"
        :colormap="differenceColormap"
      />
    </template>
  </QueryState>
</template>
