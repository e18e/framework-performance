import { findChromium } from '../../utils/find-chromium.ts'
import puppeteer from 'puppeteer-core'
import { startFlow } from 'lighthouse'
import type { FrameworkConfig, TestConfig } from '../../types.ts'
import { withBenchmarkServer } from '../../app-servers/benchmark-server.ts'
import { getHost } from '../../app-servers/common.ts'
import type { InteractionScenario } from './interaction-scenarios.ts'
import {
  getInteractionTimingFromLighthouse,
  getNavigationInteractionTimingFromLighthouse,
  prepareInteractionTraceForLighthouse,
} from './interaction-timing.ts'
import { getInteractionWorkFromTrace } from './interaction-work.ts'
import {
  assembleLighthouseMetrics,
  assertLighthouseResult,
  type LighthouseRunResult,
} from './lighthouse-metrics.ts'
import { warmUpServer } from '../../app-servers/server-warmup.ts'

const LIGHTHOUSE_HOST = getHost()

interface LighthouseConfig {
  port: number
  runs: number
  path: string
  scenario?: InteractionScenario
  measureLargestContentfulPaint?: boolean
}

async function runOnce(
  url: string,
  chromiumPath: string,
  fullDocumentNavigation: boolean,
  scenario?: InteractionScenario,
  measureLargestContentfulPaint = false,
): Promise<LighthouseRunResult> {
  const browser = await puppeteer.launch({
    executablePath: chromiumPath,
    headless: true,
    defaultViewport: { width: 800, height: 600, deviceScaleFactor: 1 },
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  })

  try {
    const page = await browser.newPage()

    const flow = await startFlow(page, {
      name: 'Lighthouse benchmark',
      flags: {
        throttlingMethod: 'provided',
        formFactor: 'desktop',
        screenEmulation: { disabled: true },
        onlyAudits: [
          'metrics',
          'first-contentful-paint',
          ...(measureLargestContentfulPaint
            ? ['largest-contentful-paint']
            : []),
          ...(scenario ? ['inp-breakdown-insight'] : []),
        ],
      },
    })

    await flow.navigate(url)

    if (scenario) {
      await scenario.waitForReady(page)

      // Use navigation mode when the interaction triggers a full document load.
      // https://github.com/GoogleChrome/lighthouse/blob/main/docs/user-flows.md#triggering-a-navigation-via-user-interactions
      if (fullDocumentNavigation) {
        await flow.startNavigation()
        await scenario.interact(page)
        await flow.endNavigation()
        await scenario.waitForCompletion(page)
      } else {
        await flow.startTimespan()
        await scenario.interact(page)
        await scenario.waitForCompletion(page)
        // Double rAF ensures the paint entry is recorded before the timespan ends.
        await page.evaluate((): Promise<void> => {
          const { requestAnimationFrame: nextFrame } =
            globalThis as unknown as {
              requestAnimationFrame: (callback: () => void) => number
            }

          return new Promise((resolve) => {
            nextFrame(() => nextFrame(resolve))
          })
        })
        await flow.endTimespan()
      }
    }

    const interactionArtifacts = scenario
      ? flow.createArtifactsJson().gatherSteps[1]?.artifacts
      : undefined
    // Scored before the Lighthouse normalization below changes Event Timing durations.
    const interactionWork = scenario
      ? getInteractionWorkFromTrace(interactionArtifacts?.Trace)
      : undefined
    if (scenario && fullDocumentNavigation) {
      prepareInteractionTraceForLighthouse(interactionArtifacts?.Trace)
    }

    const flowResult = await flow.createFlowResult()
    const navLhr = flowResult.steps[0]?.lhr
    assertLighthouseResult(navLhr, 'navigation')
    const metricsItems = (
      navLhr.audits['metrics']?.details as { items?: Record<string, number>[] }
    )?.items?.[0]
    const navigation = {
      firstPaint: metricsItems?.observedFirstPaint ?? null,
      firstContentfulPaint:
        navLhr.audits['first-contentful-paint']?.numericValue ?? null,
      ...(measureLargestContentfulPaint
        ? {
            largestContentfulPaint:
              navLhr.audits['largest-contentful-paint']?.numericValue ?? null,
          }
        : {}),
    }
    if (!scenario) return navigation

    const interactionLhr = flowResult.steps[1]?.lhr
    assertLighthouseResult(interactionLhr, 'interaction')
    const interaction =
      fullDocumentNavigation && interactionArtifacts
        ? await getNavigationInteractionTimingFromLighthouse(
            interactionArtifacts,
            interactionLhr.configSettings,
          )
        : getInteractionTimingFromLighthouse(
            interactionLhr.audits['inp-breakdown-insight'],
          )

    return { ...navigation, interaction, interactionWork }
  } finally {
    await browser.close()
  }
}

async function measureLighthouse(
  url: string,
  { runs, scenario, measureLargestContentfulPaint = false }: LighthouseConfig,
  fullDocumentNavigation: boolean,
) {
  const chromiumPath = findChromium()
  const results: LighthouseRunResult[] = []

  if (scenario) {
    await scenario.warmUp(url)
  } else {
    console.info('  Warming the server route before measurements...')
    await warmUpServer([url])
  }

  for (let i = 0; i < runs; i++) {
    console.info(`  Run ${i + 1}/${runs}...`)
    results.push(
      await runOnce(
        url,
        chromiumPath,
        fullDocumentNavigation,
        scenario,
        measureLargestContentfulPaint,
      ),
    )
  }

  return assembleLighthouseMetrics(
    results,
    scenario !== undefined,
    measureLargestContentfulPaint,
  )
}

export async function runLighthouse(
  framework: FrameworkConfig,
  app: TestConfig,
  config: LighthouseConfig,
) {
  console.info(`Starting server for ${framework.displayName}...`)
  return withBenchmarkServer(
    app,
    {
      host: LIGHTHOUSE_HOST,
      port: config.port,
      readinessPath: config.path,
    },
    (url) => {
      console.info(
        `Running Lighthouse benchmark for ${framework.displayName}...`,
      )
      return measureLighthouse(url, config, app.fullDocumentNavigation ?? false)
    },
  )
}
