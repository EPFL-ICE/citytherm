import { cdnUrl } from '@/config/layerTypes'
import type { TimeSeriesPoint } from '@/lib/workspace/locations'
import type { ScenarioSlug } from '@/lib/workspace/scenarios'
import { useQuery } from '@pinia/colada'
import { toValue, type MaybeRefOrGetter } from 'vue'

async function fetchTimeSeriesPoints(
  scenario: ScenarioSlug,
  signal: AbortSignal
): Promise<TimeSeriesPoint[]> {
  const response = await fetch(`${cdnUrl}/simulation/scenarios/${scenario}/timeSeriesPoints.json`, {
    cache: 'no-store',
    signal
  })

  if (!response.ok) {
    throw new Error(`Failed to fetch time series points: ${response.statusText}`)
  }

  return response.json()
}

export function useTimeSeriesPointsQuery(scenario: MaybeRefOrGetter<ScenarioSlug | null>) {
  return useQuery(() => {
    const slug = toValue(scenario)

    return {
      key: ['workspace', 'timeSeriesPoints', slug],
      enabled: slug !== null,
      staleTime: Infinity,
      gcTime: false,

      query: ({ signal }): Promise<TimeSeriesPoint[]> => {
        if (slug === null) {
          throw new Error('A scenario is required')
        }

        return fetchTimeSeriesPoints(slug, signal)
      }
    }
  })
}
