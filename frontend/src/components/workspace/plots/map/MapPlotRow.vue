<script setup lang="ts">
import type { SimulationPlanePreset } from '@/lib/simulation/simulationResultPlanesUtils'
import { Range } from '@/lib/workspace/Range'
import type { ScenarioSlug } from '@/lib/workspace/scenarios'
import type { VariableSlug } from '@/lib/workspace/variables'
import { useScenariosQuery } from '@/queries/workspace/useScenariosQuery'
import { computed, reactive } from 'vue'
import MapPlot from './MapPlot.vue'

defineProps<{
  scenarios: ScenarioSlug[]
  variable: VariableSlug
  plane: SimulationPlanePreset
  time: string
}>()

const scenariosQuery = useScenariosQuery()
const ranges = reactive(new Map<ScenarioSlug, Range>())
const sharedRange = computed(() => Range.merge(ranges.values()) ?? undefined)

function setRange(scenario: ScenarioSlug, range: Range | null) {
  if (range) {
    ranges.set(scenario, range)
  } else {
    ranges.delete(scenario)
  }
}

function scenarioLabel(slug: ScenarioSlug): string {
  const scenario = scenariosQuery.data.value?.find((s) => s.slug === slug)
  return scenario ? `${scenario.id} — ${scenario.name}` : slug
}
</script>

<template>
  <div class="maps">
    <div v-for="scenario in scenarios" :key="scenario">
      <h4 class="mb-2">{{ scenarioLabel(scenario) }}</h4>

      <MapPlot
        :scenario="scenario"
        :variable="variable"
        :plane="plane"
        :time="time"
        :custom-range="sharedRange"
        @data-range="setRange(scenario, $event)"
      />
    </div>
  </div>
</template>

<style scoped>
.maps {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr));
  gap: 24px;
}
</style>
