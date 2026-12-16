import DepthChart from '@/components/charts/DepthChart.vue'
import LineChart from '@/components/charts/LineChart.vue'
import MatrixHeatmap from '@/components/charts/MatrixHeatmap.vue'
import { useWorkspace, type Workspace } from '@/composables/useWorkspace'
import { catalogData, points } from '@/lib/workspace/__tests__/fixtures'
import vuetify from '@/plugins/vuetify'
import { PiniaColada } from '@pinia/colada'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, expect, it, vi } from 'vitest'
import { h } from 'vue'
import WorkspacePlots from './WorkspacePlots.vue'

enableAutoUnmount(afterEach)
afterEach(() => vi.unstubAllGlobals())

const root = '/simulation/scenarios'
const plane = 'horizontal_human_height.json'

async function mountPlots(
  responses: Record<string, unknown>,
  configure?: (workspace: Workspace) => void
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
    if (path === '/simulation/variablesAttributes.json') {
      const { T, SoilTemp } = catalogData.variables
      return Response.json({ ...catalogData, variables: { T, SoilTemp } })
    }
    if (path.endsWith('/timeSeriesPoints.json')) return Response.json(points)
    expect(options.signal).toBeInstanceOf(AbortSignal)
    requests.push(path)
    return path in responses ? Response.json(responses[path]) : new Response(null, { status: 404 })
  })

  let workspace!: Workspace
  const wrapper = mount(
    {
      setup() {
        workspace = useWorkspace()
        configure?.(workspace)
        return () => h(WorkspacePlots, { workspace })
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

it('shares planes between maps and differences, and reloads only changed resource keys', async () => {
  const scenario = `${root}/S3_3/T/time_12/${plane}`
  const reference = `${root}/S0/T/time_12/${plane}`
  const later = `${root}/S3_3/T/time_16/${plane}`
  const { workspace, wrapper, requests } = await mountPlots({
    [scenario]: { data: [[9], [2]] },
    [reference]: { data: [[3], [6]] },
    [later]: { data: [[10], [11]] }
  })

  const difference = wrapper.getComponent(MatrixHeatmap)
  expect(difference.props('data').map(({ value }) => value)).toEqual([
    [1, 0, 6],
    [0, 0, -4]
  ])
  expect(difference.props('overrideMinMax')).toEqual({ min: -6, max: 6 })

  workspace.plotType = 'map'
  workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3', 'S0'] }
  await flushPromises()
  const maps = wrapper.findAllComponents(MatrixHeatmap)
  expect(maps).toHaveLength(2)
  for (const map of maps) expect(map.props('overrideMinMax')).toEqual({ min: 2, max: 9 })

  workspace.plotType = 'differenceMap'
  workspace.scenarios = { mode: 'compareToReference', scenario: 'S0', reference: 'S3_3' }
  await flushPromises()
  expect(wrapper.getComponent(MatrixHeatmap).props('data')[0].value[2]).toBe(-6)
  expect(requests.sort()).toEqual([reference, scenario])

  workspace.plotType = 'map'
  workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3', 'S0'] }
  workspace.time = 'time_16'
  await flushPromises()
  expect(requests).toContain(later)
  expect(wrapper.text()).toContain('Could not load map.')
  expect(wrapper.findAllComponents(MatrixHeatmap)).toHaveLength(1)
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

  expect(wrapper.getComponent(LineChart).props('series')).toEqual([{ name: 'S3_3', data: [22] }])
  workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3', 'S0'] }
  await flushPromises()
  expect(wrapper.getComponent(LineChart).props('series')).toHaveLength(2)
  workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3'] }
  await flushPromises()
  expect(wrapper.getComponent(LineChart).props('series')).toHaveLength(1)
  expect(requests).toEqual([a, b])

  workspace.plotType = 'depthProfile'
  await flushPromises()
  expect(wrapper.findComponent(LineChart).exists()).toBe(false)
  expect(wrapper.text()).toContain('Select at least one variable')
  workspace.variables = ['SoilTemp']
  await flushPromises()
  expect(wrapper.getComponent(DepthChart).props('series')).toEqual([
    { name: '12:00', data: [[18, 0.25]] }
  ])
  expect(requests).toEqual([a, b, depth])

  workspace.point = 'leeward'
  await flushPromises()
  expect(wrapper.text()).toContain('Could not load depth profile.')
  expect(wrapper.findComponent(DepthChart).exists()).toBe(false)
})

it('skips requests without a scenario and uses the exported mid-building underground filename', async () => {
  const path = `${root}/S3_3/SoilTemp/time_12/vertical_mid_canyon_underground_deep.json`
  const { workspace, wrapper, requests } = await mountPlots({ [path]: { data: [[1]] } }, (ws) => {
    ws.plotType = 'map'
    ws.scenarios = { mode: 'multiple', scenarios: [] }
  })
  expect(wrapper.text()).toContain('Select at least one scenario')
  expect(requests).toEqual([])
  workspace.scenarios = { mode: 'multiple', scenarios: ['S3_3'] }
  workspace.plane = 'vertical_mid_building_underground'
  workspace.variables = ['SoilTemp']
  await flushPromises()
  expect(requests).toEqual([path])
  expect(wrapper.getComponent(MatrixHeatmap).props('axisY').valuesOverride?.[2]).toBe(0.025)
})
