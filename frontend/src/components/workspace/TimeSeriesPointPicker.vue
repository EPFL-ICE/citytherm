<script setup lang="ts">
import QueryState from '@/components/ui/QueryState.vue'
import type { PlotType } from '@/components/workspace/PlotTypeSelect.vue'
import {
  getDepthProfilePoints,
  getMainScenario,
  locationModeByPlotType,
  type TimeSeriesPoint,
  type TimeSeriesPointSlug
} from '@/lib/workspace/locations'
import type { ScenarioSelection } from '@/lib/workspace/scenarios'
import { useTimeSeriesPointsQuery } from '@/queries/workspace/useTimeSeriesPointsQuery'
import { computed, watch } from 'vue'

const props = defineProps<{
  plotType: PlotType
  scenarios: ScenarioSelection
}>()

const selectedPoint = defineModel<TimeSeriesPointSlug | null>({
  required: true
})

const scenario = computed(() => getMainScenario(props.scenarios))
const locationMode = computed(() => locationModeByPlotType[props.plotType])
const isDepthProfile = computed(() => locationMode.value === 'depthPoint')

const pointsQuery = useTimeSeriesPointsQuery(scenario)

const availablePoints = computed(() => {
  const points = pointsQuery.data.value ?? []

  return isDepthProfile.value ? getDepthProfilePoints(points) : points
})

watch(
  availablePoints,
  (points) => {
    if (pointsQuery.status.value !== 'success') return
    if (points.some((point) => point.s === selectedPoint.value)) return

    selectedPoint.value = points[0]?.s ?? null
  },
  { immediate: true }
)

function removePointHeight(name: string): string {
  return name.replace(/\s*\([^)]*\)$/, '')
}

function pointItemProps(point: TimeSeriesPoint) {
  const [x, y, z] = point.c
  const displayX = 198 - x

  return {
    title: isDepthProfile.value ? removePointHeight(point.n) : point.n,
    subtitle: isDepthProfile.value
      ? `x: ${displayX}, y: ${y}`
      : `x: ${displayX}, y: ${y}, z: ${z.toFixed(2)} m`,
    value: point.s
  }
}
</script>

<template>
  <div v-if="!scenario" class="text-body-2 text-medium-emphasis">Select a scenario first.</div>

  <QueryState v-else :query="pointsQuery" error-message="Could not load time series points.">
    <template #ok>
      <v-select
        v-model="selectedPoint"
        :items="availablePoints"
        :item-props="pointItemProps"
        label="Time series point"
        density="compact"
        hide-details
      />
    </template>
  </QueryState>
</template>
