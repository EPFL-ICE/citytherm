import { subtractMatrices } from '@/lib/workspace/heatmap'
import type { DifferenceMapParams, PlaneResult } from '@/lib/workspace/results'
import { useJsonCacheStore } from '@/stores/workspace/jsonCache'
import { useQuery } from '@pinia/colada'
import { toValue, type MaybeRefOrGetter } from 'vue'
import { getPlanePath } from './getPlanePath'

export function useDifferenceMapQuery(params: MaybeRefOrGetter<DifferenceMapParams>) {
  const cache = useJsonCacheStore()

  return useQuery(() => {
    const { scenario, reference, variable, plane, time } = toValue(params)
    const scenarioPath = getPlanePath({ scenario, variable, plane, time })
    const referencePath = getPlanePath({ scenario: reference, variable, plane, time })

    return {
      key: ['workspace', 'differenceMap', scenario, reference, variable, plane, time],
      query: async () => {
        const [current, baseline] = await Promise.all([
          cache.get<PlaneResult>(scenarioPath),
          cache.get<PlaneResult>(referencePath)
        ])
        return subtractMatrices(current.data, baseline.data)
      },
      staleTime: Infinity
    }
  })
}
