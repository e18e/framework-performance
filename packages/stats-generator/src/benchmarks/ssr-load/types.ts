import type { SSRLoadStage } from '@framework-performance/results/benchmark-schemas'
import type { z } from 'zod'
import type { ResponseValidator } from '../../app-servers/benchmark-server.ts'
export type SSRLoadStageStats = z.output<typeof SSRLoadStage>
export type SSRLoadSweep = SSRLoadStageStats[]

export interface SSRLoadConfig {
  runs: number
  stageConnections: readonly number[]
  stageDurationMs: number
  warmupDurationMs: number
  warmupAttempts: number
  recoveryMs: number
  path: string
  validateResponse?: ResponseValidator
}
