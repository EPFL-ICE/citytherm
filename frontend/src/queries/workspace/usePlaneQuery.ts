import type { PlaneParams } from '@/lib/workspace/results'
import { useJsonCacheStore } from '@/stores/workspace/jsonCache'
import { useQuery } from '@pinia/colada'
import { toValue, type MaybeRefOrGetter } from 'vue'
import { loadMatrix } from './loadMatrix'

export function usePlaneQuery(params: MaybeRefOrGetter<PlaneParams>) {
  const cache = useJsonCacheStore()

  return useQuery(() => {
    const { scenario, variable, time, plane } = toValue(params)

    return {
      key: ['workspace', 'plane', scenario, variable, time, plane],
      query: () => loadMatrix(cache, { scenario, variable, time, plane }),
      staleTime: Infinity
    }
  })
}
