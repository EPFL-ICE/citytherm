import { fetchDataJSON } from '@/lib/utils/fetchDataJSON'
import { VariableCatalog, type VariableCatalogData } from '@/lib/workspace/variables'
import { useQuery } from '@pinia/colada'

export function useVariablesQuery() {
  return useQuery({
    key: ['workspace', 'variables'],
    query: async ({ signal }) => {
      const data = await fetchDataJSON<VariableCatalogData>(
        '/simulation/variablesAttributes.json',
        signal
      )

      return new VariableCatalog(data)
    },
    staleTime: Infinity,
    gcTime: false
  })
}
