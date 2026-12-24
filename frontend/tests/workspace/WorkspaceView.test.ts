import PlanePicker from '@/components/workspace/PlanePicker.vue'
import ScenarioPicker from '@/components/workspace/ScenarioPicker.vue'
import TimePicker from '@/components/workspace/TimePicker.vue'
import TimeSeriesPointPicker from '@/components/workspace/TimeSeriesPointPicker.vue'
import vuetify from '@/plugins/vuetify'
import WorkspaceView from '@/views/workspace/WorkspaceView.vue'
import { PiniaColada } from '@pinia/colada'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { catalogData, deep, human, leeward, points, underground } from './fixtures'

enableAutoUnmount(afterEach)
afterEach(() => {
  vi.unstubAllGlobals()
})

async function mountWorkspace({
  initialUrl = '/workspace',
  overrides = {}
}: { initialUrl?: string; overrides?: Record<string, unknown> } = {}) {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )

  const responses: Record<string, unknown> = {
    '/simulation/scenarios/scenarios.json': {
      scenarios: {
        S3_3: { slug: 'S3_3', id: 'S3.3', name: 'Grass Cover' },
        S0: { slug: 'S0', id: 'S0', name: 'Baseline' }
      }
    },
    '/simulation/variablesAttributes.json': catalogData,
    '/simulation/scenarios/S3_3/timeSeriesPoints.json': points,
    ...overrides
  }
  const fetchMock = vi.fn(async (path: string) => Response.json(await responses[path]))
  vi.stubGlobal('fetch', fetchMock)

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: {} },
      { path: '/workspace', component: WorkspaceView }
    ]
  })
  await router.push('/')
  await router.push(initialUrl)

  const wrapper = mount(WorkspaceView, {
    global: {
      plugins: [createPinia(), PiniaColada, vuetify, router],
      stubs: { WorkspacePlots: true }
    }
  })
  await flushPromises()

  async function selectPlot(label: string) {
    const button = wrapper.findAll('button').find((button) => button.text() === label)
    if (!button) throw new Error(`Missing plot button: ${label}`)
    await button.trigger('click')
    await flushPromises()
    expect(button.attributes('aria-pressed')).toBe('true')
  }

  function expectTimeDisabled(disabled: boolean) {
    const time = wrapper.getComponent(TimePicker)
    expect(time.text()).toContain('12:00')
    expect(time.get('input').element.disabled).toBe(disabled)
    expect(wrapper.text()).toMatch(/4\s+Time/)
    expect(wrapper.text()).toMatch(/5\s+Variables/)
  }

  function expectQuery(query: Record<string, string>) {
    return expect.poll(() => router.currentRoute.value.query).toEqual(query)
  }

  return { wrapper, router, selectPlot, expectQuery, expectTimeDisabled, fetchMock, responses }
}

it('restores a difference map and keeps workspace changes in one history entry', async () => {
  let resolveCatalog!: (data: typeof catalogData) => void
  const catalog = new Promise((resolve) => {
    resolveCatalog = resolve
  })
  const { router, wrapper, selectPlot, expectQuery } = await mountWorkspace({
    initialUrl:
      '/workspace?plotType=differenceMap&scenario=S0&reference=custom&plane=horizontal_underground' +
      '&time=time_7&variables=SoilTemp&scenarios=S3_3&debug=true#charts',
    overrides: { '/simulation/variablesAttributes.json': catalog }
  })
  const initial = {
    plotType: 'differenceMap',
    scenario: 'S0',
    reference: 'custom',
    plane: underground.p,
    time: 'time_7'
  }
  await expectQuery(initial)
  expect(router.currentRoute.value.hash).toBe('')

  resolveCatalog(catalogData)
  await expectQuery({ ...initial, variables: 'SoilTemp' })

  await selectPlot('Map')
  wrapper.getComponent(ScenarioPicker).vm.$emit('update:modelValue', {
    mode: 'multiple',
    scenarios: ['S3_3', 'S0']
  })
  await expectQuery({
    plotType: 'map',
    scenarios: 'S3_3;S0',
    plane: underground.p,
    time: 'time_7',
    variables: 'SoilTemp'
  })

  router.back()
  await expect.poll(() => router.currentRoute.value.fullPath).toBe('/')
})

