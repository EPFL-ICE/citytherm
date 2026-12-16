import { fetchDataJSON } from '@/lib/utils/fetchDataJSON'
import type { PlaneParams, PlaneResult } from '@/lib/workspace/results'
import { useQuery } from '@pinia/colada'
import { toValue, type MaybeRefOrGetter } from 'vue'

export function usePlaneQuery(params: MaybeRefOrGetter<PlaneParams>) {
  return useQuery(() => {
    const { scenario, variable, time, plane } = toValue(params)
    // The simulation exporter names its second underground slice after the canyon.
    const file =
      plane === 'vertical_mid_building_underground' ? 'vertical_mid_canyon_underground_deep' : plane

    return {
      key: ['workspace', 'plane', scenario, variable, time, plane],
      query: ({ signal }) =>
        fetchDataJSON<PlaneResult>(
          `/simulation/scenarios/${scenario}/${variable}/${time}/${file}.json`,
          signal
        ),
      staleTime: Infinity
    }
  })
}
