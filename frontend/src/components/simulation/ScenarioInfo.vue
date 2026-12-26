<script setup lang="ts">
import InfoTooltip from '@/components/InfoTooltip.vue'
import { formatScenario, type Scenario } from '@/lib/workspace/scenarios'

defineProps<{ scenario: Scenario }>()
</script>

<template>
  <InfoTooltip
    v-if="scenario.description || scenario.primaryAnalysisFocus"
    :label="`About ${formatScenario(scenario)}`"
  >
    <p v-if="scenario.description">{{ scenario.description }}</p>
    <div v-if="scenario.primaryAnalysisFocus" class="mt-2">
      <strong>Primary analysis focus</strong>
      <p>{{ scenario.primaryAnalysisFocus }}</p>
    </div>
  </InfoTooltip>
</template>
