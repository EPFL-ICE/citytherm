<script setup lang="ts">
import { getSimulationPlaneAvailableTimeSlots } from '@/lib/simulation/simulationResultPlanesUtils'

const selectedTime = defineModel<string>({ required: true })

const availableTimes = getSimulationPlaneAvailableTimeSlots()
</script>

<template>
  <v-select
    v-model="selectedTime"
    :items="availableTimes"
    item-title="label"
    item-value="timeSlug"
    label="Time"
    density="compact"
    hide-details
  />
</template>
