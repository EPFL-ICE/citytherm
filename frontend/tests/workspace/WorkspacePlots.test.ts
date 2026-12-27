import DepthChart from '@/components/charts/DepthChart.vue'
import LineChart from '@/components/charts/LineChart.vue'
import MatrixHeatmap from '@/components/charts/MatrixHeatmap.vue'
import WorkspacePlots from '@/components/workspace/WorkspacePlots.vue'
import DepthProfilePlotCollection from '@/components/workspace/plots/depthProfile/DepthProfilePlotCollection.vue'
import DifferenceMapPlotCollection from '@/components/workspace/plots/differenceMap/DifferenceMapPlotCollection.vue'
import MapColorScalePicker from '@/components/workspace/plots/map/MapColorScalePicker.vue'
import MapPlot from '@/components/workspace/plots/map/MapPlot.vue'
import MapPlotCollection from '@/components/workspace/plots/map/MapPlotCollection.vue'
import TimeSeriesPlot from '@/components/workspace/plots/timeSeries/TimeSeriesPlot.vue'
import TimeSeriesPlotCollection from '@/components/workspace/plots/timeSeries/TimeSeriesPlotCollection.vue'
import { useWorkspace, type Workspace } from '@/composables/useWorkspace'
import { differenceColormap, simulationVariablesConfig } from '@/config/simulationVariablesConfig'
import type { PlaneResult, TimeSeriesResult } from '@/lib/workspace/results'
import vuetify from '@/plugins/vuetify'
import { PiniaColada } from '@pinia/colada'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { catalogData, points } from './fixtures'

enableAutoUnmount(afterEach)
afterEach(() => vi.unstubAllGlobals())

const root = '/simulation/scenarios'
const plane = 'horizontal_human_height.json'
const scenarios = {
  S3_3: { slug: 'S3_3', id: 'S3.3', name: 'Grass Cover' },
  S0: { slug: 'S0', id: 'S0', name: 'Baseline' },
  S4_1: { slug: 'S4_1', id: 'S4.1', name: 'Third scenario' }
}
const { T, SoilTemp } = catalogData.variables

async function mountPlots(
  responses: Record<string, unknown>,
  configure?: (workspace: Workspace) => void,
  variables: typeof catalogData.variables = { T, SoilTemp }
) {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
  const requests: string[] = []
  vi.stubGlobal('fetch', async (path: string, options: RequestInit) => {
    if (path === `${root}/scenarios.json`) {
      return Response.json((await responses[path]) ?? { scenarios })
    }
    if (path === '/simulation/variablesAttributes.json') {
      return Response.json({ ...catalogData, variables })
    }
    if (path.endsWith('/timeSeriesPoints.json')) return Response.json(points)
    expect(options.signal).toBeUndefined()
    requests.push(path)
    return path in responses
      ? Response.json(await responses[path])
      : new Response(null, { status: 404 })
  })

  let workspace!: Workspace
  const wrapper = mount(
    {
      setup() {
        workspace = useWorkspace()
        workspace.importState({
          plotType: 'differenceMap',
          scenario: 'S3_3',
          reference: 'S0',
          variables: ['T', 'PET']
        })
        configure?.(workspace)
        return () =>
          h(WorkspacePlots, {
            workspace,
            'onUpdate:mapScales': (scales) => {
              workspace.mapScales = scales
            },
            'onUpdate:depthSettings': (settings) => {
              workspace.depthSettings = settings
            }
          })
      }
    },
    {
      global: {
        plugins: [createPinia(), PiniaColada, vuetify],
        stubs: { MatrixHeatmap: true, LineChart: true, DepthChart: true, VSwitch: true }
      }
    }
  )
  await flushPromises()
  return { wrapper, workspace, requests }
}

it.each([
  ['time_0', '00:00'],
  ['time_13', '13:00'],
  ['time_23', '23:00']
])('loads both sides of a difference map at %s', async (time, label) => {
  const scenario = `${root}/S3_3/T/${time}/${plane}`
  const reference = `${root}/S0/T/${time}/${plane}`
  const { wrapper, requests } = await mountPlots(
    {
      [scenario]: { data: [[9]] },
      [reference]: { data: [[3]] }
    },
    (workspace) => {
      workspace.time = time
    }
  )

  expect(requests.sort()).toEqual([reference, scenario])
  expect(wrapper.get('h2').text()).toContain(label)
  expect(wrapper.getComponent(MatrixHeatmap).props('data')[0].value[2]).toBe(6)
})

