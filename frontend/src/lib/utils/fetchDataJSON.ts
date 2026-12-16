import { cdnUrl } from '@/config/layerTypes'

export async function fetchDataJSON<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${cdnUrl}${path}`, {
    cache: 'no-store',
    signal
  })

  if (!response.ok) {
    throw new Error(`Failed to fetch ${path}: ${response.statusText}`)
  }

  return response.json()
}
