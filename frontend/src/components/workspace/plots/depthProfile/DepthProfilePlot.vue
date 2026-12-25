<script setup lang="ts">
import DepthChart from '@/components/charts/DepthChart.vue'
import QueryState from '@/components/ui/QueryState.vue'
import { toDepthChart } from '@/lib/workspace/depthProfile'
import type { PointParams } from '@/lib/workspace/results'
import { useDepthProfileQuery } from '@/queries/workspace/useDepthProfileQuery'
import { useVariablesQuery } from '@/queries/workspace/useVariablesQuery'
import { computed, ref } from 'vue'

const props = defineProps<PointParams>()
const { data: catalog } = useVariablesQuery()
const depthQuery = useDepthProfileQuery(() => props)

const cutAt2m = ref(true)
const inferMinMax = ref(false)
const chart = computed(() => {
  const result = depthQuery.data.value
  if (!result) return null

  return toDepthChart(result, {
    label: catalog.value?.getLabel(props.variable) ?? props.variable,
    cutAt2m: cutAt2m.value,
    inferMinMax: inferMinMax.value
  })
})
</script>

<template>
  <div class="d-flex flex-wrap ga-4 mb-4">
    <v-switch
      v-model="inferMinMax"
      label="Infer min/max from data"
      density="compact"
      hide-details
    />
    <v-switch v-model="cutAt2m" label="Limit depth axis to 2 m" density="compact" hide-details />
  </div>
  <QueryState :query="depthQuery" error-message="Could not load depth profile.">
    <template #ok>
      <div v-if="chart" class="chart">
        <DepthChart :axis-x="chart.axisX" :axis-y="chart.axisY" :series="chart.series" />
      </div>
      <p v-else>No depth samples available.</p>
    </template>
  </QueryState>
</template>

<style scoped>
.chart {
  height: max(550px, 70vh);
}
</style>
