import {
  CSRLighthouseBenchmark,
  LighthouseInteractionMetrics,
  LighthouseNavigationMetrics,
  SSRLighthouseBenchmark,
} from '@framework-performance/results/benchmark-schemas'
import type { Result } from 'lighthouse'
import type { InteractionTiming } from './interaction-timing.ts'
import type { InteractionWork } from './interaction-work.ts'
import { summarizeMetric } from '../shared/sample-statistics.ts'

export interface LighthouseRunResult {
  firstPaint: number | null
  firstContentfulPaint: number | null
  largestContentfulPaint?: number | null
  interaction?: InteractionTiming | null
  interactionWork?: InteractionWork | null
}

export function assertLighthouseResult(
  lhr: Pick<Result, 'runtimeError'> | undefined,
  step: 'navigation' | 'interaction',
): asserts lhr {
  if (!lhr || lhr.runtimeError) {
    throw new Error(
      `Lighthouse ${step} failed: ${lhr?.runtimeError?.message ?? 'Missing Lighthouse result'}`,
    )
  }
}

interface NavigationSample {
  firstPaint: number
  firstContentfulPaint: number
}

interface InteractionSample extends NavigationSample {
  interaction: InteractionTiming
  interactionWork: InteractionWork
}

function navigationSampleMetrics(sample: NavigationSample) {
  return {
    firstPaint: { value: sample.firstPaint, unit: 'ms' },
    firstContentfulPaint: { value: sample.firstContentfulPaint, unit: 'ms' },
  }
}

function interactionSampleMetrics(sample: InteractionSample) {
  const { interaction: timing, interactionWork: work } = sample
  return {
    ...navigationSampleMetrics(sample),
    interaction: {
      interactionLatency: { value: timing.interactionLatency, unit: 'ms' },
      inputDelay: { value: timing.inputDelay, unit: 'ms' },
      processingDuration: { value: timing.processingDuration, unit: 'ms' },
      presentationDelay: { value: timing.presentationDelay, unit: 'ms' },
    },
    interactionWork: {
      workToCommit: { value: work.workToCommit, unit: 'ms' },
      inputDelay: { value: work.inputDelay, unit: 'ms' },
      processingDuration: { value: work.processingDuration, unit: 'ms' },
      renderingWork: { value: work.renderingWork, unit: 'ms' },
    },
  }
}

function assembleStandardLighthouseMetrics(
  results: LighthouseRunResult[],
  measureInteraction: boolean,
) {
  const samples = results.map((sample) => {
    const { firstPaint, firstContentfulPaint } = sample
    if (
      firstPaint === null ||
      !Number.isFinite(firstPaint) ||
      firstPaint <= 0
    ) {
      throw new Error('First Paint was missing, non-finite, or zero')
    }
    if (
      firstContentfulPaint === null ||
      !Number.isFinite(firstContentfulPaint) ||
      firstContentfulPaint <= 0
    ) {
      throw new Error('FCP was missing, non-finite, or zero')
    }
    return { ...sample, firstPaint, firstContentfulPaint }
  })

  const navigation = {
    firstPaint: summarizeMetric(samples.map((sample) => sample.firstPaint)),
    firstContentfulPaint: summarizeMetric(
      samples.map((sample) => sample.firstContentfulPaint),
    ),
  }
  if (!measureInteraction) {
    return LighthouseNavigationMetrics.parse({
      ...navigation,
      iterations: {
        runs: samples.length,
        iterations: samples.map(navigationSampleMetrics),
      },
    })
  }

  const interactionSamples = samples.filter(
    (sample): sample is InteractionSample =>
      sample.interaction != null && sample.interactionWork != null,
  )
  if (interactionSamples.length !== samples.length) {
    const missingTiming = samples.filter(
      (sample) => sample.interaction == null,
    ).length
    if (missingTiming > 0) {
      throw new Error(
        `Interaction timing could not be measured in ${missingTiming} of ${samples.length} runs`,
      )
    }
    throw new Error(
      `Interaction work could not be measured in ${samples.length - interactionSamples.length} of ${samples.length} runs`,
    )
  }

  return LighthouseInteractionMetrics.parse({
    ...navigation,
    iterations: {
      runs: interactionSamples.length,
      iterations: interactionSamples.map(interactionSampleMetrics),
    },
    interaction: Object.fromEntries(
      (
        [
          'interactionLatency',
          'inputDelay',
          'processingDuration',
          'presentationDelay',
        ] as const
      ).map((key) => [
        key,
        summarizeMetric(
          interactionSamples.map((sample) => sample.interaction[key]),
        ),
      ]),
    ),
    interactionWork: Object.fromEntries(
      (
        [
          'workToCommit',
          'inputDelay',
          'processingDuration',
          'renderingWork',
        ] as const
      ).map((key) => [
        key,
        summarizeMetric(
          interactionSamples.map((sample) => sample.interactionWork[key]),
        ),
      ]),
    ),
  })
}

export function assembleLighthouseMetrics(
  results: LighthouseRunResult[],
  measureInteraction: boolean,
  measureLargestContentfulPaint = false,
) {
  const metrics = assembleStandardLighthouseMetrics(results, measureInteraction)
  const values = measureLargestContentfulPaint
    ? results.map(({ largestContentfulPaint }) => {
        if (
          largestContentfulPaint == null ||
          !Number.isFinite(largestContentfulPaint) ||
          largestContentfulPaint <= 0
        ) {
          throw new Error('LCP was missing, non-finite, or zero')
        }
        return largestContentfulPaint
      })
    : undefined

  return {
    ...metrics,
    ...(values
      ? {
          largestContentfulPaint: {
            unit: 'ms' as const,
            ...summarizeMetric(values),
          },
        }
      : {}),
    iterations: {
      ...metrics.iterations,
      iterations: metrics.iterations.iterations.map((run, index) => ({
        ...run,
        ...(values
          ? {
              largestContentfulPaint: {
                value: values[index],
                unit: 'ms' as const,
              },
            }
          : {}),
      })),
    },
  }
}

function hasInteractionWork(value: {
  interactionWork?: unknown
  iterations: { iterations: { interactionWork?: unknown }[] }
}) {
  return (
    value.interactionWork !== undefined &&
    value.iterations.iterations.every(
      (run) => run.interactionWork !== undefined,
    )
  )
}

const interactionWorkError = 'Expected interaction work for every run'
export const measuredCSRLighthouse = CSRLighthouseBenchmark.refine(
  hasInteractionWork,
  interactionWorkError,
)
export const measuredSSRLighthouse = SSRLighthouseBenchmark.refine(
  hasInteractionWork,
  interactionWorkError,
)
