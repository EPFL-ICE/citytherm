<script setup lang="ts">
import type { VariableSlug } from '@/lib/workspace/variables'
import { useVariablesQuery } from '@/queries/workspace/useVariablesQuery'

defineProps<{ variables: VariableSlug[] }>()
defineSlots<{ default(props: { variable: VariableSlug }): unknown }>()

const { data: catalog } = useVariablesQuery()
</script>

<template>
  <div class="plots">
    <section v-for="variable in variables" :key="variable">
      <h3 class="mb-3">{{ catalog?.getLabel(variable) ?? variable }}</h3>
      <slot :variable="variable" />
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
