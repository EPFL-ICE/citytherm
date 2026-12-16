<script setup lang="ts">
import type { SimulationPlanePreset } from '@/lib/simulation/simulationResultPlanesUtils'
import type { ScenarioSlug } from '@/lib/workspace/scenarios'
import type { VariableSlug } from '@/lib/workspace/variables'
import { useVariablesQuery } from '@/queries/workspace/useVariablesQuery'
import MapPlotRow from './MapPlotRow.vue'

defineProps<{
  scenarios: ScenarioSlug[]
  variables: VariableSlug[]
  plane: SimulationPlanePreset
  time: string
}>()

const { data: catalog } = useVariablesQuery()
</script>

<template>
  <div class="collection">
    <section v-for="variable in variables" :key="variable">
      <h3 class="mb-3">{{ catalog?.getLabel(variable) ?? variable }}</h3>

      <MapPlotRow :variable="variable" :scenarios="scenarios" :plane="plane" :time="time" />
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
