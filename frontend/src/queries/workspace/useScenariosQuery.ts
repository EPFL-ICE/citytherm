import { fetchDataJSON } from '@/lib/utils/fetchDataJSON'
import { ScenarioCatalog, type ScenarioCatalogData } from '@/lib/workspace/scenarios'
import { useQuery } from '@pinia/colada'

export function useScenariosQuery() {
  return useQuery({
    key: ['workspace', 'scenarios'],
    query: async ({ signal }) => {
      const data = await fetchDataJSON<ScenarioCatalogData>(
        '/simulation/scenarios/scenarios.json',
        signal
      )

      return new ScenarioCatalog(data)
    },
    staleTime: Infinity,
    gcTime: false
  })
}
