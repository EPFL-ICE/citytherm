<script setup lang="ts">
import type { TimeSeriesPointSlug } from '@/lib/workspace/locations'
import type { ScenarioSlug } from '@/lib/workspace/scenarios'
import type { VariableSlug } from '@/lib/workspace/variables'
import VariablePlotGrid from '../VariablePlotGrid.vue'
import DepthProfilePlot from './DepthProfilePlot.vue'

defineProps<{
  scenario: ScenarioSlug
  variables: VariableSlug[]
  point: TimeSeriesPointSlug
}>()
</script>

<template>
  <VariablePlotGrid v-slot="{ variable }" :variables="variables">
    <DepthProfilePlot :scenario="scenario" :variable="variable" :point="point" />
  </VariablePlotGrid>
</template>
