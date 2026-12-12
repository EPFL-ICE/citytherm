import { cdnUrl } from '@/config/layerTypes'
import type { Scenario } from '@/lib/workspace/scenarios'
import { useQuery } from '@pinia/colada'

interface ScenariosResponse {
  scenarios: Record<string, Scenario>
}

async function fetchScenarios(signal: AbortSignal): Promise<Scenario[]> {
  const response = await fetch(`${cdnUrl}/simulation/scenarios/scenarios.json`, {
    cache: 'no-store',
    signal
  })

  if (!response.ok) {
    throw new Error(`Failed to fetch scenarios: ${response.statusText}`)
  }

  const collection: ScenariosResponse = await response.json()

  return Object.values(collection.scenarios)
}

export function useScenariosQuery() {
  return useQuery({
    key: ['workspace', 'scenarios'],
    query: ({ signal }) => fetchScenarios(signal),
    staleTime: Infinity,
    gcTime: false
  })
}
