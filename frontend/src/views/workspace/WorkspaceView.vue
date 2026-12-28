<script setup lang="ts">
import PlanePicker from '@/components/workspace/PlanePicker.vue'
import PlotTypeSelect from '@/components/workspace/PlotTypeSelect.vue'
import ScenarioPicker from '@/components/workspace/ScenarioPicker.vue'
import TimePicker from '@/components/workspace/TimePicker.vue'
import TimeSeriesPointPicker from '@/components/workspace/TimeSeriesPointPicker.vue'
import VariablePicker from '@/components/workspace/VariablePicker.vue'
import WorkspaceHeader from '@/components/workspace/WorkspaceHeader.vue'
import WorkspacePlots from '@/components/workspace/WorkspacePlots.vue'
import { useWorkspace } from '@/composables/useWorkspace'
import { fromWorkspaceQuery, toWorkspaceQuery } from '@/lib/workspace/query'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDisplay } from 'vuetify'

const { width } = useDisplay()
const drawerWidth = computed(() => Math.min(370, Math.max(300, width.value / 4)))
const drawerOpen = ref(true)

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
    <WorkspaceHeader v-model:drawer-open="drawerOpen" />
    <v-layout>
      <v-navigation-drawer
        id="workspace-selectors"
        v-model="drawerOpen"
        tag="aside"
        aria-label="Plot selectors"
        class="pa-2"
        :width="drawerWidth"
        :mobile="false"
        :inert="drawerOpen ? undefined : true"
        touchless
      >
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

          <VariablePicker
            v-model="workspace.variables"
            :available="workspace.availableVariables"
            :error="workspace.variablesError"
            :state="workspace.canonicalState"
            @fix="workspace.importState"
          />
        </v-sheet>
      </v-navigation-drawer>

      <v-main tag="section" scrollable>
        <WorkspacePlots
          class="plots"
          :workspace="workspace"
          @update:map-scales="workspace.mapScales = $event"
          @update:depth-settings="workspace.depthSettings = $event"
        />
      </v-main>
    </v-layout>
  </div>
</template>

<style scoped>
.workspace {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  height: 100dvh;
}

/* Let the plot pane scroll instead of squeezing charts beside an open drawer. */
.plots {
  min-width: min(360px, 100vw);
}
</style>
