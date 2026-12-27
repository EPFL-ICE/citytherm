<script setup lang="ts">
import type { SimulationPlanePreset } from '@/lib/simulation/simulationResultPlanesUtils'
import { commonScale, type MapColorScale, type MapScales } from '@/lib/workspace/mapScales'
import type { ScenarioSlug } from '@/lib/workspace/scenarios'
import type { VariableOption, VariableSlug } from '@/lib/workspace/variables'
import MapPlotRow from './MapPlotRow.vue'

defineProps<{
  scenarios: ScenarioSlug[]
  variables: VariableOption[]
  plane: SimulationPlanePreset
  time: string
}>()

const scales = defineModel<MapScales>('scales', { required: true })

function updateScale(slug: VariableSlug, scale: MapColorScale) {
  scales.value = { ...scales.value, [slug]: scale }
}
</script>

<template>
  <div class="collection">
    <section v-for="{ slug, label } in variables" :key="slug">
      <h3 class="mb-3">{{ label }}</h3>

      <MapPlotRow
        :variable="slug"
        :scenarios="scenarios"
        :plane="plane"
        :time="time"
        :scale="scales[slug] ?? commonScale"
        @update:scale="updateScale(slug, $event)"
      />
    </section>
  </div>
</template>

<style scoped>
.collection {
  display: flex;
  flex-direction: column;
  gap: 32px;
}
</style>
