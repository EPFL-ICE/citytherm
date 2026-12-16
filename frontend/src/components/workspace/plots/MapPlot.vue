<script setup lang="ts">
import QueryState from '@/components/ui/QueryState.vue'
import type { SimulationPlanePreset } from '@/lib/simulation/simulationResultPlanesUtils'
import { getSharedRange } from '@/lib/workspace/heatmap'
import type { ScenarioSlug } from '@/lib/workspace/scenarios'
import type { VariableSlug } from '@/lib/workspace/variables'
import { usePlaneQuery } from '@/queries/workspace/usePlaneQuery'
import { computed } from 'vue'
import WorkspaceHeatmap from './WorkspaceHeatmap.vue'

const props = defineProps<{
  scenarios: ScenarioSlug[]
  plane: SimulationPlanePreset
  time: string
  variable: VariableSlug
}>()

const maps = props.scenarios.map((scenario) => ({
  scenario,
  query: usePlaneQuery(() => ({
    scenario,
    plane: props.plane,
    time: props.time,
    variable: props.variable
  }))
}))

const range = computed(() => {
  const matrices = maps.flatMap(({ query }) => (query.data.value ? [query.data.value.data] : []))
  return getSharedRange(matrices)
})
</script>

<template>
  <div class="maps">
    <div v-for="{ scenario, query } in maps" :key="scenario">
      <h4>{{ scenario }}</h4>
      <QueryState :query="query" error-message="Could not load map.">
        <template #ok="{ data }">
          <WorkspaceHeatmap
            :matrix="data.data"
            :plane="plane"
            :variable="variable"
            :range="range"
          />
        </template>
      </QueryState>
    </div>
  </div>
</template>

<style scoped>
.maps {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 450px), 1fr));
  gap: 16px;
}
</style>
