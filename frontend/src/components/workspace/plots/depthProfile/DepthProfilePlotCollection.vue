<script setup lang="ts">
import type { TimeSeriesPointSlug } from '@/lib/workspace/locations'
import type { ScenarioSlug } from '@/lib/workspace/scenarios'
import type { VariableOption } from '@/lib/workspace/variables'
import VariablePlotGrid from '../VariablePlotGrid.vue'
import DepthProfilePlot from './DepthProfilePlot.vue'

defineProps<{
  scenario: ScenarioSlug
  variables: VariableOption[]
  point: TimeSeriesPointSlug
}>()
</script>

<template>
  <VariablePlotGrid v-slot="{ variable, label }" :variables="variables">
    <DepthProfilePlot :scenario="scenario" :variable="variable" :label="label" :point="point" />
  </VariablePlotGrid>
</template>
