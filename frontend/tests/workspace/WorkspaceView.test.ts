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
import { catalogData, human, points, underground } from './fixtures'

enableAutoUnmount(afterEach)
afterEach(() => {
  vi.unstubAllGlobals()
})

async function mountWorkspace() {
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
    '/simulation/scenarios/S3_3/timeSeriesPoints.json': points
  }
  const fetchMock = vi.fn(async (path: string) => Response.json(responses[path]))
  vi.stubGlobal('fetch', fetchMock)

  const wrapper = mount(WorkspaceView, {
    global: {
      plugins: [createPinia(), PiniaColada, vuetify],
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

  return { wrapper, selectPlot, expectTimeDisabled, fetchMock, responses }
}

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
  const { wrapper, selectPlot, expectTimeDisabled } = await mountWorkspace()
  await selectPlot('Map')
  wrapper.getComponent(ScenarioPicker).vm.$emit('update:modelValue', {
    mode: 'multiple',
    scenarios: []
  })
  await flushPromises()
  expectTimeDisabled(true)
  expect(wrapper.getComponent(PlanePicker).get('input').element.disabled).toBe(true)
  expect(wrapper.get('input[value="T"]').element).toHaveProperty('disabled', true)

  await selectPlot('Time series')
  expectTimeDisabled(true)
  expect(wrapper.getComponent(TimeSeriesPointPicker).get('input').element.disabled).toBe(true)
})
