import type { DifferenceMapParams } from '@/lib/workspace/results'
import { useJsonCacheStore } from '@/stores/workspace/jsonCache'
import { useQuery } from '@pinia/colada'
import { toValue, type MaybeRefOrGetter } from 'vue'
import { loadMatrix } from './loadMatrix'

export function useDifferenceMapQuery(params: MaybeRefOrGetter<DifferenceMapParams>) {
  const cache = useJsonCacheStore()

  return useQuery(() => {
    const { scenario, reference, variable, plane, time } = toValue(params)

    return {
      key: ['workspace', 'differenceMap', scenario, reference, variable, plane, time],
      query: async () => {
        const [current, baseline] = await Promise.all([
          loadMatrix(cache, { scenario, variable, plane, time }),
          loadMatrix(cache, { scenario: reference, variable, plane, time })
        ])
        return current.subtract(baseline)
      },
      staleTime: Infinity
    }
  })
}
