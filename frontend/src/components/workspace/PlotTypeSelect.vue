<script setup lang="ts">
const plotTypes = {
  map: 'Map',
  differenceMap: 'Difference map',
  timeSeries: 'Time series',
  depthProfile: 'Depth profile'
} as const

export type PlotType = keyof typeof plotTypes

const plotType = defineModel<PlotType>({ required: true })
</script>

<template>
  <v-btn-toggle
    v-model="plotType"
    mandatory
    divided
    border
    color="primary"
    density="comfortable"
    class="w-100"
    aria-label="Plot type"
  >
    <v-btn
      v-for="(label, value) in plotTypes"
      :key="value"
      :value="value"
      :aria-pressed="plotType === value"
      class="plot-type-button"
      size="small"
    >
      <span class="text-wrap">{{ label }}</span>
    </v-btn>
  </v-btn-toggle>
</template>

<style scoped>
.plot-type-button {
  flex: 1 1 auto;
  min-width: 0;
  padding-inline: 4px;
  text-transform: none;
  letter-spacing: normal;
}
</style>
