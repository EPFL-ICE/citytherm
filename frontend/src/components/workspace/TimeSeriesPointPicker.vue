<script setup lang="ts">
import {
  getPointDescription,
  removePointHeight,
  type TimeSeriesPoint,
  type TimeSeriesPointSlug
} from '@/lib/workspace/locations'
import type { ScenarioSlug } from '@/lib/workspace/scenarios'
import { useTimeSeriesPointsQuery } from '@/queries/workspace/useTimeSeriesPointsQuery'
import { computed } from 'vue'

const props = defineProps<{
  scenario: ScenarioSlug | null
  points: TimeSeriesPoint[]
  depthProfile: boolean
}>()

const selectedPoint = defineModel<TimeSeriesPointSlug | null>({ required: true })
const pointsQuery = useTimeSeriesPointsQuery(() => props.scenario)

function toPointItem(point: TimeSeriesPoint) {
  return {
    title: props.depthProfile ? removePointHeight(point.n) : point.n,
    value: point.s,
    props: {
      subtitle: getPointDescription(point)
    }
  }
}

const items = computed(() => props.points.map(toPointItem))
</script>

<template>
  <v-select
    v-model="selectedPoint"
    :items="items"
    :disabled="!props.points.length"
    :loading="pointsQuery.isLoading.value"
    :list-props="{ lines: false }"
    label="Location"
    density="compact"
    hide-details
  />
  <v-alert v-if="pointsQuery.status.value === 'error'" type="error" density="compact">
    Could not load time series points.
  </v-alert>
</template>
