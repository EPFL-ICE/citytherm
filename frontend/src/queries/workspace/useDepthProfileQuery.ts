import { fetchDataJSON } from '@/lib/utils/fetchDataJSON'
import type { DepthProfileResult, PointParams } from '@/lib/workspace/results'
import { useQuery } from '@pinia/colada'
import { toValue, type MaybeRefOrGetter } from 'vue'

export function useDepthProfileQuery(params: MaybeRefOrGetter<PointParams>) {
  return useQuery(() => {
    const { scenario, variable, point } = toValue(params)
    return {
      key: ['workspace', 'depthProfile', scenario, variable, point],
      query: ({ signal }) =>
        fetchDataJSON<DepthProfileResult>(
          `/simulation/scenarios/${scenario}/${variable}/depthSeries/${point}.json`,
          signal
        ),
      staleTime: Infinity
    }
  })
}