it('uses one diverging palette for differences and restores variable palettes on ordinary maps', async () => {
  const { wrapper, workspace } = await mountPlots(
    {
      [`${root}/S3_3/T/time_12/${plane}`]: { data: [[1, 2, 3, null]] },
      [`${root}/S0/T/time_12/${plane}`]: { data: [[2, 2, 2, 2]] },
      [`${root}/S3_3/PET/time_12/${plane}`]: { data: [[4, 8]] },
      [`${root}/S0/PET/time_12/${plane}`]: { data: [[2, 5]] }
    },
    undefined,
    catalogData.variables
  )

  const differences = wrapper.findAllComponents(MatrixHeatmap)
  expect(differences.map((chart) => chart.props('colormap'))).toEqual([
    differenceColormap,
    differenceColormap
  ])
  expect(differences.map((chart) => chart.props('overrideMinMax'))).toEqual([
    { min: -1, max: 1 },
    { min: -3, max: 3 }
  ])
  expect(differences[0].props('data').map(({ value }) => value[2])).toEqual([-1, 0, 1, null])

  workspace.plotType = 'map'
  await flushPromises()
  const maps = wrapper.findAllComponents(MatrixHeatmap)
  expect(maps.map((chart) => chart.props('colormap'))).toEqual([
    simulationVariablesConfig.T.heatmap.colormap,
    simulationVariablesConfig.default.heatmap.colormap
  ])
})

it('shares planes between maps and differences, and reloads only changed resource keys', async () => {
  const scenario = `${root}/S3_3/T/time_12/${plane}`
  const reference = `${root}/S0/T/time_12/${plane}`
  const later = `${root}/S3_3/T/time_16/${plane}`
  const { workspace, wrapper, requests } = await mountPlots({
    [scenario]: { data: [[9], [2]] },
    [reference]: { data: [[3], [6]] },
    [later]: { data: [[10], [11]] }
  })

  expect(wrapper.get('h2').text()).toBe(
    'Difference map · S3.3 minus S0 · Horizontal - Pedestrian height (1.4 m) · 12:00 · Air temperature'
  )
  expect(wrapper.findComponent(DifferenceMapPlotCollection).exists()).toBe(true)
  const difference = wrapper.getComponent(MatrixHeatmap)
  expect(difference.props('data').map(({ value }) => value)).toEqual([
    [1, 0, 6],
    [0, 0, -4]
  ])
  expect(difference.props('overrideMinMax')).toEqual({ min: -6, max: 6 })

  workspace.plotType = 'map'
  workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3', 'S0'] }
  await flushPromises()
  expect(wrapper.get('h2').text()).toBe(
    'Map · S3.3, S0 · Horizontal - Pedestrian height (1.4 m) · 12:00 · Air temperature'
  )
  expect(wrapper.findComponent(MapPlotCollection).exists()).toBe(true)
  expect(wrapper.get('h3').text()).toBe('Air temperature (°C)')
  expect(wrapper.findComponent(DifferenceMapPlotCollection).exists()).toBe(false)
  expect(wrapper.findAll('h4').map((heading) => heading.text())).toEqual([
    'S3.3 — Grass Cover',
    'S0 — Baseline'
  ])
  const maps = wrapper.findAllComponents(MatrixHeatmap)
  expect(maps).toHaveLength(2)
  for (const map of maps) expect(map.props('overrideMinMax')).toEqual({ min: 2, max: 9 })

  workspace.plotType = 'differenceMap'
  workspace.scenarios = { mode: 'compareToReference', scenario: 'S0', reference: 'S3_3' }
  await flushPromises()
  expect(wrapper.get('h2').text()).toBe(
    'Difference map · S0 minus S3.3 · Horizontal - Pedestrian height (1.4 m) · 12:00 · Air temperature'
  )
  expect(wrapper.getComponent(MatrixHeatmap).props('data')[0].value[2]).toBe(-6)
  expect(wrapper.getComponent(MatrixHeatmap).props('overrideMinMax')).toEqual({ min: -6, max: 6 })
  expect(wrapper.getComponent(MatrixHeatmap).props('colormap')).toEqual(differenceColormap)
  expect(requests.sort()).toEqual([reference, scenario])

  workspace.plotType = 'map'
  workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3', 'S0'] }
  await flushPromises()
  const collection = wrapper.getComponent(MapPlotCollection).element
  workspace.time = 'time_16'
  await flushPromises()
  expect(wrapper.getComponent(MapPlotCollection).element).toBe(collection)
  expect(wrapper.get('h2').text()).toContain('16:00')
  expect(requests.sort()).toEqual([reference, `${root}/S0/T/time_16/${plane}`, scenario, later])
  expect(wrapper.text()).toContain('Could not load map.')
  expect(wrapper.findAllComponents(MatrixHeatmap)).toHaveLength(1)
  expect(wrapper.getComponent(MatrixHeatmap).props('overrideMinMax')).toEqual({ min: 10, max: 11 })
})

