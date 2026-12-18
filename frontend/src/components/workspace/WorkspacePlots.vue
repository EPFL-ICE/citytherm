<script setup lang="ts">
import type { Workspace } from '@/composables/useWorkspace'
import { getPlotSummary, plotTypes } from '@/lib/workspace/plots'
import { useScenariosQuery } from '@/queries/workspace/useScenariosQuery'
import { useVariablesQuery } from '@/queries/workspace/useVariablesQuery'
import { computed } from 'vue'
import DepthProfilePlotCollection from './plots/depthProfile/DepthProfilePlotCollection.vue'
import DifferenceMapPlotCollection from './plots/differenceMap/DifferenceMapPlotCollection.vue'
import MapPlotCollection from './plots/map/MapPlotCollection.vue'
import TimeSeriesPlotCollection from './plots/timeSeries/TimeSeriesPlotCollection.vue'

const { workspace } = defineProps<{ workspace: Workspace }>()

const { data: scenarioCatalog } = useScenariosQuery()
const variablesQuery = useVariablesQuery()

const selection = computed(() => workspace.scenarios)
const summary = computed(() => {
  const scenarios = scenarioCatalog.value
  const variables = variablesQuery.data.value
  if (!scenarios || !variables) return plotTypes[workspace.plotType]

  return getPlotSummary(workspace, scenarios, variables)
})
</script>

<template>
  <div class="workspace-plots">
    <h2 class="mb-6">{{ summary }}</h2>

    <v-empty-state v-if="!workspace.mainScenario" title="Select at least one scenario" />
    <v-progress-linear v-else-if="variablesQuery.isLoading.value" indeterminate />
    <v-empty-state
      v-else-if="workspace.locationMode !== 'plane' && !workspace.point"
      title="No point selected"
    />
    <v-empty-state v-else-if="!workspace.variables.length" title="Select at least one variable" />

    <MapPlotCollection
      v-else-if="workspace.plotType === 'map' && selection.mode === 'multiple'"
      :scenarios="selection.scenarios"
      :variables="workspace.variables"
      :plane="workspace.plane"
      :time="workspace.time"
    />

    <DifferenceMapPlotCollection
      v-else-if="workspace.plotType === 'differenceMap' && selection.mode === 'compareToReference'"
      :scenario="selection.scenario"
      :reference="selection.reference"
      :variables="workspace.variables"
      :plane="workspace.plane"
      :time="workspace.time"
    />

    <TimeSeriesPlotCollection
      v-else-if="
        workspace.plotType === 'timeSeries' && selection.mode === 'multiple' && workspace.point
      "
      :scenarios="selection.scenarios"
      :variables="workspace.variables"
      :point="workspace.point"
    />

    <DepthProfilePlotCollection
      v-else-if="
        workspace.plotType === 'depthProfile' && selection.mode === 'single' && workspace.point
      "
      :scenario="selection.scenario"
      :variables="workspace.variables"
      :point="workspace.point"
    />
  </div>
</template>

<style scoped>
.workspace-plots {
  padding: 24px;
}
</style>
