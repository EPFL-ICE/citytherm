import { fetchDataJSON } from '@/lib/utils/fetchDataJSON'
import type { Scenario } from '@/lib/workspace/scenarios'
import { useQuery } from '@pinia/colada'

interface ScenariosResponse {
  scenarios: Record<string, Scenario>
}

export function useScenariosQuery() {
  return useQuery({
    key: ['workspace', 'scenarios'],
    query: async ({ signal }) => {
      const data = await fetchDataJSON<ScenariosResponse>(
        '/simulation/scenarios/scenarios.json',
        signal
      )

      return Object.values(data.scenarios)
    },
    staleTime: Infinity,
    gcTime: false
  })
}
