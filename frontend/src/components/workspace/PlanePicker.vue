<script setup lang="ts">
import {
  getSimulationPresetsForScenarioSlug,
  type SimulationPlaneOption,
  type SimulationPlanePreset
} from '@/lib/simulation/simulationResultPlanesUtils'
import { getMainScenario, type ScenarioSelection } from '@/lib/workspace/scenarios'
import { computed } from 'vue'

const props = defineProps<{
  scenarios: ScenarioSelection
}>()

const selectedPlane = defineModel<SimulationPlanePreset>({ required: true })

const availablePlanes = computed(() => {
  const scenario = getMainScenario(props.scenarios)
  if (!scenario) return []

  return Object.values(getSimulationPresetsForScenarioSlug(scenario))
})

function planeItemProps(plane: SimulationPlaneOption) {
  return {
    title: plane.name,
    subtitle: plane.description,
    value: plane.slug
  }
}
</script>

<template>
  <v-select
    v-if="availablePlanes.length"
    v-model="selectedPlane"
    :items="availablePlanes"
    :item-props="planeItemProps"
    label="Plane"
    density="compact"
    hide-details
  />

  <div v-else class="text-body-2 text-medium-emphasis">Select a scenario first.</div>
</template>
