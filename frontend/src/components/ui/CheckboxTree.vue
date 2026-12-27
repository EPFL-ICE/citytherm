<script setup lang="ts">
import { mdiChevronDown, mdiChevronRight } from '@mdi/js'
import { computed, reactive, useId } from 'vue'

export interface CheckboxTreeChild {
  name: string
  slug: string
  disabledReason?: string
}

export interface CheckboxTreeItem extends CheckboxTreeChild {
  children: CheckboxTreeChild[]
}

const props = defineProps<{
  items: CheckboxTreeItem[]
  initiallyOpen?: Record<string, boolean>
}>()

const selected = defineModel<string[]>({ required: true })
const treeId = useId()

const opened = reactive<Record<string, boolean>>({
  ...props.initiallyOpen
})

function enabledChildrenSlugs(item: CheckboxTreeItem): string[] {
  return item.children.filter((child) => child.disabledReason == null).map((child) => child.slug)
}

function childReasonId(item: CheckboxTreeItem, child: CheckboxTreeChild) {
  return child.disabledReason != null ? `${treeId}-child-${item.slug}-${child.slug}` : undefined
}

const groups = computed(() =>
  props.items.map((item) => {
    const enabled = enabledChildrenSlugs(item)
    const checked = enabled.filter((slug) => selected.value.includes(slug))
    const disabled = enabled.length === 0

    return {
      item,
      expanded: !disabled && !!opened[item.slug],
      reasonId: disabled && item.disabledReason ? `${treeId}-reason-${item.slug}` : undefined,
      checkbox: {
        disabled,
        modelValue: !disabled && checked.length === enabled.length,
        indeterminate: checked.length > 0 && checked.length < enabled.length
      }
    }
  })
)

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
  <div
    v-for="{ item, expanded, reasonId, checkbox } in groups"
    :key="item.slug"
    class="checkbox-tree-item"
  >
    <div class="d-flex align-center">
      <v-btn
        :icon="expanded ? mdiChevronDown : mdiChevronRight"
        :disabled="checkbox.disabled"
        :aria-label="`Toggle ${item.name}`"
        :aria-expanded="expanded"
        variant="text"
        density="compact"
        size="small"
        @click="opened[item.slug] = !opened[item.slug]"
      />

      <v-checkbox
        v-bind="checkbox"
        :aria-describedby="reasonId"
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

    <div
      v-if="reasonId"
      :id="reasonId"
      class="disabled-reason ml-8 mb-1 text-caption text-medium-emphasis"
    >
      {{ item.disabledReason }}
    </div>

    <div v-if="expanded" class="ml-8">
      <template v-for="child in item.children" :key="child.slug">
        <v-checkbox
          v-model="selected"
          :value="child.slug"
          :disabled="child.disabledReason != null"
          :aria-describedby="childReasonId(item, child)"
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
        <div
          v-if="child.disabledReason != null"
          :id="childReasonId(item, child)"
          class="disabled-reason ml-8 mb-1 text-caption text-medium-emphasis"
        >
          {{ child.disabledReason }}
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.disabled-reason {
  text-wrap: balance;
}
</style>
