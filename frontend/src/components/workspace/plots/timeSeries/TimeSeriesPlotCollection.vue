<script setup lang="ts">
import type { TimeSeriesPointSlug } from '@/lib/workspace/locations'
import type { ScenarioSlug } from '@/lib/workspace/scenarios'
import type { VariableOption } from '@/lib/workspace/variables'
import VariablePlotGrid from '../VariablePlotGrid.vue'
import TimeSeriesPlot from './TimeSeriesPlot.vue'

defineProps<{
  scenarios: ScenarioSlug[]
  variables: VariableOption[]
  point: TimeSeriesPointSlug
}>()
</script>

<template>
  <VariablePlotGrid v-slot="{ variable }" :variables="variables">
    <TimeSeriesPlot :scenarios="scenarios" :variable="variable" :point="point" />
  </VariablePlotGrid>
</template>
