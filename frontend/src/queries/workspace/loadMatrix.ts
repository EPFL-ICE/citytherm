import { Matrix } from '@/lib/workspace/Matrix'
import type { PlaneParams, PlaneResult } from '@/lib/workspace/results'
import type { useJsonCacheStore } from '@/stores/workspace/jsonCache'
import { getPlanePath } from './getPlanePath'

export async function loadMatrix(
  cache: ReturnType<typeof useJsonCacheStore>,
  params: PlaneParams
): Promise<Matrix> {
  const result = await cache.get<PlaneResult>(getPlanePath(params))
  return new Matrix(result.data)
}
