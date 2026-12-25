import { createPreviewCamera, SharedOrbitControls } from '@/lib/3d/sharedOrbitControls'
import { expect, it, vi } from 'vitest'

function createCanvas() {
  const canvas = document.createElement('canvas')
  // jsdom has no layout or pointer capture.
  Object.defineProperty(canvas, 'clientHeight', { value: 320 })
  canvas.setPointerCapture = vi.fn()
  canvas.releasePointerCapture = vi.fn()
  return canvas
}

function drag(canvas: HTMLCanvasElement, button: number) {
  canvas.dispatchEvent(new MouseEvent('pointerdown', { button }))
  canvas.dispatchEvent(new MouseEvent('pointermove', { button, clientX: 40, clientY: 20 }))
}

it('advances damping once per frame across previews and cancels it on reset', () => {
  const controls = new SharedOrbitControls()
  const first = createPreviewCamera()
  const second = createPreviewCamera()
  second.aspect = 2
  controls.updateCamera(first, 0)
  const initial = first.position.clone()

  const canvas = createCanvas()
  controls.activate(canvas)
  drag(canvas, 0)
  canvas.dispatchEvent(new MouseEvent('pointerup'))
  controls.updateCamera(first, 1)
  controls.updateCamera(second, 1)
  expect(first.position).not.toEqual(initial)
  expect(second.position).toEqual(first.position)
  expect(second.quaternion.equals(first.quaternion)).toBe(true)
  expect(second.aspect).toBe(2)

  controls.updateCamera(first, 2)
  expect(first.position).not.toEqual(second.position)
  controls.reset()
  controls.updateCamera(first, 3)
  controls.updateCamera(second, 4)
  expect(first.position).toEqual(initial)
  expect(second.position).toEqual(initial)
})

it('transfers input between canvases only after the current gesture ends', () => {
  const controls = new SharedOrbitControls()
  const first = createCanvas()
  const second = createCanvas()
  controls.activate(first)
  drag(first, 0)
  controls.activate(second)
  first.dispatchEvent(new MouseEvent('pointerup'))
  expect(first.releasePointerCapture).toHaveBeenCalledOnce()

  controls.activate(second)
  const oldWheel = new WheelEvent('wheel', { deltaY: 100, cancelable: true })
  first.dispatchEvent(oldWheel)
  expect(oldWheel.defaultPrevented).toBe(false)
  const newWheel = new WheelEvent('wheel', { deltaY: 100, cancelable: true })
  second.dispatchEvent(newWheel)
  expect(newWheel.defaultPrevented).toBe(true)
  controls.detach(second)
})

it('preserves a pan when the active tile unmounts mid-drag and routes zoom to the next tile', () => {
  const controls = new SharedOrbitControls()
  const first = createCanvas()
  const second = createCanvas()
  const camera = createPreviewCamera()
  controls.updateCamera(camera, 0)
  const initial = camera.position.clone()

  controls.activate(first)
  drag(first, 2)
  controls.updateCamera(camera, 1)
  const panned = camera.position.clone()
  expect(panned).not.toEqual(initial)
  controls.detach(first)
  controls.activate(second)
  controls.updateCamera(camera, 2)
  expect(camera.position.distanceTo(panned)).toBeLessThan(1e-8)

  const zoom = new WheelEvent('wheel', { deltaY: 100, cancelable: true })
  second.dispatchEvent(zoom)
  expect(zoom.defaultPrevented).toBe(true)
  controls.updateCamera(camera, 3)
  expect(camera.position.distanceTo(panned)).toBeGreaterThan(1)
  controls.detach(second)
})
