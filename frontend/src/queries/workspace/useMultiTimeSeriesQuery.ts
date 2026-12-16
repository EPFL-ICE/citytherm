import type { MultiTimeSeriesParams, TimeSeriesResult } from '@/lib/workspace/results'
import type { ScenarioSlug } from '@/lib/workspace/scenarios'
import type { TimeSeriesInput } from '@/lib/workspace/timeSeries'
import { useJsonCacheStore } from '@/stores/workspace/jsonCache'
import { useQuery } from '@pinia/colada'
import { toValue, type MaybeRefOrGetter } from 'vue'

export function useMultiTimeSeriesQuery(params: MaybeRefOrGetter<MultiTimeSeriesParams>) {
  const cache = useJsonCacheStore()

  return useQuery(() => {
    const { scenarios, variable, point } = toValue(params)
    const selected = [...scenarios]

    async function loadSeries(scenario: ScenarioSlug): Promise<TimeSeriesInput> {
      const path = `/simulation/scenarios/${scenario}/${variable}/timeSeries/${point}.json`
      try {
        const result = await cache.get<TimeSeriesResult>(path)
        return { scenario, result }
      } catch (cause) {
        const error = new Error(`Could not load time series for ${scenario}.`)
        throw Object.assign(error, { cause })
      }
    }

    return {
      key: ['workspace', 'timeSeries', variable, point, selected],
      query: () => Promise.all(selected.map(loadSeries)),
      staleTime: Infinity
    }
  })
}
