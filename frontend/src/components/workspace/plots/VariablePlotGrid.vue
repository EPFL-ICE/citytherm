<script setup lang="ts">
import type { VariableOption, VariableSlug } from '@/lib/workspace/variables'

defineProps<{ variables: VariableOption[] }>()
defineSlots<{ default(props: { variable: VariableSlug; label: string }): unknown }>()
</script>

<template>
  <div class="plots">
    <section v-for="{ slug, label } in variables" :key="slug">
      <h3 class="mb-3">{{ label }}</h3>
      <slot :variable="slug" :label="label" />
    </section>
  </div>
</template>

<style scoped>
.plots {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 500px), 1fr));
  gap: 24px;
}

section {
  min-width: 0;
}
</style>
