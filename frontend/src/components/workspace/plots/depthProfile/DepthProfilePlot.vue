<script setup lang="ts">
import DepthChart from '@/components/charts/DepthChart.vue'
import QueryState from '@/components/ui/QueryState.vue'
import { toDepthChart, type DepthSettings } from '@/lib/workspace/depthProfile'
import type { PointParams } from '@/lib/workspace/results'
import { useDepthProfileQuery } from '@/queries/workspace/useDepthProfileQuery'
import { computed } from 'vue'

const props = defineProps<PointParams & { label: string }>()
const settings = defineModel<DepthSettings>('settings', { required: true })
const depthQuery = useDepthProfileQuery(() => props)

const chart = computed(() => {
  const result = depthQuery.data.value
  if (!result) return null

  return toDepthChart(result, { label: props.label, ...settings.value })
})
</script>

<template>
  <div class="d-flex flex-wrap ga-4 mb-4">
    <v-switch
      :model-value="settings.inferMinMax"
      label="Infer min/max from data"
      density="compact"
      hide-details
      @update:model-value="settings = { ...settings, inferMinMax: $event === true }"
    />
    <v-switch
      :model-value="settings.cutAt2m"
      label="Limit depth axis to 2 m"
      density="compact"
      hide-details
      @update:model-value="settings = { ...settings, cutAt2m: $event === true }"
    />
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
