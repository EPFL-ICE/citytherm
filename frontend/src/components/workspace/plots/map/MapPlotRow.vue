<script setup lang="ts">
import type { ExpectedValueRange } from '@/lib/simulation/graphAxis'
import type { SimulationPlanePreset } from '@/lib/simulation/simulationResultPlanesUtils'
import type { MapColorScale } from '@/lib/workspace/mapScales'
import { Range } from '@/lib/workspace/Range'
import type { ScenarioSlug } from '@/lib/workspace/scenarios'
import type { VariableSlug } from '@/lib/workspace/variables'
import { useScenariosQuery } from '@/queries/workspace/useScenariosQuery'
import { useVariablesQuery } from '@/queries/workspace/useVariablesQuery'
import { computed, reactive } from 'vue'
import MapColorScalePicker from './MapColorScalePicker.vue'
import MapPlot from './MapPlot.vue'

const props = defineProps<{
  scenarios: ScenarioSlug[]
  variable: VariableSlug
  plane: SimulationPlanePreset
  time: string
}>()

const scale = defineModel<MapColorScale>('scale', { required: true })
const { data: scenarioCatalog } = useScenariosQuery()
const { data: variableCatalog } = useVariablesQuery()
const ranges = reactive(new Map<ScenarioSlug, Range>())
const sharedRange = computed(() => Range.merge(ranges.values())?.padIfConstant())
const defaultRange = computed(
  () =>
    variableCatalog.value?.getCustomRange(props.variable) ?? sharedRange.value ?? new Range(0, 1)
)

const customRange = computed<ExpectedValueRange | undefined>(() => {
  const current = scale.value
  if (current.mode === 'independent') return undefined
  if (current.mode === 'custom') return { min: current.min, max: current.max }
  return sharedRange.value
})

function setRange(scenario: ScenarioSlug, range: Range | null) {
  if (range) {
    ranges.set(scenario, range)
  } else {
    ranges.delete(scenario)
  }
}
</script>

<template>
  <MapColorScalePicker v-model="scale" :default-range="defaultRange" class="mb-4" />

  <div class="maps">
    <div v-for="scenario in scenarios" :key="scenario">
      <h4 class="mb-2">{{ scenarioCatalog?.getLabel(scenario) ?? scenario }}</h4>

      <MapPlot
        :scenario="scenario"
        :variable="variable"
        :plane="plane"
        :time="time"
        :custom-range="customRange"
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
