<script setup lang="ts">
import { mdiChevronDown, mdiChevronRight } from '@mdi/js'
import { reactive } from 'vue'

export interface CheckboxTreeChild {
  name: string
  slug: string
  enabled: boolean
}

export interface CheckboxTreeItem {
  name: string
  slug: string
  children: CheckboxTreeChild[]
}

const props = defineProps<{
  items: CheckboxTreeItem[]
  initiallyOpen?: Record<string, boolean>
}>()

const selected = defineModel<string[]>({ required: true })

const opened = reactive<Record<string, boolean>>({
  ...props.initiallyOpen
})

function enabledChildrenSlugs(item: CheckboxTreeItem): string[] {
  return item.children.filter((child) => child.enabled).map((child) => child.slug)
}

function parentCheckboxState(item: CheckboxTreeItem) {
  const enabled = enabledChildrenSlugs(item)
  const checked = enabled.filter((slug) => selected.value.includes(slug))

  return {
    disabled: enabled.length === 0,
    modelValue: enabled.length > 0 && checked.length === enabled.length,
    indeterminate: checked.length > 0 && checked.length < enabled.length
  }
}

function toggleGroup(item: CheckboxTreeItem, checked: boolean) {
  const slugs = enabledChildrenSlugs(item)

  if (checked) {
    selected.value = [...new Set([...selected.value, ...slugs])]
  } else {
    selected.value = selected.value.filter((slug) => !slugs.includes(slug))
  }
}
</script>

<template>
  <div v-for="item in props.items" :key="item.slug" class="checkbox-tree-item">
    <div class="d-flex align-center">
      <v-btn
        :icon="opened[item.slug] ? mdiChevronDown : mdiChevronRight"
        :aria-label="`Toggle ${item.name}`"
        :aria-expanded="opened[item.slug] ?? false"
        variant="text"
        density="compact"
        size="small"
        @click="opened[item.slug] = !opened[item.slug]"
      />

      <v-checkbox
        v-bind="parentCheckboxState(item)"
        density="compact"
        color="primary"
        hide-details
        @update:model-value="toggleGroup(item, !!$event)"
      >
        <template #label>
          <span class="font-weight-bold">{{ item.name }}</span>
        </template>
      </v-checkbox>
    </div>

    <div v-if="opened[item.slug]" class="ml-8">
      <v-checkbox
        v-for="child in item.children"
        :key="child.slug"
        v-model="selected"
        :value="child.slug"
        :disabled="!child.enabled"
        density="compact"
        color="primary"
        hide-details
      >
        <template #label>
          <span class="text-body-2">{{ child.name }}</span>
        </template>
        <template v-if="$slots['child-append']" #append>
          <slot name="child-append" :child="child" />
        </template>
      </v-checkbox>
    </div>
  </div>
</template>
