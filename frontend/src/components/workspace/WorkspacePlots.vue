<script setup lang="ts">
import type { Workspace } from '@/composables/useWorkspace'
import { useVariablesQuery } from '@/queries/workspace/useVariablesQuery'
import { computed } from 'vue'
import DepthProfilePlot from './plots/DepthProfilePlot.vue'
import DifferenceMapPlot from './plots/DifferenceMapPlot.vue'
import MapPlot from './plots/MapPlot.vue'
import TimeSeriesPlot from './plots/TimeSeriesPlot.vue'

const { workspace } = defineProps<{ workspace: Workspace }>()
const { data: catalog, isLoading } = useVariablesQuery()
const selection = computed(() => workspace.scenarios)

// Multi-scenario plots create one query per scenario in setup. Rebuild that
// list when membership or display order changes, keeping Colada's file cache.
const scenarioKey = computed(() =>
  selection.value.mode === 'multiple' ? JSON.stringify(selection.value.scenarios) : ''
)
</script>

<template>
  <v-empty-state v-if="!workspace.mainScenario" title="Select at least one scenario" />
  <v-progress-linear v-else-if="isLoading" indeterminate />
  <v-empty-state
    v-else-if="workspace.locationMode !== 'plane' && !workspace.point"
    title="No point selected"
  />
  <v-empty-state v-else-if="!workspace.variables.length" title="Select at least one variable" />

  <div v-else class="plots" :class="{ 'map-rows': workspace.plotType === 'map' }">
    <section v-for="variable in workspace.variables" :key="variable + scenarioKey" class="plot">
      <h3>{{ catalog?.getLabel(variable) ?? variable }}</h3>

      <MapPlot
        v-if="workspace.plotType === 'map' && selection.mode === 'multiple'"
        :scenarios="selection.scenarios"
        :plane="workspace.plane"
        :time="workspace.time"
        :variable="variable"
      />

      <DifferenceMapPlot
        v-else-if="
          workspace.plotType === 'differenceMap' && selection.mode === 'compareToReference'
        "
        :scenario="selection.scenario"
        :reference="selection.reference"
        :plane="workspace.plane"
        :time="workspace.time"
        :variable="variable"
      />

      <TimeSeriesPlot
        v-else-if="
          workspace.plotType === 'timeSeries' && selection.mode === 'multiple' && workspace.point
        "
        :scenarios="selection.scenarios"
        :point="workspace.point"
        :variable="variable"
      />

      <DepthProfilePlot
        v-else-if="
          workspace.plotType === 'depthProfile' && selection.mode === 'single' && workspace.point
        "
        :scenario="selection.scenario"
        :point="workspace.point"
        :variable="variable"
      />
    </section>
  </div>
</template>

<style scoped>
.plots {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 500px), 1fr));
  gap: 24px;
  padding: 16px;
}

.map-rows {
  grid-template-columns: minmax(0, 1fr);
}

.plot {
  min-width: 0;
}

h3 {
  margin-bottom: 8px;
}
</style>
