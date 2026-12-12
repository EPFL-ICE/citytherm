<script setup lang="ts">
import QueryState from '@/components/ui/QueryState.vue'
import PlotTypeSelect, { type PlotType } from '@/components/workspace/PlotTypeSelect.vue'
import ScenarioPicker from '@/components/workspace/ScenarioPicker.vue'
import {
  changeScenarioMode,
  scenarioModeByPlotType,
  type ScenarioSelection
} from '@/lib/workspace/scenarios'
import { useScenariosQuery } from '@/queries/workspace/useScenariosQuery'
import { computed, ref, watch } from 'vue'

const scenariosQuery = useScenariosQuery()

const plotType = ref<PlotType>('differenceMap')
const scenarioMode = computed(() => scenarioModeByPlotType[plotType.value])

const scenarioSelection = ref<ScenarioSelection>({
  mode: 'compareToReference',
  scenario: 'S3_3',
  reference: 'S0'
})

watch(scenarioMode, (mode) => {
  scenarioSelection.value = changeScenarioMode(scenarioSelection.value, mode)
})
</script>

<template>
  <div class="workspace">
    <v-sheet tag="aside" class="left-pane pa-2" elevation="12">
      <v-sheet border class="pa-2 mb-2">
        <h3 class="mb-2">1 &nbsp; Plot type</h3>

        <PlotTypeSelect v-model="plotType" />
      </v-sheet>

      <v-sheet border class="pa-2">
        <h3 class="mb-2">2 &nbsp; Scenario(s)</h3>

        <QueryState :query="scenariosQuery" error-message="Could not load scenarios.">
          <template #ok="{ data: scenarios }">
            <ScenarioPicker v-model="scenarioSelection" :scenarios="scenarios" />
          </template>
        </QueryState>
      </v-sheet>
    </v-sheet>

    <section class="main-area"></section>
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
