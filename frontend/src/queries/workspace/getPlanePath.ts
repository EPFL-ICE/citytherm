import type { PlaneParams } from '@/lib/workspace/results'

export function getPlanePath({ scenario, variable, time, plane }: PlaneParams): string {
  // The simulation exporter names its second underground slice after the canyon.
  const file =
    plane === 'vertical_mid_building_underground' ? 'vertical_mid_canyon_underground_deep' : plane

  return `/simulation/scenarios/${scenario}/${variable}/${time}/${file}.json`
}
