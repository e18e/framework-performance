import { findChromium } from '../../utils/find-chromium.ts'
import puppeteer from 'puppeteer-core'
import { startFlow } from 'lighthouse'
import type { FrameworkConfig, TestConfig } from '../../types.ts'
import { startBenchmarkServer } from '../../app-servers/benchmark-server.ts'
import { getHost } from '../../app-servers/common.ts'
import { warmUpServer } from '../../app-servers/server-warmup.ts'
import {
  getInteractionTimingFromLighthouse,
  getNavigationInteractionTimingFromLighthouse,
  prepareInteractionTraceForLighthouse,
} from '../shared/interaction-timing.ts'
import { getInteractionWorkFromTrace } from '../shared/interaction-work.ts'
import type { SSRLighthouseRunResult } from './types.ts'
import { assembleServerRendering } from './server-rendering.ts'

const SSR_LIGHTHOUSE_HOST = getHost()
const SSR_LIGHTHOUSE_PORT = 3002

async function runOnce(
  url: string,
  chromiumPath: string,
  fullDocumentNavigation: boolean,
): Promise<SSRLighthouseRunResult> {
  const browser = await puppeteer.launch({
    executablePath: chromiumPath,
    headless: true,
    defaultViewport: { width: 800, height: 600, deviceScaleFactor: 1 },
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  })

  try {
    const page = await browser.newPage()

    const flow = await startFlow(page, {
      name: 'Server side rendered benchmark',
      flags: {
        throttlingMethod: 'provided',
        formFactor: 'desktop',
        screenEmulation: { disabled: true },
        onlyAudits: [
          'metrics',
          'first-contentful-paint',
          'inp-breakdown-insight',
        ],
      },
    })

    // FP + FCP: navigate to the server-rendered route and wait for the table.
    await flow.navigate(url)
    await page.waitForSelector('table tbody tr', { timeout: 15_000 })

    // Use navigation mode when the interaction triggers a full document load.
    // https://github.com/GoogleChrome/lighthouse/blob/main/docs/user-flows.md#triggering-a-navigation-via-user-interactions
    if (fullDocumentNavigation) {
      await flow.startNavigation()
      await page.click('table tbody tr:first-child a')
      await flow.endNavigation()
      await page.waitForSelector('#detail-id', { timeout: 15_000 })
    } else {
      await flow.startTimespan()
      await page.click('table tbody tr:first-child a')
      await page.waitForSelector('#detail-id', { timeout: 15_000 })
      // Double rAF ensures the paint entry is recorded before the timespan ends.
      await page.evaluate((): Promise<void> => {
        const { requestAnimationFrame: nextFrame } = globalThis as unknown as {
          requestAnimationFrame: (callback: () => void) => number
        }

        return new Promise((resolve) => {
          nextFrame(() => nextFrame(resolve))
        })
      })
      await flow.endTimespan()
    }

    const interactionArtifacts =
      flow.createArtifactsJson().gatherSteps[1]?.artifacts
    // Scored before the Lighthouse normalization below changes Event Timing durations.
    const interactionWork = getInteractionWorkFromTrace(
      interactionArtifacts?.Trace,
    )
    if (fullDocumentNavigation) {
      prepareInteractionTraceForLighthouse(interactionArtifacts?.Trace)
    }

    const flowResult = await flow.createFlowResult()
    const navLhr = flowResult.steps[0].lhr
    const interactionLhr = flowResult.steps[1].lhr

    const metricsItems = (
      navLhr.audits['metrics']?.details as { items?: Record<string, number>[] }
    )?.items?.[0]
    const firstPaint = metricsItems?.observedFirstPaint ?? null
    const firstContentfulPaint =
      navLhr.audits['first-contentful-paint']?.numericValue ?? null
    const interaction =
      fullDocumentNavigation && interactionArtifacts
        ? await getNavigationInteractionTimingFromLighthouse(
            interactionArtifacts,
            interactionLhr.configSettings,
          )
        : getInteractionTimingFromLighthouse(
            interactionLhr.audits['inp-breakdown-insight'],
          )

    await page.close()
    return { firstPaint, firstContentfulPaint, interaction, interactionWork }
  } finally {
    await browser.close()
  }
}

async function measureSSRLighthouse(
  url: string,
  runs: number,
  fullDocumentNavigation: boolean,
) {
  const chromiumPath = findChromium()
  const results: SSRLighthouseRunResult[] = []

  console.info(
    '  Warming the server list and detail pages before measurements...',
  )
  await warmUpServer(url, true)

  for (let i = 0; i < runs; i++) {
    console.info(`  Run ${i + 1}/${runs}...`)
    results.push(await runOnce(url, chromiumPath, fullDocumentNavigation))
  }

  const fp = results
    .map((r) => r.firstPaint)
    .filter((v): v is number => v !== null)
  const firstContentfulPaint = results
    .map((r) => r.firstContentfulPaint)
    .filter((v): v is number => v !== null)
  if (
    fp.length !== results.length ||
    fp.some((value) => !Number.isFinite(value) || value <= 0)
  ) {
    throw new Error('First Paint was missing, non-finite, or zero')
  }
  if (
    firstContentfulPaint.length !== results.length ||
    firstContentfulPaint.some((value) => !Number.isFinite(value) || value <= 0)
  ) {
    throw new Error('FCP was missing, non-finite, or zero')
  }
  const interactions = results
    .map((r) => r.interaction)
    .filter((value) => value !== null)
  if (interactions.length !== results.length) {
    throw new Error(
      `Interaction timing could not be measured in ${results.length - interactions.length} of ${results.length} runs`,
    )
  }

  const interactionWork = results
    .map((r) => r.interactionWork)
    .filter((value) => value !== null)
  if (interactionWork.length !== results.length) {
    throw new Error(
      `Interaction work could not be measured in ${results.length - interactionWork.length} of ${results.length} runs`,
    )
  }

  const samples = results.map((_, index) => ({
    firstPaint: fp[index],
    firstContentfulPaint: firstContentfulPaint[index],
    interactionTests: interactions[index],
    interactionWork: interactionWork[index],
  }))
  return assembleServerRendering(samples)
}

export async function runSSRLighthouse(
  framework: FrameworkConfig,
  app: TestConfig,
  config: { runs: number; path: string },
) {
  if (!app.serveScript) {
    throw new Error(`Serve script is not configured for ${app.package}`)
  }

  console.info(`Starting server for ${framework.displayName}...`)
  const killServer = await startBenchmarkServer(
    { package: app.package, serveScript: app.serveScript },
    {
      host: SSR_LIGHTHOUSE_HOST,
      port: SSR_LIGHTHOUSE_PORT,
      readinessPath: config.path,
    },
  )

  try {
    console.info(
      `Running SSR Lighthouse benchmark for ${framework.displayName}...`,
    )
    const url = `http://${SSR_LIGHTHOUSE_HOST}:${SSR_LIGHTHOUSE_PORT}${config.path}`
    return await measureSSRLighthouse(
      url,
      config.runs,
      app.fullDocumentNavigation ?? false,
    )
  } finally {
    await killServer()
  }
}