it('restores ordered map selections and ignores invalid fields individually', async () => {
  const { expectQuery } = await mountWorkspace({
    initialUrl:
      '/workspace?plotType=map&scenarios=S0;S3_3&variables=PET;T&plane=constructor&time=time_24'
  })
  await expectQuery({
    plotType: 'map',
    scenarios: 'S0;S3_3',
    variables: 'PET;T',
    plane: human.p,
    time: 'time_12'
  })
})

it('defaults invalid, repeated and bare parameters while keeping valid settings', async () => {
  const { expectQuery } = await mountWorkspace({
    initialUrl: '/workspace?plotType=unknown&scenario=custom&time=time_1&time=time_2&variables'
  })
  await expectQuery({
    plotType: 'differenceMap',
    scenario: 'custom',
    reference: 'S0',
    plane: human.p,
    time: 'time_12',
    variables: 'T;PET'
  })
})

it('preserves an explicitly empty scenario list', async () => {
  const { expectQuery, wrapper } = await mountWorkspace({
    initialUrl: '/workspace?plotType=map&scenarios='
  })
  expect(wrapper.getComponent(ScenarioPicker).props('modelValue')).toEqual({
    mode: 'multiple',
    scenarios: []
  })
  await expectQuery({ plotType: 'map', scenarios: '' })
})

it('restores a depth point and an explicitly empty variable list', async () => {
  const { expectQuery, selectPlot } = await mountWorkspace({
    initialUrl:
      '/workspace?plotType=depthProfile&scenario=S3_3&point=leeward&variables=&time=time_4'
  })
  await expectQuery({
    plotType: 'depthProfile',
    scenario: 'S3_3',
    point: leeward.s,
    variables: ''
  })
  await selectPlot('Map')
  await expectQuery({
    plotType: 'map',
    scenarios: 'S3_3',
    plane: human.p,
    time: 'time_12',
    variables: ''
  })
})

it('retains imported preferences through partial URL updates while metadata loads', async () => {
  let resolvePoints!: (data: typeof points) => void
  let resolveCatalog!: (data: typeof catalogData) => void
  const { expectQuery, wrapper } = await mountWorkspace({
    initialUrl: '/workspace?plotType=timeSeries&scenarios=S3_3&point=deep&variables=SoilTemp',
    overrides: {
      '/simulation/scenarios/S3_3/timeSeriesPoints.json': new Promise((resolve) => {
        resolvePoints = resolve
      }),
      '/simulation/variablesAttributes.json': new Promise((resolve) => {
        resolveCatalog = resolve
      })
    }
  })
  const selection = { plotType: 'timeSeries', scenarios: 'S3_3' }
  await expectQuery(selection)

  resolvePoints(points)
  await expectQuery({ ...selection, point: deep.s })
  resolveCatalog(catalogData)
  await expectQuery({ ...selection, point: deep.s, variables: 'SoilTemp' })
  expect(wrapper.getComponent(TimeSeriesPointPicker).props('modelValue')).toBe(deep.s)
})

it('replaces map fields with point settings as metadata resolves', async () => {
  let resolvePoints!: (data: typeof points) => void
  const pending = new Promise((resolve) => {
    resolvePoints = resolve
  })
  const { selectPlot, expectQuery } = await mountWorkspace({
    overrides: { '/simulation/scenarios/S3_3/timeSeriesPoints.json': pending }
  })

  await selectPlot('Time series')
  const selection = { plotType: 'timeSeries', scenarios: 'S3_3' }
  await expectQuery(selection)

  resolvePoints(points)
  await expectQuery({ ...selection, point: human.s, variables: 'T;PET' })

  await selectPlot('Depth profile')
  await expectQuery({
    plotType: 'depthProfile',
    scenario: 'S3_3',
    point: underground.s,
    variables: ''
  })
})