it.each([
  { data: [], limit: 1 },
  { data: [[null]], limit: 1 },
  { data: [[0]], limit: 0.1 },
  { data: [[3, 3]], limit: 3.1 }
])('uses a symmetric difference scale for $data', async ({ data, limit }) => {
  const { wrapper } = await mountPlots({
    [`${root}/S3_3/T/time_12/${plane}`]: { data },
    [`${root}/S0/T/time_12/${plane}`]: { data: [[0, 0]] }
  })
  expect(wrapper.getComponent(MatrixHeatmap).props('overrideMinMax')).toEqual({
    min: -limit,
    max: limit
  })
})

it('keeps cached time series when scenarios change and renders depth separately', async () => {
  const a = `${root}/S3_3/T/timeSeries/human.json`
  const b = `${root}/S0/T/timeSeries/human.json`
  const depth = `${root}/S3_3/SoilTemp/depthSeries/underground.json`
  const { workspace, wrapper, requests } = await mountPlots(
    {
      [a]: { data: [{ t: '12:00:00', v: 22 }] },
      [b]: { data: [{ t: '12:00:00', v: 20 }] },
      [depth]: { depths_m: [0.25], data: [{ t: '2025-07-01 12:00:00', v: [18] }] }
    },
    (ws) => {
      ws.plotType = 'timeSeries'
    }
  )

  expect(wrapper.get('h2').text()).toBe('Time series · S3.3 · Windward (1.4m) · Air temperature')
  expect(wrapper.findComponent(TimeSeriesPlotCollection).exists()).toBe(true)
  expect(wrapper.getComponent(LineChart).props('series')).toEqual([{ name: 'S3.3', data: [22] }])
  workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3', 'S0'] }
  await flushPromises()
  expect(wrapper.getComponent(LineChart).props('series')).toEqual([
    { name: 'S3.3', data: [22] },
    { name: 'S0', data: [20] }
  ])
  workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3'] }
  await flushPromises()
  expect(wrapper.getComponent(LineChart).props('series')).toHaveLength(1)
  expect(requests).toEqual([a, b])

  workspace.plotType = 'depthProfile'
  await flushPromises()
  expect(wrapper.get('h2').text()).toBe('Depth profile · S3.3 · Windward')
  expect(wrapper.findComponent(TimeSeriesPlotCollection).exists()).toBe(false)
  expect(wrapper.findComponent(LineChart).exists()).toBe(false)
  expect(wrapper.text()).toContain('Select at least one variable')
  workspace.variables = ['SoilTemp']
  await flushPromises()
  expect(wrapper.get('h2').text()).toBe('Depth profile · S3.3 · Windward · Soil temperature')
  expect(wrapper.findComponent(DepthProfilePlotCollection).exists()).toBe(true)
  expect(wrapper.get('h3').text()).toBe('Soil temperature (°C)')
  expect(wrapper.getComponent(DepthChart).props('axisX').name).toBe('Soil temperature (°C)')
  expect(wrapper.find('v-switch-stub[label="Limit depth axis to 2 m"]').exists()).toBe(true)
  expect(wrapper.getComponent(DepthChart).props('series')).toEqual([
    { name: '12:00', data: [[18, 0.25]] }
  ])
  expect(requests).toEqual([a, b, depth])

  workspace.point = 'leeward'
  await flushPromises()
  expect(wrapper.get('h2').text()).toBe('Depth profile · S3.3 · Leeward · Soil temperature')
  expect(wrapper.text()).toContain('Could not load depth profile.')
  expect(wrapper.findComponent(DepthChart).exists()).toBe(false)
})

