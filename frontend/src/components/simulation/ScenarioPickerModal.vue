<script setup lang="ts">
import CheckboxTree, { type CheckboxTreeItem } from '@/components/ui/CheckboxTree.vue'
import { SharedOrbitControls } from '@/lib/3d/sharedOrbitControls'
import { formatScenario, getScenario, type ScenarioSlug } from '@/lib/workspace/scenarios'
import {
  type ScenarioCollection,
  ScenarioCollectionLoader,
  useScenariosStore
} from '@/stores/simulation/scenarios'
import { mdiClose, mdiRestore } from '@mdi/js'
import { computed } from 'vue'
import ScenarioInfo from './ScenarioInfo.vue'
import ScenarioPreviewTile from './ScenarioPreviewTile.vue'

const selected = defineModel<ScenarioSlug[]>({ required: true })
const open = defineModel<boolean>('open', { default: false })
const store = useScenariosStore()
const orbitControls = new SharedOrbitControls()
const slugs = computed(() => [...new Set(selected.value)])

function toTreeItems({ groups, scenarios }: ScenarioCollection): CheckboxTreeItem[] {
  return Object.entries(groups).map(([groupSlug, group]) => ({
    slug: groupSlug,
    name: group.groupName,
    children: group.scenarios.map((slug) => ({
      slug,
      name: formatScenario(scenarios[slug]),
      enabled: true
    }))
  }))
}
</script>

<template>
  <v-dialog v-model="open" fullscreen aria-label="Select scenarios">
    <v-card class="overflow-hidden">
      <v-toolbar color="surface" class="border-b flex-grow-0">
        <v-toolbar-title>Select scenarios</v-toolbar-title>
        <span v-if="slugs.length" class="d-none d-md-inline text-body-2 text-medium-emphasis mr-6">
          Scroll to browse · Alt + scroll to zoom
        </span>
        <v-btn v-if="slugs.length" :prepend-icon="mdiRestore" @click="orbitControls.reset()">
          Reset view
        </v-btn>
        <v-btn :icon="mdiClose" aria-label="Close" @click="open = false" />
      </v-toolbar>
      <ScenarioCollectionLoader v-if="open" :result="store.scenarios">
        <template #loading>
          <p class="pa-4" role="status">Loading scenarios…</p>
        </template>
        <template #error>
          <v-alert type="error" class="ma-4 flex-grow-0">Could not load scenarios.</v-alert>
        </template>
        <template #default="{ value: data }">
          <div class="panes">
            <aside aria-label="Scenarios" class="pa-3">
              <CheckboxTree v-model="selected" :items="toTreeItems(data)">
                <template #child-append="{ child }">
                  <ScenarioInfo :scenario="data.scenarios[child.slug]" />
                </template>
              </CheckboxTree>
            </aside>
            <section aria-label="3D previews" tabindex="0" class="bg-surface-light pa-4">
              <div v-if="slugs.length" class="tiles">
                <ScenarioPreviewTile
                  v-for="slug in slugs"
                  :key="slug"
                  :slug="slug"
                  :orbit-controls="orbitControls"
                  :scenario="getScenario(data.scenarios, slug)"
                />
              </div>
              <p v-else role="status" class="d-flex align-center justify-center h-100">
                Select a scenario to preview it.
              </p>
            </section>
          </div>
        </template>
      </ScenarioCollectionLoader>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.panes {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: clamp(18rem, 25vw, 23rem) minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
}

.panes > * {
  overflow: auto;
}

.tiles {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-auto-rows: minmax(20rem, 1fr);
  min-height: 100%;
  gap: 1rem;
}

.tiles > :only-child {
  grid-column: 1 / -1;
}

@media (max-width: 700px) {
  .panes {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: 35% minmax(0, 1fr);
  }
}
</style>