it('offers exactly the 24 hourly plane slots in order', async () => {
  const { wrapper } = await mountWorkspace()
  const select = wrapper.getComponent(TimePicker).getComponent({ name: 'VSelect' })
  const items = select.props('items')

  expect(items).toHaveLength(24)
  for (let hour = 0; hour < 24; hour++) {
    expect(items[hour]).toEqual({
      label: `${String(hour).padStart(2, '0')}:00`,
      timeSlug: `time_${hour}`
    })
  }
})

it('switches between cached point and plane controls with one request per metadata key', async () => {
  const { wrapper, selectPlot, expectTimeDisabled, fetchMock, responses } = await mountWorkspace()

  function expectPoint(slug: string) {
    const picker = wrapper.getComponent(TimeSeriesPointPicker)
    expect(picker.props('modelValue')).toBe(slug)
    expect(picker.props('points').map((point) => point.s)).toContain(slug)
    expect(picker.get('input').element.disabled).toBe(false)
  }

  expect(wrapper.text()).toContain('S3.3 — Grass Cover')
  expect(wrapper.text()).toContain('S0 — Baseline')
  expectTimeDisabled(false)
  expect(fetchMock).toHaveBeenCalledTimes(2)

  await selectPlot('Time series')
  expectTimeDisabled(true)
  expectPoint(human.s)
  expect(wrapper.text()).toContain(human.n)

  await selectPlot('Difference map')
  expect(wrapper.findComponent(TimeSeriesPointPicker).exists()).toBe(false)
  expectTimeDisabled(false)

  await selectPlot('Depth profile')
  expectTimeDisabled(true)
  expectPoint(underground.s)
  expect(wrapper.text()).toContain('Time series point')

  await selectPlot('Map')
  expectTimeDisabled(false)
  expect(wrapper.find('input[value="T"]:checked').exists()).toBe(true)
  expect(wrapper.find('input[value="PET"]:checked').exists()).toBe(true)
  await wrapper.get('input[value="PET"]').setValue(false)
  expect(wrapper.find('input[value="PET"]:checked').exists()).toBe(false)
  expect(fetchMock.mock.calls.map(([path]) => path).sort()).toEqual(Object.keys(responses).sort())
})

it('shows one depth profile per XY position and keeps unavailable variables disabled', async () => {
  const { wrapper, selectPlot } = await mountWorkspace()
  await selectPlot('Depth profile')

  const pointSelect = wrapper.getComponent(TimeSeriesPointPicker).getComponent({ name: 'VSelect' })
  expect(pointSelect.props('items')).toMatchObject([
    { value: 'underground', title: 'Windward', props: { subtitle: 'x: 80, y: 100' } },
    { value: 'leeward', title: 'Leeward', props: { subtitle: 'x: 98, y: 118' } }
  ])
  expect(wrapper.get('input[value="T"]').element).toHaveProperty('disabled', true)
  expect(wrapper.get('input[value="PET"]').element).toHaveProperty('disabled', true)
  expect(wrapper.text()).toContain('Air temperature (°C)')
  expect(wrapper.text()).toContain('PET (°C)')
})

it('keeps the dependent controls disabled when the last scenario is cleared', async () => {
  const { wrapper, router, selectPlot, expectTimeDisabled } = await mountWorkspace()
  await selectPlot('Map')
  wrapper.getComponent(ScenarioPicker).vm.$emit('update:modelValue', {
    mode: 'multiple',
    scenarios: []
  })
  await expect
    .poll(() => router.currentRoute.value.fullPath)
    .toBe('/workspace?plotType=map&scenarios=')
  expectTimeDisabled(true)
  expect(wrapper.getComponent(PlanePicker).get('input').element.disabled).toBe(true)
  expect(wrapper.get('input[value="T"]').element).toHaveProperty('disabled', true)

  await selectPlot('Time series')
  expectTimeDisabled(true)
  expect(wrapper.getComponent(TimeSeriesPointPicker).get('input').element.disabled).toBe(true)
})
