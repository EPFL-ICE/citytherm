import { cdnUrl } from '@/config/layerTypes'
import type { VariableCatalog } from '@/lib/workspace/variables'
import { useQuery } from '@pinia/colada'

async function fetchVariables(signal: AbortSignal): Promise<VariableCatalog> {
  const response = await fetch(`${cdnUrl}/simulation/variablesAttributes.json`, {
    cache: 'no-store',
    signal
  })

  if (!response.ok) {
    throw new Error(`Failed to fetch variables: ${response.statusText}`)
  }

  return response.json()
}

export function useVariablesQuery() {
  return useQuery({
    key: ['workspace', 'variables'],
    query: ({ signal }) => fetchVariables(signal),
    staleTime: Infinity,
    gcTime: false
  })
}
