import ScenarioPickerModal from '@/components/simulation/ScenarioPickerModal.vue'
import WorkspaceHomeView from '@/views/workspace/WorkspaceHomeView.vue'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'

enableAutoUnmount(afterEach)

async function setup() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/workspace', name: 'workspace-home', component: WorkspaceHomeView },
      { path: '/workspace/view', name: 'workspace', component: { template: '<div />' } }
    ]
  })
  await router.push('/workspace')
  const home = mount(
    { components: { RouterView }, template: '<div><RouterView /></div>' },
    {
      global: {
        plugins: [router],
        stubs: { ScenarioPickerModal: true }
      }
    }
  )
  const link = (title: string) => {
    const item = home.findAll('a').find((a) => a.get('strong').text() === title)
    if (!item) throw new Error('Missing link ' + title)
    return item
  }
  return { home, router, link, modal: home.getComponent(ScenarioPickerModal) }
}

it('renders the three slots with one button and five links', async () => {
  const { home, link, router } = await setup()
  expect(home.get('header h1').text()).toBe('CityTherm')
  expect(home.find('header button, header a').exists()).toBe(false)
  expect(
    home.findAll('article').map((card) => card.findAll('strong').map((s) => s.text()))
  ).toEqual([
    ['3D model'],
    ['One scenario', 'Several scenarios', 'Difference map'],
    ['Point', 'Depth profile']
  ])
  expect(home.findAll('button')).toHaveLength(1)
  expect(home.findAll('a')).toHaveLength(5)
  for (const a of home.findAll('a')) {
    const route = router.resolve(a.attributes().href)
    expect(route.path).toBe('/workspace/view')
    expect(route.query.pickScenarios).toBe(
      a.get('strong').text() === 'Several scenarios' ? '1' : undefined
    )
  }
  expect(router.resolve(link('Difference map').attributes().href).query).toEqual({
    plotType: 'differenceMap',
    scenario: 'S1_1',
    reference: 'S0'
  })
})

it('uses S0 for empty selections and for depth profiles with multiple scenarios', async () => {
  const { router, link, modal } = await setup()
  const query = (title: string) => router.resolve(link(title).attributes().href).query
  for (const selected of [[], ['S1_1'], ['S1_1', 'S3_3']]) {
    modal.vm.$emit('update:modelValue', selected)
    await modal.vm.$nextTick()
    expect(query('Several scenarios').scenarios).toBe(selected.join(';') || 'S0')
    expect(query('Point').scenarios).toBe(selected.join(';') || 'S0')
    expect(query('Depth profile')).toEqual({
      plotType: 'depthProfile',
      scenario: selected.length === 1 ? 'S1_1' : 'S0',
      point: 'urban_canyon_windward_underground'
    })
  }
})

it('opens the modal in place and updates the Point href before navigation', async () => {
  const { home, router, link, modal } = await setup()
  const button = home.get('button[aria-haspopup="dialog"]')
  await button.trigger('click')
  expect(modal.props('open')).toBe(true)
  expect(modal.props('modelValue')).toEqual(['S0'])
  modal.vm.$emit('update:modelValue', ['S0', 'S1_1'])
  modal.vm.$emit('update:open', false)
  await modal.vm.$nextTick()
  expect(router.currentRoute.value.fullPath).toBe('/workspace')
  await button.trigger('click')
  expect(modal.props('modelValue')).toEqual(['S0', 'S1_1'])
  modal.vm.$emit('update:open', false)
  await modal.vm.$nextTick()
  const single = link('One scenario')
  expect(router.resolve(single.attributes().href).query).toEqual({ plotType: 'map' })
  const point = link('Point')
  expect(router.resolve(point.attributes().href).query).toEqual({
    plotType: 'timeSeries',
    scenarios: 'S0;S1_1',
    point: 'urban_canyon_windward_human_height'
  })
  await point.trigger('click')
  await expect.poll(() => router.currentRoute.value.path).toBe('/workspace/view')
  const saved = router.currentRoute.value.fullPath
  router.back()
  await expect.poll(() => router.currentRoute.value.path).toBe('/workspace')
  expect(home.getComponent(ScenarioPickerModal).props('modelValue')).toEqual(['S0'])
  expect(router.resolve(link('Point').attributes().href).query.scenarios).toBe('S0')
  await router.push(saved)
  expect(router.currentRoute.value.query.scenarios).toBe('S0;S1_1')
})
