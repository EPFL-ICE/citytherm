<script setup lang="ts">
import MatrixHeatmap from '@/components/charts/MatrixHeatmap.vue'
import { dataToHeatmapData } from '@/components/simulation/heatmap/heatmapUtils'
import { simulationVariablesConfig } from '@/config/simulationVariablesConfig'
import { getGraphAxesForPlane, type ExpectedValueRange } from '@/lib/simulation/graphAxis'
import type { SimulationPlanePreset } from '@/lib/simulation/simulationResultPlanesUtils'
import { getSharedRange } from '@/lib/workspace/heatmap'
import type { Matrix } from '@/lib/workspace/results'
import type { VariableSlug } from '@/lib/workspace/variables'
import { computed } from 'vue'

const props = defineProps<{
  matrix: Matrix
  plane: SimulationPlanePreset
  variable: VariableSlug
  customRange?: ExpectedValueRange
}>()

const axes = computed(() => {
  const { x, y } = getGraphAxesForPlane(props.plane)
  // MatrixHeatmap uses exclusive category bounds, including for vertical slices.
  return {
    x: { ...x, max: props.matrix.length },
    y: { ...y, max: props.matrix[0]?.length ?? 0 }
  }
})
const data = computed(() => dataToHeatmapData(props.matrix, true, props.plane))
const range = computed(() => props.customRange ?? getSharedRange([props.matrix]))
const colormap = computed(() => {
  const config = simulationVariablesConfig[props.variable] ?? simulationVariablesConfig.default
  return config.heatmap.colormap
})
</script>

<template>
  <div class="heatmap" :class="{ vertical: axes.y.valuesOverride }">
    <MatrixHeatmap
      :axis-x="axes.x"
      :axis-y="axes.y"
      :data="data"
      :override-min-max="range"
      :colormap="colormap"
      reset-visual-map-range-on-data-change
    />
  </div>
</template>

<style scoped>
.heatmap {
  width: 100%;
  max-width: 80vh;
  aspect-ratio: 1.15;
  min-height: 310px;
  margin: 16px auto 0;
}

.vertical {
  max-width: none;
  aspect-ratio: 2.4;
}
</style>
