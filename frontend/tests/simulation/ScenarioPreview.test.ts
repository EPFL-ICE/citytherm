import MapPreview from '@/components/simulation/MapPreview.vue'
import ScenarioPreview from '@/components/simulation/ScenarioPreview.vue'
import * as builders from '@/lib/3d/scenarioPreviewBuilders'
import type { ScenarioMap } from '@/stores/simulation/scenarios'
import { PiniaColada } from '@pinia/colada'
import { enableAutoUnmount, flushPromises, shallowMount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { WebGLRenderer } from 'three'
import { afterEach, expect, it, vi } from 'vitest'
import { h, nextTick, reactive } from 'vue'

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

const grass: ScenarioMap = { ...baseline, soil: { defaultSoilType: 3000, anomalies: {} } }
const root = '/simulation/scenarios'

function mapFiles(id: string, map: ScenarioMap) {
  return {
    [`${root}/${id}/buildingMap.json`]: map.buildings,
    [`${root}/${id}/soilMap.json`]: map.soil,
    [`${root}/${id}/objectsMap.json`]: map.objects
  }
}

function setupPreviews() {
  const global = { plugins: [createPinia(), PiniaColada], renderStubDefaultSlot: true }
  const files: Record<string, unknown> = {
    ...mapFiles('S0', baseline),
    ...mapFiles('S1_1', baseline),
    ...mapFiles('S3_3', grass)
  }
  const requests: string[] = []
  vi.stubGlobal('fetch', async (path: string) => {
    requests.push(path)
    return path in files ? Response.json(await files[path]) : new Response(null, { status: 404 })
  })

  function delaySoil(id: string) {
    let finish!: (soil: ScenarioMap['soil']) => void
    files[`${root}/${id}/soilMap.json`] = new Promise<ScenarioMap['soil']>((resolve) => {
      finish = resolve
    })
    return finish
  }

  function mountPreview() {
    return shallowMount(ScenarioPreview, { props: { scenarioId: 'S0' }, global })
  }

  return { mountPreview, global, requests, files, delaySoil }
}

it('forwards selection changes without reloading the map', async () => {
  const { mountPreview, requests } = setupPreviews()
  const wrapper = mountPreview()
  expect(wrapper.findComponent(MapPreview).exists()).toBe(false)
  await flushPromises()
  const preview = wrapper.getComponent(MapPreview)
  expect(preview.props('map')).toEqual(baseline)

  const plane = { position: { y: -1 }, rotation: { x: -Math.PI / 2 } }
  const point = { x: 50, y: 80, z: 5 }
  await wrapper.setProps({ plane, point })
  expect(preview.props()).toMatchObject({ plane, point })
  await wrapper.setProps({ plane: null, point: null })
  expect(preview.props()).toMatchObject({ plane: null, point: null })
  expect(requests).toHaveLength(3)
})

it('keeps the same preview mounted and ignores late responses from older selections', async () => {
  const { mountPreview, delaySoil } = setupPreviews()
  const wrapper = mountPreview()
  await flushPromises()
  const preview = wrapper.getComponent(MapPreview)
  const finishOlderRequest = delaySoil('S1_1')
  await wrapper.setProps({ scenarioId: 'S1_1' })
  expect(wrapper.getComponent(MapPreview).vm).toBe(preview.vm)
  expect(preview.props('map')).toEqual(baseline)

  await wrapper.setProps({ scenarioId: 'S3_3' })
  await flushPromises()
  expect(preview.props('map')).toEqual(grass)

  finishOlderRequest(baseline.soil)
  await flushPromises()
  expect(wrapper.getComponent(MapPreview).vm).toBe(preview.vm)
  expect(preview.props('map')).toEqual(grass)
})

it('shares pending requests while preserving each previous map', async () => {
  const { global, requests, delaySoil } = setupPreviews()
  const ids = reactive(['S0', 'S3_3'])
  const wrapper = shallowMount(
    { render: () => ids.map((scenarioId) => h(ScenarioPreview, { scenarioId })) },
    { global: { ...global, stubs: { ScenarioPreview: false } } }
  )
  await flushPromises()
  const [first, second] = wrapper.findAllComponents(ScenarioPreview)
  const finishRequest = delaySoil('S1_1')
  ids.fill('S1_1')
  await flushPromises()
  expect(first.getComponent(MapPreview).props('map')).toEqual(baseline)
  expect(second.getComponent(MapPreview).props('map')).toEqual(grass)
  expect(requests).toHaveLength(9)

  const soil = { defaultSoilType: 2011, anomalies: {} }
  finishRequest(soil)
  await flushPromises()
  const map = first.getComponent(MapPreview).props('map')
  expect(map).toEqual({ ...baseline, soil })
  expect(second.getComponent(MapPreview).props('map')).toBe(map)
})

it('clears the previous map on failure and retries only the missing file', async () => {
  const { mountPreview, requests, files } = setupPreviews()
  const wrapper = mountPreview()
  await flushPromises()
  const original = wrapper.getComponent(MapPreview).props('map')
  const missing = `${root}/S1_1/soilMap.json`
  delete files[missing]
  await wrapper.setProps({ scenarioId: 'S1_1' })
  await flushPromises()
  expect(wrapper.findComponent(MapPreview).exists()).toBe(false)
  expect(wrapper.text()).toContain('Could not load scenario S1_1')

  await wrapper.setProps({ scenarioId: 'S0' })
  expect(wrapper.getComponent(MapPreview).props('map')).toBe(original)
  expect(wrapper.text()).not.toContain('Could not load')
  expect(requests).toHaveLength(6)

  files[missing] = grass.soil
  await wrapper.setProps({ scenarioId: 'S1_1' })
  await flushPromises()
  expect(requests.slice(6)).toEqual([missing])
  expect(wrapper.getComponent(MapPreview).props('map')).toEqual(grass)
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
  const loop = vi.spyOn(WebGLRenderer.prototype, 'setAnimationLoop')
  const release = vi.spyOn(WebGLRenderer.prototype, 'dispose')
  const loseContext = vi.spyOn(WebGLRenderer.prototype, 'forceContextLoss')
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

  const canvas = wrapper.get('canvas').element
  expect(loop).toHaveBeenCalledWith(expect.any(Function))
  wrapper.unmount()
  expect(loop).toHaveBeenLastCalledWith(null)
  expect(release).toHaveBeenCalledOnce()
  expect(loseContext).toHaveBeenCalledOnce()
  expect(canvas.parentElement).toBeNull()
})
