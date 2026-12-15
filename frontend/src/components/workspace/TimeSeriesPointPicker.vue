<script setup lang="ts">
import type { TimeSeriesPoint, TimeSeriesPointSlug } from '@/lib/workspace/locations'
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

function removePointHeight(name: string): string {
  return name.replace(/\s*\([^)]*\)$/, '')
}

function toPointItem(point: TimeSeriesPoint) {
  const [x, y, z] = point.c
  const displayX = 198 - x

  return {
    title: props.depthProfile ? removePointHeight(point.n) : point.n,
    value: point.s,
    props: {
      subtitle: props.depthProfile
        ? `x: ${displayX}, y: ${y}`
        : `x: ${displayX}, y: ${y}, z: ${z.toFixed(2)} m`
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
    label="Time series point"
    density="compact"
    hide-details
  />
  <v-alert v-if="pointsQuery.status.value === 'error'" type="error" density="compact">
    Could not load time series points.
  </v-alert>
</template>
