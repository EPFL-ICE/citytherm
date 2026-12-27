<script setup lang="ts">
import { mdiChevronLeft, mdiMenu } from '@mdi/js'
import { RouterLink } from 'vue-router'

// Home omits the model. A closed drawer still needs its toggle and Home link.
const drawerOpen = defineModel<boolean | null>('drawerOpen', { default: null })
</script>

<template>
  <header>
    <v-btn
      v-if="drawerOpen !== null"
      :icon="mdiMenu"
      variant="text"
      density="comfortable"
      aria-label="Toggle plot selectors"
      aria-controls="workspace-selectors"
      :aria-expanded="drawerOpen"
      @click="drawerOpen = !drawerOpen"
    />
    <img src="/favicon-48.png" width="35" height="35" alt="" />
    <h1>CityTherm</h1>
    <RouterLink v-if="drawerOpen !== null" :to="{ name: 'workspace-home' }">
      <v-icon :icon="mdiChevronLeft" size="20" />
      Home
    </RouterLink>
  </header>
</template>

<style scoped>
header {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 60px;
  padding-inline: clamp(12px, 2.7vw, 32px);
  background: white;
  color: #192637;
  border-bottom: 1px solid #dce2eb;
}

h1 {
  font-size: 21px;
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: -0.65px;
}

a {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  margin-inline-start: 6px;
  color: #155bb1;
  text-decoration: none;
}

a:hover {
  text-decoration: underline;
}
</style>