it('updates series names and errors when scenario metadata arrives without refetching', async () => {
  let resolveMetadata!: (data: { scenarios: typeof scenarios }) => void
  const metadata = new Promise((resolve) => {
    resolveMetadata = resolve
  })
  const temperature = `${root}/S3_3/T/timeSeries/human.json`
  const pet = `${root}/S3_3/PET/timeSeries/human.json`
  const { wrapper, requests } = await mountPlots(
    {
      [`${root}/scenarios.json`]: metadata,
      [temperature]: { data: [{ t: '12:00:00', v: 22 }] }
    },
    (ws) => {
      ws.plotType = 'timeSeries'
    },
    catalogData.variables
  )

  expect(wrapper.get('h2').text()).toBe('Time series')
  expect(wrapper.getComponent(LineChart).props('series')).toEqual([{ name: 'S3_3', data: [22] }])
  expect(wrapper.text()).toContain('Could not load time series for S3_3.')

  resolveMetadata({ scenarios })
  await flushPromises()
  expect(wrapper.get('h2').text()).toBe(
    'Time series · S3.3 · Windward (1.4m) · Air temperature, PET'
  )
  expect(wrapper.getComponent(LineChart).props('series')).toEqual([{ name: 'S3.3', data: [22] }])
  expect(wrapper.text()).toContain('Could not load time series for S3.3.')
  expect(requests).toEqual([temperature, pet])
})

it('adds, reorders and removes time series without refetching files', async () => {
  const a = `${root}/S0/T/timeSeries/human.json`
  const b = `${root}/S3_3/T/timeSeries/human.json`
  const { workspace, wrapper, requests } = await mountPlots(
    {
      [a]: { data: [{ t: '12:00:00', v: 20 }] },
      [b]: { data: [{ t: '12:00:00', v: 22 }] }
    },
    (ws) => {
      ws.plotType = 'timeSeries'
      ws.scenarios = { mode: 'multiple', scenarios: ['S0'] }
    }
  )
  const plotId = wrapper.getComponent(TimeSeriesPlot).vm.$.uid
  workspace.scenarios = { mode: 'multiple', scenarios: ['S0', 'S3_3'] }
  await flushPromises()
  expect(wrapper.getComponent(TimeSeriesPlot).vm.$.uid).toBe(plotId)
  expect(wrapper.getComponent(LineChart).props('series')).toEqual([
    { name: 'S0', data: [20] },
    { name: 'S3.3', data: [22] }
  ])
  workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3', 'S0'] }
  await flushPromises()
  expect(wrapper.getComponent(LineChart).props('series')).toEqual([
    { name: 'S3.3', data: [22] },
    { name: 'S0', data: [20] }
  ])
  workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3'] }
  await flushPromises()
  expect(wrapper.getComponent(LineChart).props('series')).toEqual([{ name: 'S3.3', data: [22] }])
  expect(requests).toEqual([a, b])
})

it('shares pending time series across selections and ignores late results', async () => {
  let resolveFirst!: (result: TimeSeriesResult) => void
  let resolveSecond!: (result: TimeSeriesResult) => void
  const a = `${root}/S3_3/T/timeSeries/human.json`
  const b = `${root}/S0/T/timeSeries/human.json`
  const { workspace, wrapper, requests } = await mountPlots(
    {
      [a]: new Promise<TimeSeriesResult>((resolve) => {
        resolveFirst = resolve
      }),
      [b]: new Promise<TimeSeriesResult>((resolve) => {
        resolveSecond = resolve
      })
    },
    (ws) => {
      ws.plotType = 'timeSeries'
      ws.scenarios = { mode: 'multiple', scenarios: ['S3_3', 'S0'] }
    }
  )

  expect(requests).toEqual([a, b])
  workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3'] }
  await flushPromises()
  expect(wrapper.find('[role="progressbar"]').exists()).toBe(true)
  resolveFirst({ data: [{ t: '12:00:00', v: 22 }] })
  await flushPromises()
  expect(wrapper.getComponent(LineChart).props('series')).toEqual([{ name: 'S3.3', data: [22] }])
  resolveSecond({ data: [{ t: '12:00:00', v: 20 }] })
  await flushPromises()
  expect(wrapper.getComponent(LineChart).props('series')).toEqual([{ name: 'S3.3', data: [22] }])
  expect(requests).toEqual([a, b])
})

