<script setup lang="ts">
import type { SimulationPlanePreset } from '@/lib/simulation/simulationResultPlanesUtils'
import type { ScenarioSlug } from '@/lib/workspace/scenarios'
import type { VariableOption } from '@/lib/workspace/variables'
import VariablePlotGrid from '../VariablePlotGrid.vue'
import DifferenceMapPlot from './DifferenceMapPlot.vue'

defineProps<{
  scenario: ScenarioSlug
  reference: ScenarioSlug
  variables: VariableOption[]
  plane: SimulationPlanePreset
  time: string
}>()
</script>

<template>
  <VariablePlotGrid v-slot="{ variable }" :variables="variables">
    <DifferenceMapPlot
      :scenario="scenario"
      :reference="reference"
      :variable="variable"
      :plane="plane"
      :time="time"
    />
  </VariablePlotGrid>
</template>
