import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchDataJSON } from './fetchDataJSON'

vi.mock('@/config/layerTypes', () => ({ cdnUrl: 'https://cdn.example.com/data' }))

describe('fetchDataJSON', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns parsed JSON and forwards the abort signal to an uncached CDN request', async () => {
    const data = { scenarios: ['S0'] }
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(Response.json(data))
    vi.stubGlobal('fetch', fetchMock)
    const { signal } = new AbortController()

    const result = await fetchDataJSON<typeof data>('/scenarios.json', signal)

    expect(result).toEqual(data)
    expect(fetchMock).toHaveBeenCalledWith('https://cdn.example.com/data/scenarios.json', {
      cache: 'no-store',
      signal
    })
    expect(fetchMock.mock.calls[0][1]?.signal).toBe(signal)
  })

  it('reports the path and HTTP error before parsing the body', async () => {
    const response = new Response('Missing file', { status: 404, statusText: 'Not Found' })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response))

    await expect(fetchDataJSON('/missing.json', new AbortController().signal)).rejects.toThrow(
      'Failed to fetch /missing.json: Not Found'
    )
  })
})
