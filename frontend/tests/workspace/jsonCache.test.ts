import { useJsonCacheStore } from '@/stores/workspace/jsonCache'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

beforeEach(() => {
  setActivePinia(createPinia())
})

afterEach(() => vi.unstubAllGlobals())

it('shares pending requests and retains the parsed JSON for the lifetime of the app', async () => {
  const fetchMock = vi.fn(async () => Response.json({ data: [1] }))
  vi.stubGlobal('fetch', fetchMock)
  const cache = useJsonCacheStore()

  const [first, second] = await Promise.all([cache.get('/a.json'), cache.get('/a.json')])
  expect(first).toEqual({ data: [1] })
  expect(second).toBe(first)
  expect(await cache.get('/a.json')).toBe(first)
  expect(fetchMock).toHaveBeenCalledTimes(1)

  setActivePinia(createPinia())
  await useJsonCacheStore().get('/a.json')
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

it('evicts only the failed request and propagates the error to all callers', async () => {
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json(1))
    .mockResolvedValueOnce(new Response(null, { status: 404, statusText: 'Not Found' }))
    .mockResolvedValueOnce(Response.json(2))
  vi.stubGlobal('fetch', fetchMock)
  const cache = useJsonCacheStore()

  await cache.get('/a.json')
  const first = cache.get('/b.json')
  const second = cache.get('/b.json')
  await Promise.all([
    expect(first).rejects.toThrow('Failed to fetch /b.json: Not Found'),
    expect(second).rejects.toThrow('Failed to fetch /b.json: Not Found')
  ])

  expect(await cache.get('/a.json')).toBe(1)
  expect(await cache.get('/b.json')).toBe(2)
  expect(fetchMock).toHaveBeenCalledTimes(3)
})
