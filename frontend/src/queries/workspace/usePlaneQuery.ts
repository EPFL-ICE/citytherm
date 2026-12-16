import type { PlaneParams, PlaneResult } from '@/lib/workspace/results'
import { useJsonCacheStore } from '@/stores/workspace/jsonCache'
import { useQuery } from '@pinia/colada'
import { toValue, type MaybeRefOrGetter } from 'vue'
import { getPlanePath } from './getPlanePath'

export function usePlaneQuery(params: MaybeRefOrGetter<PlaneParams>) {
  const cache = useJsonCacheStore()

  return useQuery(() => {
    const { scenario, variable, time, plane } = toValue(params)
    const path = getPlanePath({ scenario, variable, time, plane })

    return {
      key: ['workspace', 'plane', scenario, variable, time, plane],
      query: () => cache.get<PlaneResult>(path),
      staleTime: Infinity
    }
  })
}
