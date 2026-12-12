<script setup lang="ts">
import type { PlotType } from '@/components/workspace/PlotTypeSelect.vue'
import {
  getSimulationPresetsForScenarioSlug,
  type SimulationPlanePreset
} from '@/lib/simulation/simulationResultPlanesUtils'
import { getMainScenario, locationModeByPlotType } from '@/lib/workspace/locations'
import type { ScenarioSelection } from '@/lib/workspace/scenarios'
import { computed, watch } from 'vue'

const props = defineProps<{
  plotType: PlotType
  scenarios: ScenarioSelection
}>()

const selectedPlane = defineModel<SimulationPlanePreset | null>({
  required: true
})

const scenario = computed(() => getMainScenario(props.scenarios))

const availablePlanes = computed(() => {
  if (!scenario.value) return []
  if (locationModeByPlotType[props.plotType] !== 'plane') return []

  const presets = getSimulationPresetsForScenarioSlug(scenario.value)
  const slugs = Object.keys(presets) as SimulationPlanePreset[]

  return slugs.map((slug) => ({
    title: presets[slug].name,
    value: slug,
    props: {
      subtitle: presets[slug].description
    }
  }))
})

watch(
  availablePlanes,
  (planes) => {
    if (planes.some((plane) => plane.value === selectedPlane.value)) return

    selectedPlane.value =
      planes.find((plane) => plane.value === 'horizontal_human_height')?.value ??
      planes[0]?.value ??
      null
  },
  { immediate: true }
)
</script>

<template>
  <div v-if="!scenario" class="text-body-2 text-medium-emphasis">Select a scenario first.</div>

  <v-select
    v-else
    v-model="selectedPlane"
    :items="availablePlanes"
    label="Plane"
    density="compact"
    hide-details
  />
</template>
