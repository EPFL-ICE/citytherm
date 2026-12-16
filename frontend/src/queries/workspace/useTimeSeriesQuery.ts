import { fetchDataJSON } from '@/lib/utils/fetchDataJSON'
import type { PointParams, TimeSeriesResult } from '@/lib/workspace/results'
import { useQuery } from '@pinia/colada'
import { toValue, type MaybeRefOrGetter } from 'vue'

export function useTimeSeriesQuery(params: MaybeRefOrGetter<PointParams>) {
  return useQuery(() => {
    const { scenario, variable, point } = toValue(params)
    return {
      key: ['workspace', 'timeSeries', scenario, variable, point],
      query: ({ signal }) =>
        fetchDataJSON<TimeSeriesResult>(
          `/simulation/scenarios/${scenario}/${variable}/timeSeries/${point}.json`,
          signal
        ),
      staleTime: Infinity
    }
  })
}
