<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import type { CanonicalWorkspaceState } from '@/composables/useWorkspace'
import { toWorkspaceQuery } from '@/lib/workspace/query'

const props = defineProps<{
  title: string
  subtitle: string
  state?: Partial<CanonicalWorkspaceState>
  openScenarioPicker?: boolean
}>()

const to = computed(() => {
  if (!props.state) return

  const query = toWorkspaceQuery(props.state)
  if (props.openScenarioPicker) query.pickScenarios = '1'
  return { name: 'workspace', query }
})
</script>

<template>
  <component
    :is="to ? RouterLink : 'button'"
    :to="to"
    :type="to ? undefined : 'button'"
    class="home-action"
  >
    <strong>{{ title }}</strong>
    <span>{{ subtitle }}</span>
  </component>
</template>

<style scoped>
.home-action {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  position: relative;
  width: 100%;
  min-height: 72px;
  padding: 12px calc(var(--card-padding) + 13px) 12px var(--card-padding);
  border-top: 1px solid var(--rule);
  color: var(--blue);
  text-align: left;
  text-decoration: none;
}

strong {
  font-weight: 600;
  font-size: clamp(14px, 1.55vw, 16px);
  line-height: 1.35;
}

span {
  margin-top: 3px;
  font-size: clamp(12px, 1.31vw, 14px);
  line-height: 1.4;
  color: var(--muted);
}

.home-action::after {
  content: '';
  position: absolute;
  right: var(--card-padding);
  width: 7px;
  height: 7px;
  border: solid currentColor;
  border-width: 1.6px 1.6px 0 0;
  transform: rotate(45deg);
  transition: transform 0.15s;
}

.home-action:hover {
  background: var(--tint);
}

.home-action:hover::after {
  transform: translateX(3px) rotate(45deg);
}

.home-action:focus-visible {
  outline: 2px solid var(--blue);
  outline-offset: -3px;
}
</style>