it('names the failed scenario and retries only its file when the selection returns', async () => {
  const a = `${root}/S3_3/T/timeSeries/human.json`
  const b = `${root}/S0/T/timeSeries/human.json`
  const files: Record<string, TimeSeriesResult> = { [a]: { data: [{ t: '12:00:00', v: 22 }] } }
  const { workspace, wrapper, requests } = await mountPlots(files, (ws) => {
    ws.plotType = 'timeSeries'
    ws.scenarios = { mode: 'multiple', scenarios: ['S3_3', 'S0'] }
  })

  expect(wrapper.text()).toContain('Could not load time series for S0.')
  expect(wrapper.findComponent(LineChart).exists()).toBe(false)
  workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3'] }
  await flushPromises()
  expect(wrapper.getComponent(LineChart).props('series')).toEqual([{ name: 'S3.3', data: [22] }])
  files[b] = { data: [{ t: '13:00:00', v: 20 }] }
  workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3', 'S0'] }
  await flushPromises()
  expect(requests).toEqual([a, b, b])
  expect(wrapper.text()).toContain('No common time samples available.')
})

it('skips requests without a scenario and uses the exported mid-building underground filename', async () => {
  const path = `${root}/S3_3/SoilTemp/time_12/vertical_mid_canyon_underground_deep.json`
  const { workspace, wrapper, requests } = await mountPlots({ [path]: { data: [[1]] } }, (ws) => {
    ws.plotType = 'map'
    ws.scenarios = { mode: 'multiple', scenarios: [] }
  })
  expect(wrapper.get('h2').text()).toBe('Map')
  expect(wrapper.text()).toContain('Select at least one scenario')
  expect(requests).toEqual([])
  workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3'] }
  workspace.plane = 'vertical_mid_building_underground'
  workspace.variables = ['SoilTemp']
  await flushPromises()
  expect(requests).toEqual([path])
  expect(wrapper.getComponent(MatrixHeatmap).props('axisY').valuesOverride?.[2]).toBe(0.025)
})

it('applies scales per row without reloading and pads only constant results', async () => {
  const files = {
    [`${root}/S3_3/T/time_12/${plane}`]: { data: [[10]] },
    [`${root}/S0/T/time_12/${plane}`]: { data: [[20]] },
    [`${root}/S3_3/PET/time_12/${plane}`]: { data: [[30, 32]] },
    [`${root}/S0/PET/time_12/${plane}`]: { data: [[33, 35]] }
  }
  const { workspace, wrapper, requests } = await mountPlots(
    files,
    (ws) => {
      ws.plotType = 'map'
      ws.scenarios = { mode: 'multiple', scenarios: ['S3_3', 'S0'] }
    },
    catalogData.variables
  )
  const [temperature, pet] = wrapper.findAllComponents(MapColorScalePicker)
  expect(temperature.props('defaultRange')).toEqual({ min: 10, max: 50 })
  expect(pet.props('defaultRange')).toEqual({ min: -50, max: 150 })
  const ranges = () =>
    wrapper.findAllComponents(MatrixHeatmap).map((chart) => chart.props('overrideMinMax'))
  const shared = { min: 10, max: 20 }
  const comfort = { min: 30, max: 35 }
  expect(ranges()).toEqual([shared, shared, comfort, comfort])

  temperature.vm.$emit('update:modelValue', { mode: 'independent' })
  await flushPromises()
  expect(ranges()).toEqual([{ min: 9.9, max: 10.1 }, { min: 19.9, max: 20.1 }, comfort, comfort])

  const custom = { min: 12, max: 18 }
  temperature.vm.$emit('update:modelValue', { mode: 'custom', ...custom })
  await flushPromises()
  expect(ranges()).toEqual([custom, custom, comfort, comfort])
  pet.vm.$emit('update:modelValue', { mode: 'independent' })
  await flushPromises()
  expect(workspace.mapScales).toEqual({
    T: { mode: 'custom', ...custom },
    PET: { mode: 'independent' }
  })
  temperature.vm.$emit('update:modelValue', { mode: 'common' })
  await flushPromises()
  expect(ranges()).toEqual([shared, shared, { min: 30, max: 32 }, { min: 33, max: 35 }])
  expect(requests.sort()).toEqual(Object.keys(files).sort())
})

