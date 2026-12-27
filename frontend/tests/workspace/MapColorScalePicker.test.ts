import MapColorScalePicker from '@/components/workspace/plots/map/MapColorScalePicker.vue'
import { commonScale, type MapColorScale } from '@/lib/workspace/mapScales'
import vuetify from '@/plugins/vuetify'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'

enableAutoUnmount(afterEach)
afterEach(() => vi.unstubAllGlobals())

function mountPicker(modelValue: MapColorScale = commonScale) {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
  const wrapper = mount(MapColorScalePicker, {
    props: { modelValue, defaultRange: { min: 10, max: 50 } },
    global: { plugins: [vuetify] }
  })
  return wrapper
}

it('keeps one mode selected and applies custom bounds on blur', async () => {
  const wrapper = mountPicker()
  const buttons = wrapper.get('[aria-label="Colour scale"]').findAll('button')
  expect(buttons.map((button) => button.text())).toEqual([
    'Common to all maps',
    'Separate for each map',
    'Custom range'
  ])
  const [common, independent, custom] = buttons
  expect(common.attributes('aria-pressed')).toBe('true')
  await common.trigger('click')
  expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  await independent.trigger('click')
  expect(wrapper.emitted('update:modelValue')).toEqual([[{ mode: 'independent' }]])
  await wrapper.setProps({ modelValue: { mode: 'independent' } })
  expect(independent.attributes('aria-pressed')).toBe('true')
  await custom.trigger('click')
  const defaults = { mode: 'custom', min: 10, max: 50 } as const
  expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([defaults])
  await wrapper.setProps({ modelValue: defaults })
  expect(buttons.map((button) => button.attributes('aria-pressed'))).toEqual([
    'false',
    'false',
    'true'
  ])
  const [min, max] = wrapper.findAll<HTMLInputElement>('input[type="number"]')
  expect(min.element.value).toBe('10')
  expect(max.element.value).toBe('50')
  await min.trigger('blur')
  await min.setValue('-3.5')
  expect(wrapper.emitted('update:modelValue')).toHaveLength(2)
  await min.trigger('blur')
  expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([
    { mode: 'custom', min: -3.5, max: 50 }
  ])
})

it('keeps invalid drafts local until both bounds are valid', async () => {
  const wrapper = mountPicker({ mode: 'custom', min: 10, max: 50 })
  const [min, max] = wrapper.findAll('input[type="number"]')
  await min.setValue('')
  await min.trigger('blur')
  expect(wrapper.find('[role="alert"]').exists()).toBe(true)
  await min.setValue('55')
  await min.trigger('blur')
  expect(wrapper.find('[role="alert"]').exists()).toBe(true)
  expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  await max.setValue('60')
  await max.trigger('blur')
  expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  expect(wrapper.emitted('update:modelValue')).toEqual([[{ mode: 'custom', min: 55, max: 60 }]])
})

it('retains drafts across unrelated changes and restores committed values on import', async () => {
  const scale = { mode: 'custom', min: 0, max: 36 } as const
  const wrapper = mountPicker(scale)
  const min = wrapper.get<HTMLInputElement>('input[type="number"]')
  await min.setValue('5')
  await wrapper.setProps({ modelValue: { ...scale } })
  expect(min.element.value).toBe('5')
  await wrapper.setProps({ modelValue: { ...scale, min: 12 } })
  expect(min.element.value).toBe('12')
  await wrapper.setProps({ modelValue: commonScale })
  expect(wrapper.find('input[type="number"]').exists()).toBe(false)
  expect(wrapper.emitted('update:modelValue')).toBeUndefined()
})
