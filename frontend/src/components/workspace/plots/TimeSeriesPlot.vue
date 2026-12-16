<script setup lang="ts">
import LineChart from '@/components/charts/LineChart.vue'
import type { TimeSeriesPointSlug } from '@/lib/workspace/locations'
import type { ScenarioSlug } from '@/lib/workspace/scenarios'
import { toTimeSeriesChart, type TimeSeriesInput } from '@/lib/workspace/timeSeries'
import type { VariableSlug } from '@/lib/workspace/variables'
import { useTimeSeriesQuery } from '@/queries/workspace/useTimeSeriesQuery'
import { computed } from 'vue'

const props = defineProps<{
  scenarios: ScenarioSlug[]
  variable: VariableSlug
  point: TimeSeriesPointSlug
}>()

const queries = props.scenarios.map((scenario) => ({
  scenario,
  query: useTimeSeriesQuery(() => ({
    scenario,
    variable: props.variable,
    point: props.point
  }))
}))

const failed = computed(() => queries.find(({ query }) => query.error.value))
const chart = computed(() => {
  const inputs: TimeSeriesInput[] = []
  for (const { scenario, query } of queries) {
    const result = query.data.value
    if (!result) return null
    inputs.push({ scenario, result })
  }
  return toTimeSeriesChart(inputs)
})
</script>

<template>
  <v-alert v-if="failed" type="error" density="compact">
    Could not load time series for {{ failed.scenario }}.
  </v-alert>
  <v-progress-linear v-else-if="!chart" indeterminate />
  <p v-else-if="!chart.axisX.slots.length">No common time samples available.</p>
  <div v-else class="chart">
    <LineChart :axis-x="chart.axisX" :series="chart.series" />
  </div>
</template>

<style scoped>
.chart {
  height: 450px;
}
</style>
