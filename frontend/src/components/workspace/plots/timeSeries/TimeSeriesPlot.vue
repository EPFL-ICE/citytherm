<script setup lang="ts">
import LineChart from '@/components/charts/LineChart.vue'
import QueryState from '@/components/ui/QueryState.vue'
import type { MultiTimeSeriesParams } from '@/lib/workspace/results'
import { toTimeSeriesChart } from '@/lib/workspace/timeSeries'
import { useMultiTimeSeriesQuery } from '@/queries/workspace/useMultiTimeSeriesQuery'
import { computed } from 'vue'

const props = defineProps<MultiTimeSeriesParams>()
const query = useMultiTimeSeriesQuery(() => props)

const chart = computed(() => {
  const inputs = query.data.value
  return inputs ? toTimeSeriesChart(inputs) : null
})
</script>

<template>
  <QueryState :query="query" :error-message="query.error.value?.message">
    <template #ok>
      <div v-if="chart?.axisX.slots.length" class="chart">
        <LineChart :axis-x="chart.axisX" :series="chart.series" />
      </div>
      <p v-else>No common time samples available.</p>
    </template>
  </QueryState>
</template>

<style scoped>
.chart {
  height: 450px;
}
</style>
