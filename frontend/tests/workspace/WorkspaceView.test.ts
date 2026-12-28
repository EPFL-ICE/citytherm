import PlanePicker from '@/components/workspace/PlanePicker.vue'
import ScenarioPicker from '@/components/workspace/ScenarioPicker.vue'
import TimePicker from '@/components/workspace/TimePicker.vue'
import TimeSeriesPointPicker from '@/components/workspace/TimeSeriesPointPicker.vue'
import WorkspacePlots from '@/components/workspace/WorkspacePlots.vue'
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
  initialUrl = '/workspace/view',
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
    '/simulation/scenarios/S0/timeSeriesPoints.json': points,
    '/simulation/scenarios/S3_3/timeSeriesPoints.json': points,
    ...overrides
  }
  const fetchMock = vi.fn(async (path: string) => Response.json(await responses[path]))
  vi.stubGlobal('fetch', fetchMock)

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: {} },
      { path: '/workspace', name: 'workspace-home', component: {} },
      { path: '/workspace/view', name: 'workspace', component: WorkspaceView }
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

  return { wrapper, router, selectPlot, expectQuery, expectTimeDisabled, fetchMock }
}

it.each(['/workspace/view', '/workspace/view?scenario=S3_3&reference=S0'])(
  'defaults to the S0 air temperature map at %s',
  async (initialUrl) => {
    const { wrapper, expectQuery } = await mountWorkspace({ initialUrl })
    await expectQuery({
      plotType: 'map',
      scenarios: 'S0',
      plane: human.p,
      time: 'time_12',
      variables: 'T'
    })
    expect(wrapper.get('a[href="/workspace"]').text()).toBe('Home')
    expect(wrapper.getComponent(PlanePicker).text()).toContain('Location')
    expect(wrapper.getComponent(ScenarioPicker).text()).toContain('Scenario(s)')
    expect(
      wrapper.getComponent(ScenarioPicker).getComponent({ name: 'VSelect' }).props('menu')
    ).toBe(false)
  }
)

it('toggles the selectors without remounting the plot or losing the current selection', async () => {
  const { wrapper, router } = await mountWorkspace({
    initialUrl: '/workspace/view?plotType=map&scenarios=S3_3&variables=T&mapScales=T:custom:18:36'
  })
  const url = router.currentRoute.value.fullPath
  const plots = wrapper.getComponent(WorkspacePlots).vm
  const toggle = wrapper.get('header button[aria-label="Toggle plot selectors"]')
  const drawer = wrapper.get('aside')
  const group = wrapper.get('button[aria-label="Toggle Atmosphere"]')
  await group.trigger('click')
  const expanded = group.attributes('aria-expanded')

  expect(wrapper.get('header h1').text()).toBe('CityTherm')
  expect(toggle.attributes('aria-controls')).toBe(drawer.attributes('id'))
  expect(toggle.attributes('aria-expanded')).toBe('true')
  await toggle.trigger('click')
  expect(toggle.attributes('aria-expanded')).toBe('false')
  expect(drawer.attributes('inert')).toBeDefined()
  expect(wrapper.get('header a[href="/workspace"]').text()).toBe('Home')
  expect(wrapper.findAll('a[href="/workspace"]')).toHaveLength(1)

  await toggle.trigger('click')
  await flushPromises()
  expect(toggle.attributes('aria-expanded')).toBe('true')
  expect(drawer.attributes('inert')).toBeUndefined()
  expect(wrapper.get('button[aria-label="Toggle Atmosphere"]').attributes('aria-expanded')).toBe(
    expanded
  )
  expect(wrapper.getComponent(WorkspacePlots).vm).toBe(plots)
  expect(router.currentRoute.value.fullPath).toBe(url)
})

it('opens the scenario menu once and leaves the picker flag out of shared links', async () => {
  vi.stubGlobal('visualViewport', new EventTarget())
  const { wrapper, router } = await mountWorkspace({
    initialUrl: '/workspace/view?plotType=map&scenarios=S0&pickScenarios=1'
  })
  const select = wrapper.getComponent(ScenarioPicker).getComponent({ name: 'VSelect' })
  expect(select.props('menu')).toBe(true)
  expect(router.currentRoute.value.query.pickScenarios).toBeUndefined()
  select.vm.$emit('update:menu', false)
  await flushPromises()
  const toggle = wrapper.get('header button')
  await toggle.trigger('click')
  await toggle.trigger('click')
  expect(wrapper.getComponent(ScenarioPicker).getComponent({ name: 'VSelect' }).props('menu')).toBe(
    false
  )
})

