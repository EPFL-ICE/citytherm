import { fetchDataJSON } from '@/lib/utils/fetchDataJSON'
import { defineStore } from 'pinia'

export const useJsonCacheStore = defineStore('workspaceJsonCache', () => {
  const cache = new Map<string, Promise<unknown>>()

  function get<T>(path: string): Promise<T> {
    const cached = cache.get(path)
    if (cached) return cached as Promise<T>

    // Multiple queries can share a request, so no single query owns its abort signal.
    const request = fetchDataJSON<T>(path).catch((error) => {
      cache.delete(path)
      throw error
    })
    cache.set(path, request)
    return request
  }

  return { get }
})
