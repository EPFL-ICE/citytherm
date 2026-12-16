import { Matrix } from '@/lib/workspace/Matrix'
import { expect, it } from 'vitest'

it('uses the outer array for X and the first row for Y', () => {
  const matrix = new Matrix([[1, 2, 3], [4]])
  expect(matrix.width).toBe(2)
  expect(matrix.height).toBe(3)
  expect(new Matrix([]).width).toBe(0)
  expect(new Matrix([]).height).toBe(0)
})

it('caches exact bounds over finite cells only', () => {
  const matrix = new Matrix([
    [null, 0, Infinity],
    [3, -2, NaN]
  ])
  const range = matrix.range
  expect(range?.toTuple()).toEqual([-2, 3])
  expect(matrix.range).toBe(range)
  expect(new Matrix([[0]]).range?.toTuple()).toEqual([0, 0])
  expect(new Matrix([]).range).toBeNull()
  expect(new Matrix([[null, -Infinity, NaN]]).range).toBeNull()
})

it('subtracts without mutating either input and preserves missing cells and rows', () => {
  const scenario = new Matrix([[3, 0, null], [2, 5], [7]])
  const reference = new Matrix([[1, 4, 0], [null]])
  const difference = scenario.subtract(reference)
  expect(difference.data).toEqual([[2, -4, null], [null, null], [null]])
  expect(difference.range?.toTuple()).toEqual([-4, 2])
  expect(scenario.data).toEqual([[3, 0, null], [2, 5], [7]])
  expect(reference.data).toEqual([[1, 4, 0], [null]])
})
