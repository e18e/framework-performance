import type { InteractionWork } from './benchmarks/shared/interaction-work.ts'
export type {
  FrameworkConfig,
  TestConfig,
} from '@framework-performance/results/frameworks-config'

export interface InteractionTiming {
  interactionLatency: number
  inputDelay: number
  processingDuration: number
  presentationDelay: number
}

export interface RenderedTestSample {
  firstPaint: number
  firstContentfulPaint: number
  interactionTests: InteractionTiming
  interactionWork: InteractionWork
}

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
