<script setup lang="ts">
import { computed } from 'vue'
import type { SharedOrbitControls } from '@/lib/3d/sharedOrbitControls'
import type { SimulationPlane } from '@/lib/simulation/simulationResultPlanesUtils'
import { useScenarioMapQuery } from '@/queries/workspace/useScenarioMapQuery'
import type { ScenarioMap } from '@/stores/simulation/scenarios'
import MapPreview from './MapPreview.vue'

const props = defineProps<{
  scenarioId: string
  orbitControls?: SharedOrbitControls
  plane?: SimulationPlane | null
  point?: { x: number; y: number; z: number } | null
}>()

const { data, isLoading, error } = useScenarioMapQuery(() => props.scenarioId)

// Keep the current map visible while the next scenario loads.
const map = computed<ScenarioMap | undefined>((previous) => {
  if (isLoading.value) return data.value ?? previous
  return error.value ? undefined : data.value
})
</script>

<template>
  <div class="scenario-preview">
    <MapPreview
      v-if="map"
      :map="map"
      :orbit-controls="orbitControls"
      :plane="plane"
      :point="point"
    />

    <v-alert v-if="error && !isLoading" type="error">
      Could not load scenario {{ scenarioId }}.
    </v-alert>

    <div v-if="isLoading" class="preview-loading" role="status">
      <v-progress-circular color="primary" :size="64" indeterminate aria-label="Loading preview" />
    </div>
  </div>
</template>

<style scoped>
.scenario-preview {
  position: relative;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.preview-loading {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: rgb(0 0 0 / 24%);
}
</style>
