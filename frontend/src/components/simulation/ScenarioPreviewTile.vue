<script setup lang="ts">
import type { SharedOrbitControls } from '@/lib/3d/sharedOrbitControls'
import { formatScenario, type Scenario, type ScenarioSlug } from '@/lib/workspace/scenarios'
import { ref } from 'vue'
import { Intersect as vIntersect } from 'vuetify/directives'
import ScenarioInfo from './ScenarioInfo.vue'
import ScenarioPreview from './ScenarioPreview.vue'

defineProps<{
  slug: ScenarioSlug
  scenario?: Scenario
  orbitControls?: SharedOrbitControls
}>()

const visible = ref(false)

function onVisibility(intersects: boolean) {
  visible.value = intersects
}

function routeWheel(event: WheelEvent) {
  // Let the browser scroll the grid before OrbitControls can consume the wheel.
  if (!event.altKey) event.stopPropagation()
}
</script>

<template>
  <article class="tile bg-surface border rounded-lg">
    <header class="d-flex align-center justify-space-between ga-2 px-4 py-2 border-b">
      <h3 class="text-subtitle-2">{{ scenario ? formatScenario(scenario) : slug }}</h3>
      <ScenarioInfo v-if="scenario" :scenario="scenario" />
    </header>
    <div v-intersect="onVisibility" class="frame" @wheel.capture="routeWheel">
      <p v-if="!scenario" role="status" class="pa-4">Scenario unavailable.</p>
      <ScenarioPreview v-else-if="visible" :scenario-id="slug" :orbit-controls="orbitControls" />
    </div>
  </article>
</template>

<style scoped>
.tile {
  container-type: inline-size;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  min-width: 0;
  overflow: hidden;
}

.frame {
  position: relative;
  align-self: center;
  height: 100%;
  /* The camera has a fixed vertical FOV. Keep the map in view in tall tiles. */
  max-height: 72cqw;
  min-width: 0;
  overflow: hidden;
}
</style>
