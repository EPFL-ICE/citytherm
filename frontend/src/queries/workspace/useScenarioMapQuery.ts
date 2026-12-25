import type {
  BuildingMap,
  ScenarioMap,
  SimulationObjectMap,
  SoilMap
} from '@/stores/simulation/scenarios'
import { useJsonCacheStore } from '@/stores/workspace/jsonCache'
import { useQuery } from '@pinia/colada'
import { toValue, type MaybeRefOrGetter } from 'vue'

export function useScenarioMapQuery(scenarioId: MaybeRefOrGetter<string>) {
  const cache = useJsonCacheStore()

  return useQuery(() => {
    const id = toValue(scenarioId)

    async function loadScenarioMap(): Promise<ScenarioMap> {
      const base = `/simulation/scenarios/${id}`
      const [buildings, soil, objects] = await Promise.all([
        cache.get<BuildingMap>(`${base}/buildingMap.json`),
        cache.get<SoilMap>(`${base}/soilMap.json`),
        cache.get<SimulationObjectMap>(`${base}/objectsMap.json`)
      ])
      return { buildings, soil, objects }
    }

    return {
      key: ['workspace', 'scenarioMap', id],
      query: loadScenarioMap,
      staleTime: Infinity
    }
  })
}
