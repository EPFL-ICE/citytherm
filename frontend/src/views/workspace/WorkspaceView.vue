<script setup lang="ts">
import QueryState from '@/components/ui/QueryState.vue'
import PlanePicker from '@/components/workspace/PlanePicker.vue'
import PlotTypeSelect, { type PlotType } from '@/components/workspace/PlotTypeSelect.vue'
import ScenarioPicker from '@/components/workspace/ScenarioPicker.vue'
import TimePicker from '@/components/workspace/TimePicker.vue'
import TimeSeriesPointPicker from '@/components/workspace/TimeSeriesPointPicker.vue'
import VariablePicker from '@/components/workspace/VariablePicker.vue'
import type { SimulationPlanePreset } from '@/lib/simulation/simulationResultPlanesUtils'
import {
  locationModeByPlotType,
  type LocationSelection,
  type TimeSeriesPointSlug
} from '@/lib/workspace/locations'
import {
  changeScenarioMode,
  scenarioModeByPlotType,
  type ScenarioSelection
} from '@/lib/workspace/scenarios'
import type { VariableSlug } from '@/lib/workspace/variables'
import { useScenariosQuery } from '@/queries/workspace/useScenariosQuery'
import { computed, ref, watch } from 'vue'

// Plot type

const plotType = ref<PlotType>('differenceMap')

// Scenarios

const scenariosQuery = useScenariosQuery()

const scenarioMode = computed(() => scenarioModeByPlotType[plotType.value])

const scenarioSelection = ref<ScenarioSelection>({
  mode: 'compareToReference',
  scenario: 'S3_3',
  reference: 'S0'
})

watch(scenarioMode, (mode) => {
  scenarioSelection.value = changeScenarioMode(scenarioSelection.value, mode)
})

// Location

const locationMode = computed(() => locationModeByPlotType[plotType.value])

const selectedPlane = ref<SimulationPlanePreset | null>(null)
const selectedPoint = ref<TimeSeriesPointSlug | null>(null)

const locationSelection = computed<LocationSelection>(() => {
  const mode = locationMode.value

  if (mode === 'plane') {
    return { mode, plane: selectedPlane.value }
  }

  return { mode, point: selectedPoint.value }
})

// Time

const selectedTime = ref('time_12')

// Variables

const selectedVariables = ref<VariableSlug[]>(['T', 'PET'])
</script>

<template>
  <div class="workspace">
    <v-sheet tag="aside" class="left-pane pa-2" elevation="12">
      <v-sheet border class="pa-2 mb-2">
        <h3 class="mb-2">1 &nbsp; Plot type</h3>

        <PlotTypeSelect v-model="plotType" />
      </v-sheet>

      <v-sheet border class="pa-2 mb-2">
        <h3 class="mb-2">2 &nbsp; Scenario(s)</h3>

        <QueryState :query="scenariosQuery" error-message="Could not load scenarios.">
          <template #ok="{ data: scenarios }">
            <ScenarioPicker v-model="scenarioSelection" :scenarios="scenarios" />
          </template>
        </QueryState>
      </v-sheet>

      <v-sheet border class="pa-2 mb-2">
        <h3 class="mb-2">3 &nbsp; Location</h3>

        <PlanePicker
          v-if="locationMode === 'plane'"
          v-model="selectedPlane"
          :plot-type="plotType"
          :scenarios="scenarioSelection"
        />

        <TimeSeriesPointPicker
          v-else
          v-model="selectedPoint"
          :plot-type="plotType"
          :scenarios="scenarioSelection"
        />
      </v-sheet>

      <v-sheet v-if="locationMode === 'plane'" border class="pa-2 mb-2">
        <h3 class="mb-2">4 &nbsp; Time</h3>

        <TimePicker v-model="selectedTime" />
      </v-sheet>

      <v-sheet border class="pa-2">
        <h3>5 &nbsp; Variables</h3>

        <div class="text-body-2 text-medium-emphasis">
          Tick a group or open it to tick single variables
        </div>
      </v-sheet>

      <VariablePicker
        v-model="selectedVariables"
        :location="locationSelection"
        :scenarios="scenarioSelection"
      />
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
