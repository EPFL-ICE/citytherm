import ScenarioPickerModal from '@/components/simulation/ScenarioPickerModal.vue'
import vuetify from '@/plugins/vuetify'
import { DOMWrapper, enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, expect, it, vi } from 'vitest'
import { ref } from 'vue'

afterEach(() => {
  vi.unstubAllGlobals()
})
enableAutoUnmount(afterEach)

const catalog = {
  groups: {
    Group0: { groupName: 'Baseline Scenario', scenarios: ['S0'] },
    Group1: { groupName: 'Urban Form', scenarios: ['S1_1', 'S1_2'] }
  },
  scenarios: {
    S0: { id: 'S0', name: 'Baseline' },
    S1_1: {
      id: 'S1.1',
      name: 'Tall Canyon',
      description: 'Building height 30 m.',
      primaryAnalysisFocus: 'Mutual shading and wind flow.'
    },
    S1_2: { id: 'S1.2', name: 'Wide Canyon' }
  }
}

async function mountPicker(initial: string[], response = Promise.resolve(Response.json(catalog))) {
  vi.stubGlobal('visualViewport', new EventTarget())
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
  const fetch = vi.fn(() => response)
  vi.stubGlobal('fetch', fetch)
  const open = ref(true)
  const selected = ref(initial)
  const host = mount(
    {
      components: { ScenarioPickerModal },
      setup: () => ({ open, selected }),
      template: '<ScenarioPickerModal v-model="selected" v-model:open="open" />'
    },
    {
      global: {
        plugins: [createPinia(), vuetify],
        stubs: { ScenarioPreview: true }
      }
    }
  )
  await flushPromises()

  const modal = host.getComponent(ScenarioPickerModal)
  const parent = new DOMWrapper(document.body)
  const labels = () => parent.findAll('article h3').map((label) => label.text())
  const updates = () => modal.emitted('update:modelValue') ?? []
  return { parent, open, selected, fetch, labels, updates }
}

it('updates the parent and previews immediately and keeps other groups on a partial toggle', async () => {
  const { parent, selected, updates, labels } = await mountPicker(['S0', 'S1_1'])
  const expand = parent.get('button[aria-label="Toggle Urban Form"]')
  await expand.trigger('click')
  const group = parent.findAll('aside input')[1]
  expect(group.attributes('aria-checked')).toBe('mixed')
  expect(updates()).toEqual([])
  expect(labels()).toEqual(['S0 — Baseline', 'S1.1 — Tall Canyon'])

  await group.setValue(true)
  expect(updates()).toEqual([[['S0', 'S1_1', 'S1_2']]])
  expect(labels()).toContain('S1.2 — Wide Canyon')
  await group.setValue(false)
  expect(selected.value).toEqual(['S0'])
  expect(labels()).toEqual(['S0 — Baseline'])
  await parent.get('input[value="S1_2"]').setValue(true)
  await expand.trigger('click')
  expect(selected.value).toEqual(['S0', 'S1_2'])
  expect(updates()).toHaveLength(3)
  expect(labels()).toEqual(['S0 — Baseline', 'S1.2 — Wide Canyon'])
})

it('shows the same scenario details in the tree and tile header without toggling selection', async () => {
  const { parent, updates, labels } = await mountPicker([])
  await parent.get('button[aria-label="Toggle Urban Form"]').trigger('click')
  const info = 'button[aria-label="About S1.1 — Tall Canyon"]'
  const details = () => parent.get('[role="tooltip"].v-overlay--active')
  await parent.get(`aside ${info}`).trigger('click')
  expect(details().text()).toContain(catalog.scenarios.S1_1.description)
  expect(details().text()).toContain(catalog.scenarios.S1_1.primaryAnalysisFocus)
  expect(updates()).toEqual([])
  expect(labels()).toEqual([])
  await details().get('button').trigger('click')

  await parent.get('input[value="S1_1"]').setValue(true)
  await parent.get(`article header ${info}`).trigger('click')
  expect(details().text()).toContain(catalog.scenarios.S1_1.description)
  expect(details().text()).toContain(catalog.scenarios.S1_1.primaryAnalysisFocus)
  expect(updates()).toEqual([[['S1_1']]])
})

it('follows parent changes across close and reopen without rewriting the selection', async () => {
  const { parent, selected, open, fetch, labels, updates } = await mountPicker([])
  expect(parent.text()).toContain('Select a scenario to preview it.')
  selected.value = ['S1_2', 'S0', 'S1_2', 'missing']
  await flushPromises()
  expect(labels()).toEqual(['S1.2 — Wide Canyon', 'S0 — Baseline', 'missing'])
  expect(parent.text()).toContain('Scenario unavailable.')
  await parent.get('button[aria-label="Close"]').trigger('click')
  expect(open.value).toBe(false)
  expect(selected.value).toEqual(['S1_2', 'S0', 'S1_2', 'missing'])
  expect(labels()).toEqual([])
  selected.value = ['S0']
  open.value = true
  await flushPromises()
  expect(labels()).toEqual(['S0 — Baseline'])
  expect(updates()).toEqual([])
  expect(fetch).toHaveBeenCalledExactlyOnceWith(
    '/simulation/scenarios/scenarios.json',
    expect.anything()
  )
})

it('keeps Close available during catalog loading and failure', async () => {
  let finish!: (result: Response) => void
  const response = new Promise<Response>((resolve) => {
    finish = resolve
  })
  const { parent, open, selected } = await mountPicker(['S0'], response)
  expect(parent.text()).toContain('Loading scenarios')
  const close = parent.get('button[aria-label="Close"]')
  finish(new Response(null, { status: 500 }))
  await flushPromises()
  expect(parent.text()).toContain('Could not load scenarios.')
  await close.trigger('click')
  expect(open.value).toBe(false)
  expect(selected.value).toEqual(['S0'])
})
