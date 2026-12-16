import { Range } from '@/lib/workspace/Range'
import { expect, it } from 'vitest'

it('extends an empty range as samples arrive', () => {
  const range = new Range()
  expect(range.isEmpty).toBe(true)
  range.encompass(-5)
  expect(range.isEmpty).toBe(false)
  expect(range.toTuple()).toEqual([-5, -5])
  range.encompass(-8)
  range.encompass(-5)
  expect(range.toTuple()).toEqual([-8, -5])
  range.encompass(2)
  range.encompass(0)
  expect(range.toTuple()).toEqual([-8, 2])
})

it('merges only non-empty contributions without changing them', () => {
  const first = new Range(-2, 3)
  const second = new Range(1, 6)
  expect(Range.merge([first, new Range(), second])).toEqual(new Range(-2, 6))
  expect(first.toTuple()).toEqual([-2, 3])
  expect(second.toTuple()).toEqual([1, 6])
  expect(Range.merge([new Range()])).toBeNull()
  expect(Range.merge([])).toBeNull()
})

it('creates independent display ranges while preserving exact bounds', () => {
  const constant = new Range(5, 5)
  expect(constant.padIfConstant().toTuple()).toEqual([4.9, 5.1])
  expect(constant.padIfConstant(1).toTuple()).toEqual([4, 6])
  expect(constant.toTuple()).toEqual([5, 5])

  const mixed = new Range(-4, 2)
  expect(mixed.symmetric().toTuple()).toEqual([-4, 4])
  expect(mixed.padIfConstant()).not.toBe(mixed)
  expect(mixed.padIfConstant().toTuple()).toEqual([-4, 2])
  expect(mixed.toTuple()).toEqual([-4, 2])
  expect(new Range().symmetric().isEmpty).toBe(true)
})
