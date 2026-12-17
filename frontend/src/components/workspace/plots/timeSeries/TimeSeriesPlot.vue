<script setup lang="ts">
import LineChart from '@/components/charts/LineChart.vue'
import QueryState from '@/components/ui/QueryState.vue'
import type { MultiTimeSeriesParams } from '@/lib/workspace/results'
import type { ScenarioSlug } from '@/lib/workspace/scenarios'
import { toTimeSeriesChart } from '@/lib/workspace/timeSeries'
import {
  TimeSeriesLoadError,
  useMultiTimeSeriesQuery
} from '@/queries/workspace/useMultiTimeSeriesQuery'
import { useScenariosQuery } from '@/queries/workspace/useScenariosQuery'
import { computed } from 'vue'

const props = defineProps<MultiTimeSeriesParams>()
const { data: scenarioCatalog } = useScenariosQuery()
const query = useMultiTimeSeriesQuery(() => props)
function scenarioSlugToId(slug: ScenarioSlug) {
  return scenarioCatalog.value?.getId(slug) ?? slug
}

const errorMessage = computed(() => {
  const error = query.error.value
  if (!(error instanceof TimeSeriesLoadError)) return error?.message
  return `Could not load time series for ${scenarioSlugToId(error.scenario)}.`
})

const chart = computed(() => {
  const inputs = query.data.value
  if (!inputs) return null

  return toTimeSeriesChart(
    inputs.map(({ scenario, result }) => ({ name: scenarioSlugToId(scenario), result }))
  )
})
</script>

<template>
  <QueryState :query="query" :error-message="errorMessage">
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
