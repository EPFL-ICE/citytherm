export class Range {
  constructor(
    public min = Infinity,
    public max = -Infinity
  ) {}

  get isEmpty(): boolean {
    return this.min > this.max
  }

  /** Extend the bounds with a finite sample. */
  encompass(x: number): void {
    if (x < this.min) this.min = x
    if (x > this.max) this.max = x
  }

  static merge(ranges: Iterable<Range>): Range | null {
    const result = new Range()

    for (const range of ranges) {
      if (range.isEmpty) continue
      result.encompass(range.min)
      result.encompass(range.max)
    }

    return result.isEmpty ? null : result
  }

  padIfConstant(padding = 0.1): Range {
    if (this.min === this.max) return new Range(this.min - padding, this.max + padding)
    return new Range(this.min, this.max)
  }

  symmetric(): Range {
    if (this.isEmpty) return new Range()
    const limit = Math.max(Math.abs(this.min), Math.abs(this.max))
    return new Range(-limit, limit)
  }

  toTuple(): [number, number] {
    return [this.min, this.max]
  }
}
