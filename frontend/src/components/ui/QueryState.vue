<script setup lang="ts" generic="TData, TError">
import type { UseQueryReturn } from '@pinia/colada'
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    query: UseQueryReturn<TData, TError>
    errorMessage?: string
  }>(),
  {
    errorMessage: 'Could not load data.'
  }
)

defineSlots<{
  loading?(): unknown
  error?(props: { error: TError }): unknown
  ok(props: { data: TData }): unknown
}>()

const state = computed(() => props.query.state.value)
</script>

<template>
  <slot v-if="state.status === 'pending'" name="loading">
    <v-progress-linear indeterminate />
  </slot>

  <slot v-else-if="state.status === 'error'" name="error" :error="state.error">
    <v-alert type="error" density="compact">
      {{ props.errorMessage }}
    </v-alert>
  </slot>

  <slot v-else name="ok" :data="state.data" />
</template>
