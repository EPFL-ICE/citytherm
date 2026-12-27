<script setup lang="ts">
import type { Workspace } from '@/composables/useWorkspace'
import type { DepthSettingsByVariable } from '@/lib/workspace/depthProfile'
import type { MapScales } from '@/lib/workspace/mapScales'
import { getPlotSummary, plotTypes } from '@/lib/workspace/plots'
import { useScenariosQuery } from '@/queries/workspace/useScenariosQuery'
import { computed } from 'vue'
import DepthProfilePlotCollection from './plots/depthProfile/DepthProfilePlotCollection.vue'
import DifferenceMapPlotCollection from './plots/differenceMap/DifferenceMapPlotCollection.vue'
import MapPlotCollection from './plots/map/MapPlotCollection.vue'
import TimeSeriesPlotCollection from './plots/timeSeries/TimeSeriesPlotCollection.vue'

const { workspace } = defineProps<{ workspace: Workspace }>()
const emit = defineEmits<{
  'update:mapScales': [scales: MapScales]
  'update:depthSettings': [settings: DepthSettingsByVariable]
}>()

const { data: scenarioCatalog } = useScenariosQuery()

const selection = computed(() => workspace.scenarios)
const summary = computed(() =>
  scenarioCatalog.value
    ? getPlotSummary(workspace, scenarioCatalog.value)
    : plotTypes[workspace.plotType]
)
const plotVariables = computed(() =>
  workspace.variables.map((slug) => ({
    slug,
    label: workspace.variableCatalog?.getLabel(slug) ?? slug
  }))
)
</script>

<template>
  <div class="workspace-plots">
    <h2 class="mb-6">{{ summary }}</h2>

    <v-empty-state v-if="!workspace.mainScenario" title="Select at least one scenario" />
    <v-empty-state v-else-if="workspace.variablesError" title="Could not load variables." />
    <v-progress-linear v-else-if="workspace.availableVariables === null" indeterminate />
    <v-empty-state
      v-else-if="workspace.locationMode !== 'plane' && !workspace.point"
      title="No point selected"
    />
    <v-empty-state v-else-if="!workspace.variables.length" title="Select at least one variable" />

    <MapPlotCollection
      v-else-if="workspace.plotType === 'map' && selection.mode === 'multiple'"
      :scales="workspace.mapScales"
      :scenarios="selection.scenarios"
      :variables="plotVariables"
      :plane="workspace.plane"
      :time="workspace.time"
      @update:scales="emit('update:mapScales', $event)"
    />

    <DifferenceMapPlotCollection
      v-else-if="workspace.plotType === 'differenceMap' && selection.mode === 'compareToReference'"
      :scenario="selection.scenario"
      :reference="selection.reference"
      :variables="plotVariables"
      :plane="workspace.plane"
      :time="workspace.time"
    />

    <TimeSeriesPlotCollection
      v-else-if="
        workspace.plotType === 'timeSeries' && selection.mode === 'multiple' && workspace.point
      "
      :scenarios="selection.scenarios"
      :variables="plotVariables"
      :point="workspace.point"
    />

    <DepthProfilePlotCollection
      v-else-if="
        workspace.plotType === 'depthProfile' && selection.mode === 'single' && workspace.point
      "
      :scenario="selection.scenario"
      :variables="plotVariables"
      :point="workspace.point"
      :settings="workspace.depthSettings"
      @update:settings="emit('update:depthSettings', $event)"
    />
  </div>
</template>

<style scoped>
.workspace-plots {
  padding: 24px;
}
</style>
