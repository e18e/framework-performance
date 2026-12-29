import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  CSRLighthouseBenchmark,
  LighthouseInteractionMetrics,
  SSRLighthouseBenchmark,
} from '@framework-performance/results/benchmark-schemas'
import {
  assembleLighthouseMetrics,
  measuredCSRLighthouse,
  measuredSSRLighthouse,
} from './lighthouse-metrics.ts'

const navigationSamples = [1, 3].map((value) => ({
  firstPaint: value,
  firstContentfulPaint: value + 1,
}))

const interactionSamples = navigationSamples.map((sample) => ({
  ...sample,
  interaction: {
    interactionLatency: sample.firstPaint,
    inputDelay: 0,
    processingDuration: sample.firstPaint,
    presentationDelay: 0,
  },
  interactionWork: {
    workToCommit: sample.firstContentfulPaint,
    inputDelay: 0,
    processingDuration: sample.firstPaint,
    renderingWork: 1,
  },
}))

test('assembles navigation metrics without an interaction', () => {
  const result = assembleLighthouseMetrics(navigationSamples, false)
  assert.deepEqual(result, {
    iterations: {
      runs: 2,
      iterations: [
        {
          firstPaint: { value: 1, unit: 'ms' },
          firstContentfulPaint: { value: 2, unit: 'ms' },
        },
        {
          firstPaint: { value: 3, unit: 'ms' },
          firstContentfulPaint: { value: 4, unit: 'ms' },
        },
      ],
    },
    firstPaint: { unit: 'ms', mean: 2, median: 2, min: 1, max: 3 },
    firstContentfulPaint: { unit: 'ms', mean: 3, median: 3, min: 2, max: 4 },
  })
})

test('requires valid navigation metrics for every run even without an interaction', () => {
  assert.throws(
    () =>
      assembleLighthouseMetrics(
        [{ firstPaint: null, firstContentfulPaint: 1 }],
        false,
      ),
    /First Paint was missing/,
  )
  assert.throws(
    () =>
      assembleLighthouseMetrics(
        [{ firstPaint: 1, firstContentfulPaint: 0 }],
        false,
      ),
    /FCP was missing/,
  )
})

test('records LCP only when requested', () => {
  const samples = interactionSamples.map((sample) => ({
    ...sample,
    largestContentfulPaint: sample.firstPaint + 2,
  }))
  for (const measureInteraction of [false, true]) {
    const defaults = assembleLighthouseMetrics(samples, measureInteraction)
    assert.equal(Object.hasOwn(defaults, 'largestContentfulPaint'), false)
    assert.equal(
      defaults.iterations.iterations.some((run) =>
        Object.hasOwn(run, 'largestContentfulPaint'),
      ),
      false,
    )

    const result = assembleLighthouseMetrics(samples, measureInteraction, true)
    assert.deepEqual(result.largestContentfulPaint, {
      unit: 'ms',
      mean: 4,
      median: 4,
      min: 3,
      max: 5,
    })
    assert.deepEqual(
      result.iterations.iterations.map((run) => run.largestContentfulPaint),
      [
        { value: 3, unit: 'ms' },
        { value: 5, unit: 'ms' },
      ],
    )
  }
})

test('requires finite positive LCP in every run when requested', () => {
  for (const largestContentfulPaint of [
    undefined,
    null,
    0,
    -1,
    NaN,
    Infinity,
  ]) {
    assert.throws(
      () =>
        assembleLighthouseMetrics(
          [
            { ...navigationSamples[0], largestContentfulPaint: 3 },
            { ...navigationSamples[1], largestContentfulPaint },
          ],
          false,
          true,
        ),
      /LCP was missing, non-finite, or zero/,
    )
  }
})

test('requires interaction timing and work for every run when a scenario is supplied', () => {
  assert.throws(
    () =>
      assembleLighthouseMetrics(
        [interactionSamples[0], navigationSamples[1]],
        true,
      ),
    /Interaction timing could not be measured in 1 of 2 runs/,
  )
  assert.throws(
    () =>
      assembleLighthouseMetrics(
        [
          interactionSamples[0],
          { ...interactionSamples[1], interactionWork: null },
        ],
        true,
      ),
    /Interaction work could not be measured in 1 of 2 runs/,
  )
})

test('assembles interaction metrics from exact raw browser measurements', () => {
  const result = LighthouseInteractionMetrics.parse(
    assembleLighthouseMetrics(interactionSamples, true),
  )
  assert.deepEqual(
    result.iterations.iterations.map(({ firstPaint }) => firstPaint),
    [
      { value: 1, unit: 'ms' },
      { value: 3, unit: 'ms' },
    ],
  )
  assert.equal(result.firstPaint.mean, 2)
  assert.deepEqual(
    result.iterations.iterations.map(
      ({ firstPaint, interaction, interactionWork }) => [
        firstPaint.value,
        interaction.interactionLatency.value,
        interactionWork?.workToCommit.value,
      ],
    ),
    [
      [1, 1, 2],
      [3, 3, 4],
    ],
  )
  assert.deepEqual(result.interactionWork?.workToCommit, {
    unit: 'ms',
    mean: 3,
    median: 3,
    min: 2,
    max: 4,
  })
  assert.deepEqual(result.iterations.iterations[1].interactionWork, {
    workToCommit: { value: 4, unit: 'ms' },
    inputDelay: { value: 0, unit: 'ms' },
    processingDuration: { value: 3, unit: 'ms' },
    renderingWork: { value: 1, unit: 'ms' },
  })
})

for (const { name, stored, measured } of [
  {
    name: 'csrLighthouse',
    stored: CSRLighthouseBenchmark,
    measured: measuredCSRLighthouse,
  },
  {
    name: 'ssrLighthouse',
    stored: SSRLighthouseBenchmark,
    measured: measuredSSRLighthouse,
  },
] as const) {
  test(`${name} requires complete interaction results for new measurements`, () => {
    const result = measured.parse({
      name,
      project: 'app',
      ...assembleLighthouseMetrics(interactionSamples, true),
    })
    assert.equal(
      measured.safeParse({
        name,
        project: 'app',
        ...assembleLighthouseMetrics(navigationSamples, false),
      }).success,
      false,
    )

    const { interactionWork: _interactionWork, ...withoutWork } = result
    const legacy = {
      ...withoutWork,
      iterations: {
        ...result.iterations,
        iterations: result.iterations.iterations.map(
          ({ interactionWork: _work, ...run }) => run,
        ),
      },
    }
    assert.equal(stored.safeParse(legacy).success, true)
    assert.equal(measured.safeParse(withoutWork).success, false)
    assert.equal(
      measured.safeParse({
        ...result,
        iterations: {
          ...result.iterations,
          iterations: [
            result.iterations.iterations[0],
            legacy.iterations.iterations[1],
          ],
        },
      }).success,
      false,
    )
  })
}
