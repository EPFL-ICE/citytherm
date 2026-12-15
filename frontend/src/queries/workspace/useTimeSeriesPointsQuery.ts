import { fetchDataJSON } from '@/lib/utils/fetchDataJSON'
import type { TimeSeriesPoint } from '@/lib/workspace/locations'
import type { ScenarioSlug } from '@/lib/workspace/scenarios'
import { useQuery } from '@pinia/colada'
import { toValue, type MaybeRefOrGetter } from 'vue'

export function useTimeSeriesPointsQuery(scenario: MaybeRefOrGetter<ScenarioSlug | null>) {
  return useQuery(() => {
    const slug = toValue(scenario)

    return {
      key: ['workspace', 'timeSeriesPoints', slug],
      enabled: slug !== null,
      staleTime: Infinity,
      gcTime: false,

      query: ({ signal }) => {
        if (slug === null) throw new Error('A scenario is required')

        return fetchDataJSON<TimeSeriesPoint[]>(
          `/simulation/scenarios/${slug}/timeSeriesPoints.json`,
          signal
        )
      }
    }
  })
}
