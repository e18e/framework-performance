export type {
  FrameworkConfig,
  TestConfig,
} from '@framework-performance/results/frameworks-config'

export interface TimeStat {
  avgMs: number
  standardDeviationMs: number
  minMs: number
  maxMs: number
  samplesMs: number[]
}

export interface PackageJson {
  inlinedDependencies?: Record<string, string> | string[]
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
}
