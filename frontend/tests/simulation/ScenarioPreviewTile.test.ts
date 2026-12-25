import MapPreview from '@/components/simulation/MapPreview.vue'
import ScenarioPreview from '@/components/simulation/ScenarioPreview.vue'
import ScenarioPreviewTile from '@/components/simulation/ScenarioPreviewTile.vue'
import { PiniaColada } from '@pinia/colada'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterAll, afterEach, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

// Vuetify checks for IntersectionObserver when its module loads.
const observers = vi.hoisted(() => {
  const callbacks = new Map<Element, (visible: boolean) => void>()
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(private notify: IntersectionObserverCallback) {}
      observe(target: Element) {
        callbacks.set(target, (visible) => {
          const entry = { target, isIntersecting: visible } as IntersectionObserverEntry
          this.notify([entry], this as unknown as IntersectionObserver)
        })
      }
      unobserve(target: Element) {
        callbacks.delete(target)
      }
    }
  )
  return callbacks
})

enableAutoUnmount(afterEach)
afterAll(() => vi.unstubAllGlobals())

const props = { slug: 'S0', scenario: { slug: 'S0', id: 'S0', name: 'Baseline' } }

it('keeps the frame mounted while scrolling and reuses the pending scenario request', async () => {
  let finish!: (response: Response) => void
  const soil = new Promise<Response>((resolve) => {
    finish = resolve
  })
  const fetch = vi.fn(async (url: string) =>
    url.endsWith('/soilMap.json') ? soil : Response.json({})
  )
  vi.stubGlobal('fetch', fetch)
  const tile = mount(ScenarioPreviewTile, {
    props,
    global: {
      plugins: [createPinia(), PiniaColada],
      stubs: { MapPreview: true, VProgressCircular: true }
    }
  })
  const frame = tile.get('.frame').element
  const intersect = observers.get(frame)!
  expect(fetch).not.toHaveBeenCalled()
  intersect(true)
  await flushPromises()
  expect(tile.getComponent(ScenarioPreview).props('scenarioId')).toBe('S0')
  expect(fetch).toHaveBeenCalledTimes(3)
  expect(tile.find('[role="status"]').exists()).toBe(true)

  intersect(false)
  await nextTick()
  expect(tile.findComponent(ScenarioPreview).exists()).toBe(false)
  expect(tile.get('.frame').element).toBe(frame)
  expect(tile.text()).toContain('S0 — Baseline')
  finish(Response.json({ defaultSoilType: 2002, anomalies: {} }))
  await flushPromises()
  expect(tile.findComponent(MapPreview).exists()).toBe(false)

  intersect(true)
  await flushPromises()
  expect(tile.getComponent(MapPreview).props('map').soil.defaultSoilType).toBe(2002)
  expect(fetch).toHaveBeenCalledTimes(3)
  tile.unmount()
  expect(observers.has(frame)).toBe(false)
})

it('keeps unavailable slugs out of the viewer even when visible', async () => {
  const tile = mount(ScenarioPreviewTile, { props: { slug: 'missing' } })
  observers.get(tile.get('.frame').element)!(true)
  await nextTick()
  expect(tile.text()).toContain('Scenario unavailable.')
  expect(tile.findComponent(ScenarioPreview).exists()).toBe(false)
})

it('reserves ordinary scrolling for the grid and Alt + wheel for the camera', async () => {
  const tile = mount(ScenarioPreviewTile, {
    props,
    global: { stubs: { ScenarioPreview: { template: '<canvas />' } } }
  })
  observers.get(tile.get('.frame').element)!(true)
  await nextTick()
  const canvas = tile.get('canvas').element
  const zoom = vi.fn()
  canvas.addEventListener('wheel', zoom)
  const scroll = new WheelEvent('wheel', { bubbles: true, cancelable: true })
  canvas.dispatchEvent(scroll)
  expect(scroll.defaultPrevented).toBe(false)
  expect(zoom).not.toHaveBeenCalled()
  canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, altKey: true }))
  expect(zoom).toHaveBeenCalledOnce()
})
