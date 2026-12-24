import MapPreview from '@/components/simulation/MapPreview.vue'
import ScenarioPreview from '@/components/simulation/ScenarioPreview.vue'
import * as builders from '@/lib/3d/scenarioPreviewBuilders'
import { useScenariosStore, type ScenarioMap } from '@/stores/simulation/scenarios'
import { enableAutoUnmount, flushPromises, shallowMount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, expect, it, vi } from 'vitest'
import { nextTick, reactive } from 'vue'

enableAutoUnmount(afterEach)
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

// Keep the real scene, controls and geometry builders. jsdom has no WebGL context.
vi.mock('three', async (importOriginal) => ({
  ...(await importOriginal<typeof import('three')>()),
  WebGLRenderer: class {
    domElement = document.createElement('canvas')
    setAnimationLoop() {}
    dispose() {}
    forceContextLoss() {}
  }
}))

const baseline: ScenarioMap = {
  soil: { defaultSoilType: 2002, anomalies: {} },
  buildings: {
    defaultHeight: 16,
    defaultSideColor: '#bbbbbb',
    defaultTopColor: '#bbbbbb',
    buildingsParts: []
  },
  objects: { defaultObject: 11, objects: [] }
}

function mountPreview() {
  const pinia = createPinia()
  const load = vi.spyOn(useScenariosStore(pinia), 'getScenarioMap').mockResolvedValue(baseline)
  const wrapper = shallowMount(ScenarioPreview, {
    props: { scenarioId: 'S0' },
    global: { plugins: [pinia], renderStubDefaultSlot: true }
  })
  return { wrapper, load }
}

it('forwards selection changes without reloading the map', async () => {
  const { wrapper, load } = mountPreview()
  expect(wrapper.findComponent(MapPreview).exists()).toBe(false)
  await flushPromises()
  const preview = wrapper.getComponent(MapPreview)
  expect(preview.props('map')).toBe(baseline)

  const plane = { position: { y: -1 }, rotation: { x: -Math.PI / 2 } }
  const point = { x: 50, y: 80, z: 5 }
  await wrapper.setProps({ plane, point })
  expect(preview.props()).toMatchObject({ plane, point })
  await wrapper.setProps({ plane: null, point: null })
  expect(preview.props()).toMatchObject({ plane: null, point: null })
  expect(load).toHaveBeenCalledExactlyOnceWith('S0')
})

it('keeps the same preview mounted and ignores late responses from older selections', async () => {
  const { wrapper, load } = mountPreview()
  await flushPromises()
  const preview = wrapper.getComponent(MapPreview)
  let finishOlderRequest!: (map: ScenarioMap) => void
  const olderRequest = new Promise<ScenarioMap>((resolve) => {
    finishOlderRequest = resolve
  })
  load.mockReturnValueOnce(olderRequest)
  await wrapper.setProps({ scenarioId: 'S1_1' })
  expect(wrapper.getComponent(MapPreview).vm).toBe(preview.vm)
  expect(preview.props('map')).toBe(baseline)

  const latest = { ...baseline, soil: { defaultSoilType: 3000, anomalies: {} } }
  load.mockResolvedValueOnce(latest)
  await wrapper.setProps({ scenarioId: 'S3_3' })
  await flushPromises()
  expect(preview.props('map')).toBe(latest)

  finishOlderRequest(baseline)
  await flushPromises()
  expect(wrapper.getComponent(MapPreview).vm).toBe(preview.vm)
  expect(preview.props('map')).toBe(latest)
})

it('clears a previous map on failure and recovers on the next selection', async () => {
  const { wrapper, load } = mountPreview()
  await flushPromises()
  load.mockRejectedValueOnce(new Error('Unavailable'))
  await wrapper.setProps({ scenarioId: 'S1_1' })
  await flushPromises()
  expect(wrapper.findComponent(MapPreview).exists()).toBe(false)
  expect(wrapper.text()).toContain('Could not load scenario S1_1')

  await wrapper.setProps({ scenarioId: 'S0' })
  await flushPromises()
  expect(wrapper.getComponent(MapPreview).props('map')).toBe(baseline)
  expect(wrapper.text()).not.toContain('Could not load')
})

it('renders a supplied map without fetching and only rebuilds on replacement', async () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    measureText: () => ({ width: 100 }),
    clearRect: vi.fn(),
    fillText: vi.fn()
  } as unknown as CanvasRenderingContext2D)

  const build = vi.spyOn(builders, 'createBuildingInstancedMesh')
  const map = reactive(structuredClone(baseline))
  const wrapper = shallowMount(MapPreview, { props: { map } })
  expect(build).toHaveBeenCalledTimes(1)
  const dispose = vi.spyOn(build.mock.results[0].value, 'dispose')

  map.buildings.defaultHeight = 30
  await nextTick()
  await wrapper.setProps({ point: { x: 50, y: 80, z: -1 } })
  await wrapper.setProps({ plane: { position: { y: 1 }, rotation: {} }, point: null })
  expect(build).toHaveBeenCalledTimes(1)
  expect(dispose).not.toHaveBeenCalled()

  await wrapper.setProps({ map: { ...map } })
  expect(build).toHaveBeenCalledTimes(2)
  expect(dispose).toHaveBeenCalledOnce()
  expect(fetch).not.toHaveBeenCalled()
})
