<script setup lang="ts">
import type { ExpectedValueRange } from '@/lib/simulation/graphAxis'
import { parseCustomScale, type MapColorScale } from '@/lib/workspace/mapScales'
import { ref, watch } from 'vue'

const props = defineProps<{ defaultRange: ExpectedValueRange }>()
const scale = defineModel<MapColorScale>({ required: true })

const choices = [
  { title: 'Common to all maps', value: 'common' },
  { title: 'Separate for each map', value: 'independent' },
  { title: 'Custom range', value: 'custom' }
] as const

const min = ref('')
const max = ref('')
const error = ref('')

function resetDraft() {
  const current = scale.value
  error.value = ''
  min.value = current.mode === 'custom' ? String(current.min) : ''
  max.value = current.mode === 'custom' ? String(current.max) : ''
}

// An edit in another row can replace the model object without changing this scale.
watch(
  [
    () => scale.value.mode,
    () => (scale.value.mode === 'custom' ? scale.value.min : null),
    () => (scale.value.mode === 'custom' ? scale.value.max : null)
  ],
  resetDraft,
  { immediate: true }
)

function selectMode(next: MapColorScale['mode']) {
  if (next === scale.value.mode) return
  scale.value = next === 'custom' ? { mode: next, ...props.defaultRange } : { mode: next }
}

function commitBounds() {
  const current = scale.value
  if (current.mode !== 'custom') return

  const next = parseCustomScale(min.value, max.value)
  if (!next) {
    error.value = 'Enter two numbers with the minimum below the maximum.'
    return
  }

  error.value = ''
  if (next.min !== current.min || next.max !== current.max) scale.value = next
}

function blurField(event: KeyboardEvent) {
  if (event.target instanceof HTMLInputElement) event.target.blur()
}
</script>

<template>
  <div class="scale-picker">
    <span class="text-body-2">Colour scale</span>
    <v-btn-toggle
      class="mode"
      role="group"
      aria-label="Colour scale"
      mandatory
      divided
      border
      color="primary"
      density="comfortable"
      :model-value="scale.mode"
      @update:model-value="selectMode"
    >
      <v-btn
        v-for="choice in choices"
        :key="choice.value"
        :value="choice.value"
        :aria-pressed="scale.mode === choice.value"
        size="small"
      >
        <span class="text-wrap">{{ choice.title }}</span>
      </v-btn>
    </v-btn-toggle>
    <div v-if="scale.mode === 'custom'" class="bounds">
      <v-text-field
        v-model="min"
        label="Min"
        type="number"
        step="any"
        density="compact"
        hide-details
        @blur="commitBounds"
        @keydown.enter.prevent="blurField"
      />
      <v-text-field
        v-model="max"
        label="Max"
        type="number"
        step="any"
        density="compact"
        hide-details
        @blur="commitBounds"
        @keydown.enter.prevent="blurField"
      />
    </div>
    <div v-if="error" role="alert" class="w-100 text-error text-caption">{{ error }}</div>
  </div>
</template>

<style scoped>
.scale-picker {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.mode {
  max-width: 100%;
}

.mode .v-btn {
  min-width: 0;
  flex-shrink: 1;
  text-transform: none;
  letter-spacing: normal;
}

.bounds {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 120px));
  gap: 8px;
}
</style>
