<script setup lang="ts">
import { getSymmetricRange, subtractMatrices } from '@/lib/workspace/heatmap'
import type { PlaneParams } from '@/lib/workspace/results'
import type { ScenarioSlug } from '@/lib/workspace/scenarios'
import { usePlaneQuery } from '@/queries/workspace/usePlaneQuery'
import { computed } from 'vue'
import WorkspaceHeatmap from './WorkspaceHeatmap.vue'

const props = defineProps<PlaneParams & { reference: ScenarioSlug }>()

const scenarioQuery = usePlaneQuery(() => props)
const referenceQuery = usePlaneQuery(() => ({
  scenario: props.reference,
  variable: props.variable,
  plane: props.plane,
  time: props.time
}))

const difference = computed(() => {
  const scenario = scenarioQuery.data.value
  const reference = referenceQuery.data.value
  if (!scenario || !reference) return null

  return subtractMatrices(scenario.data, reference.data)
})
</script>

<template>
  <h4>{{ scenario }} − {{ reference }}</h4>
  <v-alert
    v-if="scenarioQuery.error.value || referenceQuery.error.value"
    type="error"
    density="compact"
  >
    Could not load difference map.
  </v-alert>
  <v-progress-linear v-else-if="!difference" indeterminate />
  <WorkspaceHeatmap
    v-else
    :matrix="difference"
    :plane="plane"
    :variable="variable"
    :range="getSymmetricRange(difference)"
  />
</template>
