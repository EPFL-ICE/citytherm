import type { TimeSeriesResult } from './results'

export interface TimeSeriesInput {
  name: string
  result: TimeSeriesResult
}

export function toTimeSeriesChart(results: TimeSeriesInput[]) {
  const series = results.map(({ name }) => ({ name, data: [] as number[] }))
  const slots: { name: string }[] = []
  const byTime = results.map(({ result }) => new Map(result.data.map(({ t, v }) => [t, v])))

  // LineChart requires a finite value for each series at every displayed time.
  for (const t of byTime[0]?.keys() ?? []) {
    const values = byTime.map((samples) => samples.get(t))
    if (!values.every((v): v is number => v != null && Number.isFinite(v))) continue

    slots.push({ name: t.slice(0, 5) })
    series.forEach((line, i) => line.data.push(values[i]))
  }

  return { axisX: { name: 'Time', slots }, series }
}
