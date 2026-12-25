<script setup lang="ts">
import PlanePicker from '@/components/workspace/PlanePicker.vue'
import PlotTypeSelect from '@/components/workspace/PlotTypeSelect.vue'
import ScenarioPicker from '@/components/workspace/ScenarioPicker.vue'
import TimePicker from '@/components/workspace/TimePicker.vue'
import TimeSeriesPointPicker from '@/components/workspace/TimeSeriesPointPicker.vue'
import VariablePicker from '@/components/workspace/VariablePicker.vue'
import WorkspacePlots from '@/components/workspace/WorkspacePlots.vue'
import { useWorkspace } from '@/composables/useWorkspace'
import { fromWorkspaceQuery, toWorkspaceQuery } from '@/lib/workspace/query'
import { watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()
const workspace = useWorkspace()
// Capture the one-time request before the watcher writes the shareable plot URL.
const openScenarioPicker = route.query.plotType === 'map' && route.query.pickScenarios === '1'

workspace.importState(fromWorkspaceQuery(route.query))

watch(
  () => workspace.canonicalState,
  (state) => router.replace({ query: toWorkspaceQuery(state) }),
  { immediate: true }
)
</script>

<template>
  <div class="workspace">
    <v-sheet tag="aside" class="left-pane pa-2" elevation="12">
      <RouterLink class="d-inline-block pa-2 mb-2 text-primary" :to="{ name: 'workspace-home' }">
        Home
      </RouterLink>

      <v-sheet border class="pa-2 mb-2">
        <h3 class="mb-2">1 &nbsp; Plot type</h3>

        <PlotTypeSelect v-model="workspace.plotType" />
      </v-sheet>

      <v-sheet border class="pa-2 mb-2">
        <h3 class="mb-2">2 &nbsp; Scenario(s)</h3>

        <ScenarioPicker v-model="workspace.scenarios" :open-on-mount="openScenarioPicker" />
      </v-sheet>

      <v-sheet border class="pa-2 mb-2">
        <h3 class="mb-2">3 &nbsp; Location</h3>

        <PlanePicker
          v-if="workspace.locationMode === 'plane'"
          v-model="workspace.plane"
          :planes="workspace.availablePlanes"
        />

        <TimeSeriesPointPicker
          v-else
          v-model="workspace.point"
          :scenario="workspace.mainScenario"
          :points="workspace.availablePoints"
          :depth-profile="workspace.locationMode === 'depthPoint'"
        />
      </v-sheet>

      <v-sheet border class="pa-2 mb-2">
        <h3 class="mb-2">4 &nbsp; Time</h3>

        <TimePicker
          v-model="workspace.time"
          :disabled="workspace.locationMode !== 'plane' || !workspace.mainScenario"
        />
      </v-sheet>

      <v-sheet border class="pa-2">
        <h3>5 &nbsp; Variables</h3>

        <div class="text-body-2 text-medium-emphasis">
          Tick a group or open it to tick single variables
        </div>

        <VariablePicker v-model="workspace.variables" :available="workspace.availableVariables" />
      </v-sheet>
    </v-sheet>

    <section class="main-area">
      <WorkspacePlots :workspace="workspace" />
    </section>
  </div>
</template>

<style scoped>
.workspace {
  display: grid;
  grid-template-columns: clamp(300px, 25vw, 370px) minmax(0, 1fr);
  grid-template-rows: 1fr;
  height: 100dvh;
}

.left-pane {
  position: relative;
  z-index: 1;
  overflow: auto;
}

.main-area {
  position: relative;
  overflow: auto;
}
</style>
