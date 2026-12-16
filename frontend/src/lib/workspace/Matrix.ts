import { Range } from './Range'

export type MatrixData = (number | null)[][]

/** Plane data is shared with the JSON cache. Treat the cells and cached bounds as read-only. */
export class Matrix {
  private cachedRange?: Range | null

  constructor(readonly data: MatrixData) {}

  get width(): number {
    return this.data.length
  }

  get height(): number {
    return this.data[0]?.length ?? 0
  }

  get range(): Range | null {
    if (this.cachedRange !== undefined) return this.cachedRange

    const range = new Range()
    for (let i = 0; i < this.data.length; i++) {
      const row = this.data[i]
      for (let j = 0; j < row.length; j++) {
        const value = row[j]
        if (value !== null && Number.isFinite(value)) range.encompass(value)
      }
    }

    this.cachedRange = range.isEmpty ? null : range
    return this.cachedRange
  }

  subtract(reference: Matrix): Matrix {
    const difference: MatrixData = new Array(this.data.length)
    for (let i = 0; i < this.data.length; i++) {
      const row = this.data[i]
      const referenceRow = reference.data[i]
      const result = new Array<number | null>(row.length)

      for (let j = 0; j < row.length; j++) {
        const value = row[j]
        const baseline = referenceRow?.[j]
        result[j] = value == null || baseline == null ? null : value - baseline
      }
      difference[i] = result
    }

    return new Matrix(difference)
  }
}
