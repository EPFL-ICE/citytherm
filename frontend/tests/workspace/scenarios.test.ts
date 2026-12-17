import { ScenarioCatalog } from '@/lib/workspace/scenarios'
import { expect, it } from 'vitest'

const grass = { slug: 'S3_3', id: 'S3.3', name: 'Grass Cover' }
const baseline = { slug: 'S0', id: 'S0', name: 'Baseline' }
const catalog = new ScenarioCatalog({ scenarios: { S3_3: grass, S0: baseline } })

it('preserves picker order and looks up scenarios by slug', () => {
  expect(catalog.list).toEqual([grass, baseline])
  expect(catalog.get('S3_3')).toBe(grass)
  expect(catalog.getId('S3_3')).toBe('S3.3')
  expect(catalog.getLabel('S3_3')).toBe('S3.3 — Grass Cover')
})

it.each(['S9_9', 'constructor'])('falls back to the unknown slug %s', (slug) => {
  expect(catalog.get(slug)).toBeUndefined()
  expect(catalog.getId(slug)).toBe(slug)
  expect(catalog.getLabel(slug)).toBe(slug)
})
