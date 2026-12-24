<script setup lang="ts">
import { ref, shallowRef, watch } from 'vue'
import type { SimulationPlane } from '@/lib/simulation/simulationResultPlanesUtils'
import { useScenariosStore, type ScenarioMap } from '@/stores/simulation/scenarios'
import MapPreview from './MapPreview.vue'

const props = defineProps<{
  scenarioId: string
  plane?: SimulationPlane | null
  point?: { x: number; y: number; z: number } | null
}>()

const scenarios = useScenariosStore()
const map = shallowRef<ScenarioMap | null>(null)
const loading = ref(false)
const failed = ref(false)

watch(
  () => props.scenarioId,
  async (id, _, onCleanup) => {
    let stale = false
    onCleanup(() => {
      stale = true
    })

    loading.value = true
    failed.value = false

    try {
      const result = await scenarios.getScenarioMap(id)
      if (!stale) map.value = result
    } catch {
      if (stale) return
      map.value = null
      failed.value = true
    } finally {
      if (!stale) loading.value = false
    }
  },
  { immediate: true }
)
</script>

<template>
  <div class="scenario-preview">
    <MapPreview v-if="map" :map="map" :plane="plane" :point="point" />

    <v-alert v-if="failed" type="error"> Could not load scenario {{ scenarioId }}. </v-alert>

    <v-overlay :model-value="loading" contained persistent class="align-center justify-center">
      <v-progress-circular color="primary" :size="64" indeterminate />
    </v-overlay>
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
</style>
