<script setup lang="ts">
import {
  defaultDepthSettings,
  type DepthSettings,
  type DepthSettingsByVariable
} from '@/lib/workspace/depthProfile'
import type { TimeSeriesPointSlug } from '@/lib/workspace/locations'
import type { ScenarioSlug } from '@/lib/workspace/scenarios'
import type { VariableOption, VariableSlug } from '@/lib/workspace/variables'
import VariablePlotGrid from '../VariablePlotGrid.vue'
import DepthProfilePlot from './DepthProfilePlot.vue'

defineProps<{
  scenario: ScenarioSlug
  variables: VariableOption[]
  point: TimeSeriesPointSlug
}>()

const settings = defineModel<DepthSettingsByVariable>('settings', { required: true })

function updateSettings(slug: VariableSlug, next: DepthSettings) {
  settings.value = { ...settings.value, [slug]: next }
}
</script>

<template>
  <VariablePlotGrid v-slot="{ variable, label }" :variables="variables">
    <DepthProfilePlot
      :scenario="scenario"
      :variable="variable"
      :label="label"
      :point="point"
      :settings="settings[variable] ?? defaultDepthSettings"
      @update:settings="updateSettings(variable, $event)"
    />
  </VariablePlotGrid>
</template>
