import type { DepthProfileResult, PointParams } from '@/lib/workspace/results'
import { useJsonCacheStore } from '@/stores/workspace/jsonCache'
import { useQuery } from '@pinia/colada'
import { toValue, type MaybeRefOrGetter } from 'vue'

export function useDepthProfileQuery(params: MaybeRefOrGetter<PointParams>) {
  const cache = useJsonCacheStore()

  return useQuery(() => {
    const { scenario, variable, point } = toValue(params)
    return {
      key: ['workspace', 'depthProfile', scenario, variable, point],
      query: () =>
        cache.get<DepthProfileResult>(
          `/simulation/scenarios/${scenario}/${variable}/depthSeries/${point}.json`
        ),
      staleTime: Infinity
    }
  })
}
