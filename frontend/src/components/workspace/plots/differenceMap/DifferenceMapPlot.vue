<script setup lang="ts">
import QueryState from '@/components/ui/QueryState.vue'
import { getSymmetricRange } from '@/lib/workspace/heatmap'
import type { DifferenceMapParams } from '@/lib/workspace/results'
import { useDifferenceMapQuery } from '@/queries/workspace/useDifferenceMapQuery'
import WorkspaceHeatmap from '../WorkspaceHeatmap.vue'

const props = defineProps<DifferenceMapParams>()
const query = useDifferenceMapQuery(() => props)
</script>

<template>
  <QueryState :query="query" error-message="Could not load difference map.">
    <template #ok="{ data }">
      <WorkspaceHeatmap
        :matrix="data"
        :plane="plane"
        :variable="variable"
        :custom-range="getSymmetricRange(data)"
      />
    </template>
  </QueryState>
</template>