it('opens the depth profile with soil temperature when variables are omitted', async () => {
  const { expectQuery } = await mountWorkspace({
    initialUrl: '/workspace/view?plotType=depthProfile&scenario=S0&point=underground'
  })
  await expectQuery({
    plotType: 'depthProfile',
    scenario: 'S0',
    point: underground.s,
    variables: 'SoilTemp'
  })
})

it('restores a difference map and keeps workspace changes in one history entry', async () => {
  let resolveCatalog!: (data: typeof catalogData) => void
  const catalog = new Promise((resolve) => {
    resolveCatalog = resolve
  })
  const { router, wrapper, selectPlot, expectQuery } = await mountWorkspace({
    initialUrl:
      '/workspace/view?plotType=differenceMap&scenario=S0&reference=custom&plane=horizontal_underground' +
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
  expect(wrapper.find('[aria-label="Loading variables"]').exists()).toBe(true)
  expect(wrapper.find('.checkbox-tree-item').exists()).toBe(false)

  resolveCatalog(catalogData)
  await expectQuery({ ...initial, variables: 'SoilTemp' })
  expect(wrapper.find('[aria-label="Loading variables"]').exists()).toBe(false)
  expect(wrapper.find('.checkbox-tree-item').exists()).toBe(true)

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

it('restores scales after a delayed catalog and shares only active overrides in variable order', async () => {
  let resolveCatalog!: (data: typeof catalogData) => void
  const catalog = new Promise((resolve) => {
    resolveCatalog = resolve
  })
  const { wrapper, router, expectQuery } = await mountWorkspace({
    initialUrl:
      '/workspace/view?plotType=map&variables=T;PET&mapScales=PET:independent;T:custom:18:36',
    overrides: { '/simulation/variablesAttributes.json': catalog }
  })
  const selection = { plotType: 'map', scenarios: 'S0', plane: human.p, time: 'time_12' }
  await expectQuery(selection)
  resolveCatalog(catalogData)
  await expectQuery({
    ...selection,
    variables: 'T;PET',
    mapScales: 'T:custom:18:36;PET:independent'
  })

  const plots = wrapper.getComponent(WorkspacePlots)
  const workspace = plots.props('workspace')
  plots.vm.$emit('update:mapScales', {
    ...workspace.mapScales,
    T: { mode: 'custom', min: -2, max: 4 }
  })
  workspace.variables = ['T']
  await expectQuery({ ...selection, variables: 'T', mapScales: 'T:custom:-2:4' })
  const reopened = await mountWorkspace({ initialUrl: router.currentRoute.value.fullPath })
  expect(reopened.wrapper.getComponent(WorkspacePlots).props('workspace').mapScales).toEqual({
    T: { mode: 'custom', min: -2, max: 4 }
  })
})

it('restores ordered map selections and ignores invalid fields individually', async () => {
  const { expectQuery } = await mountWorkspace({
    initialUrl:
      '/workspace/view?plotType=map&scenarios=S0;S3_3&variables=PET;T&plane=constructor&time=time_24'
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
    initialUrl: '/workspace/view?plotType=unknown&scenarios=S3_3&time=time_1&time=time_2&variables'
  })
  await expectQuery({
    plotType: 'map',
    scenarios: 'S3_3',
    plane: human.p,
    time: 'time_12',
    variables: 'T'
  })
})

it('preserves an explicitly empty scenario list', async () => {
  const { expectQuery, wrapper } = await mountWorkspace({
    initialUrl: '/workspace/view?plotType=map&scenarios='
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
      '/workspace/view?plotType=depthProfile&scenario=S3_3&point=leeward&variables=&time=time_4'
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
    initialUrl: '/workspace/view?plotType=timeSeries&scenarios=S3_3&point=deep&variables=SoilTemp',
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
    overrides: { '/simulation/scenarios/S0/timeSeriesPoints.json': pending }
  })

  await selectPlot('Time series')
  const selection = { plotType: 'timeSeries', scenarios: 'S0' }
  await expectQuery(selection)

  resolvePoints(points)
  await expectQuery({ ...selection, point: human.s, variables: 'T' })

  await selectPlot('Depth profile')
  await expectQuery({
    plotType: 'depthProfile',
    scenario: 'S0',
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
  const { wrapper, selectPlot, expectTimeDisabled, fetchMock } = await mountWorkspace({
    initialUrl: '/workspace/view?plotType=differenceMap&scenario=S3_3&reference=S0&variables=T;PET'
  })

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
  expect(wrapper.getComponent(TimeSeriesPointPicker).text()).toContain('Location')

  await selectPlot('Map')
  expectTimeDisabled(false)
  expect(wrapper.find('input[value="T"]:checked').exists()).toBe(true)
  expect(wrapper.find('input[value="PET"]:checked').exists()).toBe(true)
  await wrapper.get('input[value="PET"]').setValue(false)
  expect(wrapper.find('input[value="PET"]:checked').exists()).toBe(false)
  expect(fetchMock.mock.calls.map(([path]) => path).sort()).toEqual(
    [
      '/simulation/scenarios/scenarios.json',
      '/simulation/variablesAttributes.json',
      '/simulation/scenarios/S3_3/timeSeriesPoints.json'
    ].sort()
  )
})

function swOverrides() {
  const air = { ...catalogData.variables.T, category_slug: 'sw_radiation', units: 'W/m²' }
  const ground = { ...air, group: 'surface_level', available_at: [0.2] }
  return {
    '/simulation/variablesAttributes.json': {
      categories: {
        sw_radiation: {
          name: 'SW radiation',
          variables: ['QSWDir', 'QSWDiff', 'QSWDirHor', 'QSWDiffHor']
        },
        atmospheric: catalogData.categories.atmospheric
      },
      variables: {
        T: catalogData.variables.T,
        QSWDir: { ...air, long_name: 'Direct SW radiation' },
        QSWDiff: { ...air, long_name: 'Diffuse SW radiation' },
        QSWDirHor: { ...ground, long_name: 'Direct SW radiation, ground' },
        QSWDiffHor: { ...ground, long_name: 'Diffuse SW radiation, ground' }
      }
    },
    '/simulation/scenarios/S0/timeSeriesPoints.json': ['windward', 'leeward'].flatMap((side) => [
      {
        ...human,
        s: `urban_canyon_${side}_ground`,
        c: [118, 100, 0.2],
        p: 'horizontal_ground',
        v: ['T', 'QSWDirHor', 'QSWDiffHor']
      },
      { ...human, s: `urban_canyon_${side}_human_height`, v: ['T', 'QSWDir', 'QSWDiff'] }
    ])
  }
}

it('selects one ground SW variable from a map without preloading points', async () => {
  const { wrapper, router, expectQuery, fetchMock } = await mountWorkspace({
    initialUrl: '/workspace/view?plotType=map&scenarios=S0&plane=horizontal_ground&variables=',
    overrides: swOverrides()
  })

  await wrapper.get('button[aria-label="Toggle SW radiation"]').trigger('click')
  const group = wrapper.get('.checkbox-tree-item')
  expect(group.findAll('.disabled-reason')).toHaveLength(2)
  for (const slug of ['QSWDirHor', 'QSWDiffHor']) {
    const checkbox = group.get(`input[value="${slug}"]`)
    expect(checkbox.element).toHaveProperty('disabled', true)
    const note = group.get(`[id="${checkbox.attributes('aria-describedby')}"]`)
    expect(note.text()).toBe('In Time series, choose a 0.2 m canyon point.')
    expect(note.find('button').exists()).toBe(true)
  }

  await group.get('input').setValue(true)
  await expect.poll(() => router.currentRoute.value.query.variables).toBe('QSWDir;QSWDiff')
  expect(group.get('input[value="QSWDir"]').element).toHaveProperty('checked', true)
  expect(fetchMock).toHaveBeenCalledTimes(2)
  await group.get('button[aria-label*="Select Diffuse SW radiation, ground"]').trigger('click')
  await expectQuery({
    plotType: 'timeSeries',
    scenarios: 'S0',
    point: 'urban_canyon_windward_ground',
    variables: 'QSWDiffHor'
  })
  expect(group.get('input[value="QSWDirHor"]').element).toHaveProperty('checked', false)
})

it('keeps the canyon side and compatible selections when switching SW measurements', async () => {
  const { wrapper, expectQuery } = await mountWorkspace({
    initialUrl:
      '/workspace/view?plotType=timeSeries&scenarios=S0;S3_3&point=urban_canyon_leeward_ground&variables=T;QSWDiffHor',
    overrides: swOverrides()
  })
  await wrapper.get('button[aria-label="Toggle SW radiation"]').trigger('click')
  await wrapper.get('button[aria-label*="Select Direct SW radiation"]').trigger('click')
  await expectQuery({
    plotType: 'timeSeries',
    scenarios: 'S0;S3_3',
    point: 'urban_canyon_leeward_human_height',
    variables: 'T;QSWDir'
  })
  await wrapper.get('button[aria-label*="Select Diffuse SW radiation, ground"]').trigger('click')
  await expectQuery({
    plotType: 'timeSeries',
    scenarios: 'S0;S3_3',
    point: 'urban_canyon_leeward_ground',
    variables: 'T;QSWDiffHor'
  })
})

it('selects all comfort variables on a multi-scenario map without requesting points', async () => {
  const { wrapper, router, expectQuery, fetchMock } = await mountWorkspace({
    initialUrl:
      '/workspace/view?plotType=map&scenarios=S3_3;S0&plane=horizontal_ground&time=time_7&variables=T',
    overrides: {
      '/simulation/variablesAttributes.json': {
        categories: {
          ...catalogData.categories,
          comfort: { name: 'Thermal comfort', variables: ['UTCI', 'PET'] }
        },
        variables: {
          ...catalogData.variables,
          UTCI: { ...catalogData.variables.PET, long_name: 'UTCI' }
        }
      }
    }
  })
  const expected = {
    plotType: 'map',
    scenarios: 'S3_3;S0',
    plane: human.p,
    time: 'time_7',
    variables: 'T;UTCI;PET'
  }
  await wrapper.get('button[aria-label$="Select Thermal comfort"]').trigger('click')
  await expectQuery(expected)
  expect(wrapper.get('input[value="PET"]').element).toHaveProperty('checked', true)
  expect(wrapper.get('input[value="UTCI"]').element).toHaveProperty('checked', true)
  expect(fetchMock).toHaveBeenCalledTimes(2)
  router.back()
  await expect.poll(() => router.currentRoute.value.path).toBe('/')
})

it('keeps both Difference map scenarios when selecting Roof surface and reopening the plot', async () => {
  const overrides = {
    '/simulation/variablesAttributes.json': {
      categories: {
        ...catalogData.categories,
        roof: { name: 'Roof surface', variables: ['roofTemp'] }
      },
      variables: {
        ...catalogData.variables,
        roofTemp: {
          ...catalogData.variables.T,
          category_slug: 'roof',
          group: 'building_data',
          available_at: [16]
        }
      }
    },
    '/simulation/scenarios/S3_3/timeSeriesPoints.json': [
      ...points,
      { s: 'building_roof', n: 'Building roof', c: [0, 0, 16], p: null, v: ['roofTemp'], d: [] }
    ]
  }
  const { wrapper, router, expectQuery, fetchMock } = await mountWorkspace({
    initialUrl: '/workspace/view?plotType=differenceMap&scenario=S3_3&reference=S0&variables=T',
    overrides
  })
  expect(fetchMock).toHaveBeenCalledTimes(2)
  await wrapper.get('button[aria-label$="Select Roof surface"]').trigger('click')
  const expected = {
    plotType: 'timeSeries',
    scenarios: 'S3_3;S0',
    point: 'building_roof',
    variables: 'roofTemp'
  }
  await expectQuery(expected)
  expect(fetchMock).toHaveBeenCalledTimes(3)
  const reopened = await mountWorkspace({
    initialUrl: router.currentRoute.value.fullPath,
    overrides
  })
  await reopened.expectQuery(expected)
})

it.each(['timeSeries', 'depthProfile'])('keeps the leeward side from %s', async (plotType) => {
  const source =
    plotType === 'depthProfile'
      ? { ...leeward, s: 'urban_canyon_leeward_underground' }
      : { ...human, s: 'building_facade_leeward', p: null, v: [] }
  const target = 'urban_canyon_leeward_ground'
  const { wrapper, expectQuery } = await mountWorkspace({
    initialUrl: `/workspace/view?plotType=${plotType}&point=${source.s}&variables=`,
    overrides: {
      '/simulation/scenarios/S0/timeSeriesPoints.json': [
        underground,
        source,
        { ...human, s: target, c: [100, 118, 0.2], v: ['T'] }
      ]
    }
  })
  await wrapper.get('button[aria-label$="Select Atmosphere"]').trigger('click')
  await expectQuery({ plotType: 'timeSeries', scenarios: 'S0', point: target, variables: 'T' })
})

it('shows one depth profile per XY position and explains collapsed variable groups', async () => {
  const { wrapper, selectPlot } = await mountWorkspace()
  const soilNote = 'Use an underground map or Depth profile.'
  expect(wrapper.text()).toContain(soilNote)
  expect(wrapper.get('input[value="T"]').element).toHaveProperty('checked', true)
  await selectPlot('Depth profile')

  const pointSelect = wrapper.getComponent(TimeSeriesPointPicker).getComponent({ name: 'VSelect' })
  expect(pointSelect.props('items')).toMatchObject([
    { value: 'underground', title: 'Windward', props: { subtitle: 'Soil temperature' } },
    { value: 'leeward', title: 'Leeward', props: { subtitle: 'Soil temperature' } }
  ])
  expect(wrapper.text()).not.toContain(soilNote)
  expect(wrapper.find('input[value="T"]').exists()).toBe(false)
  expect(wrapper.find('input[value="PET"]').exists()).toBe(false)
  const toggle = wrapper.get('button[aria-label="Toggle Thermal comfort"]')
  expect(toggle.attributes('aria-expanded')).toBe('false')
  expect(toggle.element).toHaveProperty('disabled', true)
  const comfort = wrapper
    .findAll('.checkbox-tree-item')
    .find((group) => group.text().includes('Thermal comfort'))!
  const checkbox = comfort.get('input')
  expect(checkbox.element.disabled).toBe(true)
  const note = comfort.get(`[id="${checkbox.attributes('aria-describedby')}"]`)
  expect(note.text()).toContain('Pedestrian height (1.4 m)')
  expect(note.text()).toContain('In Time series, choose a 1.4 m canyon point.')

  await selectPlot('Map')
  expect(wrapper.text()).not.toContain(note.text())
  expect(wrapper.get('input[value="T"]').element).toHaveProperty('checked', true)
})

it('shows a catalog error in place of the variable picker', async () => {
  const { wrapper } = await mountWorkspace({
    overrides: { '/simulation/variablesAttributes.json': undefined }
  })
  expect(wrapper.text()).toContain('Could not load variables.')
  expect(wrapper.find('[aria-label="Loading variables"]').exists()).toBe(false)
  expect(wrapper.find('.checkbox-tree-item').exists()).toBe(false)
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
    .toBe('/workspace/view?plotType=map&scenarios=')
  expectTimeDisabled(true)
  expect(wrapper.getComponent(PlanePicker).get('input').element.disabled).toBe(true)
  expect(wrapper.get('button[aria-label="Toggle Atmosphere"]').element).toHaveProperty(
    'disabled',
    true
  )
  expect(wrapper.text()).toContain('Select a scenario')
  expect(wrapper.find('.disabled-reason button').exists()).toBe(false)
  expect(wrapper.text()).not.toContain('Use an underground map')

  await selectPlot('Time series')
  expectTimeDisabled(true)
  expect(wrapper.getComponent(TimeSeriesPointPicker).get('input').element.disabled).toBe(true)
})

it('restores depth settings from a shared link and removes them on reset', async () => {
  const selection = {
    plotType: 'depthProfile',
    scenario: 'S3_3',
    point: underground.s,
    variables: 'SoilTemp'
  }
  const { wrapper, router, expectQuery } = await mountWorkspace({
    initialUrl:
      '/workspace/view?plotType=depthProfile&scenario=S3_3&depthSettings=SoilTemp:2m:infer'
  })
  await expectQuery({ ...selection, depthSettings: 'SoilTemp:2m:infer' })
  const plots = wrapper.getComponent(WorkspacePlots)
  expect(plots.props('workspace').depthSettings).toEqual({
    SoilTemp: { cutAt2m: true, inferMinMax: true }
  })

  const changed = { SoilTemp: { cutAt2m: false, inferMinMax: true } }
  plots.vm.$emit('update:depthSettings', changed)
  await expectQuery({ ...selection, depthSettings: 'SoilTemp:full:infer' })

  const reopened = await mountWorkspace({ initialUrl: router.currentRoute.value.fullPath })
  const restored = reopened.wrapper.getComponent(WorkspacePlots)
  expect(restored.props('workspace').depthSettings).toEqual(changed)
  restored.vm.$emit('update:depthSettings', { SoilTemp: { cutAt2m: true, inferMinMax: false } })
  await reopened.expectQuery(selection)
})