it('updates each variable range as maps load and leave the row', async () => {
  let resolvePlane!: (result: PlaneResult) => void
  const delayed = new Promise<PlaneResult>((resolve) => {
    resolvePlane = resolve
  })
  const files = {
    [`${root}/S3_3/T/time_12/${plane}`]: { data: [[10, 15]] },
    [`${root}/S0/T/time_12/${plane}`]: { data: [[12, 20]] },
    [`${root}/S4_1/T/time_12/${plane}`]: delayed,
    [`${root}/S3_3/PET/time_12/${plane}`]: { data: [[30, 32]] },
    [`${root}/S0/PET/time_12/${plane}`]: { data: [[33, 35]] },
    [`${root}/S4_1/PET/time_12/${plane}`]: { data: [[29, 31]] }
  }
  const { workspace, wrapper, requests } = await mountPlots(
    files,
    (ws) => {
      ws.plotType = 'map'
      ws.scenarios = { mode: 'multiple', scenarios: Object.keys(scenarios) }
    },
    catalogData.variables
  )

  function ranges(variable: string) {
    return wrapper
      .findAllComponents(MapPlot)
      .filter((plot) => plot.props('variable') === variable)
      .map((plot) => plot.props('customRange'))
  }

  const early = { min: 10, max: 20 }
  const complete = { min: 8, max: 23 }
  const pet = { min: 29, max: 35 }
  expect(wrapper.findAllComponents(MapPlot)).toHaveLength(6)
  expect(requests.sort()).toEqual(Object.keys(files).sort())
  expect(wrapper.findAllComponents(MatrixHeatmap)).toHaveLength(5)
  expect(wrapper.find('[role="progressbar"]').exists()).toBe(true)
  expect(ranges('T')).toEqual([early, early, early])
  expect(ranges('PET')).toEqual([pet, pet, pet])

  resolvePlane({ data: [[8, 23]] })
  await flushPromises()
  expect(wrapper.findAllComponents(MatrixHeatmap)).toHaveLength(6)
  expect(ranges('T')).toEqual([complete, complete, complete])
  expect(ranges('PET')).toEqual([pet, pet, pet])
  const retainedMap = wrapper
    .findAllComponents(MapPlot)
    .find((plot) => plot.props('scenario') === 'S3_3' && plot.props('variable') === 'PET')!
  const retainedChart = retainedMap.getComponent(MatrixHeatmap).element

  workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3', 'S0'] }
  await flushPromises()
  expect(ranges('T')).toEqual([early, early])
  expect(ranges('PET')).toEqual([
    { min: 30, max: 35 },
    { min: 30, max: 35 }
  ])
  workspace.variables = ['PET']
  await flushPromises()
  expect(wrapper.findAllComponents(MapPlot)).toHaveLength(2)
  expect(wrapper.getComponent(MatrixHeatmap).element).toBe(retainedChart)
  expect(ranges('T')).toEqual([])

  workspace.variables = ['T', 'PET']
  workspace.scenarios = { mode: 'multiple', scenarios: Object.keys(scenarios) }
  await flushPromises()
  expect(ranges('T')).toEqual([complete, complete, complete])
  expect(requests.sort()).toEqual(Object.keys(files).sort())
})

it('keeps the existing plot when adding a scenario and clears old ranges on a plane change', async () => {
  const initial = `${root}/S3_3/T/time_12/${plane}`
  const extra = `${root}/S0/T/time_12/${plane}`
  const { workspace, wrapper, requests } = await mountPlots(
    {
      [initial]: { data: [[12, 15]] },
      [extra]: { data: [[8, 19]] },
      [`${root}/S3_3/T/time_12/horizontal_ground.json`]: { data: [[null]] },
      [`${root}/S0/T/time_12/horizontal_ground.json`]: { data: [[25, 30]] },
      [`${root}/S3_3/T/time_16/horizontal_ground.json`]: { data: [] },
      [`${root}/S0/T/time_16/horizontal_ground.json`]: { data: [[null]] }
    },
    (ws) => {
      ws.plotType = 'map'
    }
  )

  const chart = wrapper.getComponent(MatrixHeatmap).element
  expect(requests).toEqual([initial])
  workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3', 'S0'] }
  await flushPromises()
  expect(requests).toEqual([initial, extra])
  expect(wrapper.getComponent(MatrixHeatmap).element).toBe(chart)
  expect(wrapper.getComponent(MatrixHeatmap).props('overrideMinMax')).toEqual({ min: 8, max: 19 })

  workspace.plane = 'horizontal_ground'
  await flushPromises()
  for (const plot of wrapper.findAllComponents(MapPlot)) {
    expect(plot.props('customRange')).toEqual({ min: 25, max: 30 })
  }

  workspace.time = 'time_16'
  await flushPromises()
  const maps = wrapper.findAllComponents(MapPlot)
  expect(maps).toHaveLength(2)
  for (const plot of maps) {
    expect(plot.props('customRange')).toBeUndefined()
    expect(plot.getComponent(MatrixHeatmap).props('overrideMinMax')).toEqual({ min: 0, max: 1 })
  }
})

