<script setup lang="ts">
import type {
  SimulationPlaneOption,
  SimulationPlanePreset
} from '@/lib/simulation/simulationResultPlanesUtils'

const props = defineProps<{
  planes: SimulationPlaneOption[]
}>()

const selectedPlane = defineModel<SimulationPlanePreset>({ required: true })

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
    :model-value="props.planes.length ? selectedPlane : null"
    :disabled="!props.planes.length"
    :items="props.planes"
    :item-props="planeItemProps"
    :list-props="{ lines: false }"
    label="Location"
    density="compact"
    hide-details
    @update:model-value="selectedPlane = $event"
  />
</template>
