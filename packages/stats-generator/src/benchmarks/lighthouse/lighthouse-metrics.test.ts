import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  CSRLighthouseBenchmark,
  SSRLighthouseBenchmark,
} from '@framework-performance/results/benchmark-schemas'
import {
  assembleLighthouseMetrics,
  assertLighthouseResult,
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

test('reports a missing or failed Lighthouse interaction result', () => {
  assert.throws(
    () => assertLighthouseResult(undefined, 'interaction'),
    /Lighthouse interaction failed: Missing Lighthouse result/,
  )
  assert.throws(
    () =>
      assertLighthouseResult(
        {
          runtimeError: {
            code: 'NO_FCP',
            message: 'No first contentful paint',
          },
        },
        'interaction',
      ),
    /Lighthouse interaction failed: No first contentful paint/,
  )
})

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
  test(`assembles and validates ${name} from exact raw browser measurements`, () => {
    const result = measured.parse({
      name,
      project: 'app',
      ...assembleLighthouseMetrics(interactionSamples, true),
    })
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
    assert.equal(
      stored.safeParse({ ...result, iterations: undefined }).success,
      false,
    )
    assert.equal(
      stored.safeParse({
        ...result,
        iterations: { runs: 1, iterations: result.iterations.iterations },
      }).success,
      false,
    )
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
    assert.equal(measured.safeParse(legacy).success, false)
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
    assert.equal(
      measured.safeParse({ ...legacy, interactionWork: result.interactionWork })
        .success,
      false,
    )
  })
}