it('lets a standalone map infer its range or accept a custom range without refetching', async () => {
  const fetchMock = vi.fn(async () => Response.json({ data: [[4, 7]] }))
  const onDataRange = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  const wrapper = mount(MapPlot, {
    props: {
      scenario: 'S3_3',
      variable: 'T',
      plane: 'horizontal_human_height',
      time: 'time_12',
      onDataRange
    },
    global: {
      plugins: [createPinia(), PiniaColada, vuetify],
      stubs: { MatrixHeatmap: true, VProgressLinear: true }
    }
  })
  await flushPromises()
  const map = wrapper.getComponent(MatrixHeatmap)
  expect(map.props('overrideMinMax')).toEqual({ min: 4, max: 7 })
  await wrapper.setProps({ customRange: { min: 0, max: 10 } })
  expect(map.props('overrideMinMax')).toEqual({ min: 0, max: 10 })
  await wrapper.setProps({ customRange: undefined })
  expect(map.props('overrideMinMax')).toEqual({ min: 4, max: 7 })
  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect(onDataRange.mock.calls).toEqual([[null], [{ min: 4, max: 7 }]])
  wrapper.unmount()
  expect(onDataRange).toHaveBeenLastCalledWith(null)
})

it('restores both depth switches and redraws the axes without refetching', async () => {
  const path = `${root}/S3_3/SoilTemp/depthSeries/underground.json`
  const result = { depths_m: [0.25, 3], data: [{ t: '2025-07-01 12:00:00', v: [18, 23] }] }
  const { workspace, wrapper, requests } = await mountPlots({ [path]: result }, (ws) => {
    ws.importState({
      plotType: 'depthProfile',
      scenario: 'S3_3',
      depthSettings: { SoilTemp: { cutAt2m: false, inferMinMax: true } }
    })
  })

  const switches = wrapper.findAllComponents({ name: 'VSwitch' })
  const infer = switches.find((control) => control.props('label') === 'Infer min/max from data')!
  const limit = switches.find((control) => control.props('label') === 'Limit depth axis to 2 m')!
  const chart = wrapper.getComponent(DepthChart)
  expect(infer.props('modelValue')).toBe(true)
  expect(limit.props('modelValue')).toBe(false)
  expect(chart.props('axisX').overrideMinMax).toEqual([18, 23])
  expect(chart.props('axisY')?.overrideMinMax).toBeUndefined()

  limit.vm.$emit('update:modelValue', true)
  await flushPromises()
  expect(workspace.depthSettings).toEqual({ SoilTemp: { cutAt2m: true, inferMinMax: true } })
  expect(chart.props('axisY')?.overrideMinMax).toEqual([0, 2])
  expect(chart.props('axisX').overrideMinMax).toEqual([18, 23])

  infer.vm.$emit('update:modelValue', false)
  await flushPromises()
  expect(workspace.canonicalState).not.toHaveProperty('depthSettings')
  expect(chart.props('axisX').overrideMinMax).toBeUndefined()
  expect(chart.props('axisY')?.overrideMinMax).toEqual([0, 2])

  limit.vm.$emit('update:modelValue', false)
  await flushPromises()
  expect(workspace.depthSettings).toEqual({ SoilTemp: { cutAt2m: false, inferMinMax: false } })
  expect(chart.props('axisX').overrideMinMax).toBeUndefined()
  expect(chart.props('axisY')?.overrideMinMax).toBeUndefined()
  expect(requests).toEqual([path])
})
