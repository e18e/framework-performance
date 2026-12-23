import { findChromium } from '../../utils/find-chromium.ts'
import { assembleClientRendering } from './client-rendering.ts'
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
import type { CSRLighthouseRunResult } from './types.ts'

const CSR_LIGHTHOUSE_HOST = getHost()
const CSR_LIGHTHOUSE_PORT = 3001

async function runOnce(
  url: string,
  chromiumPath: string,
  fullDocumentNavigation: boolean,
): Promise<CSRLighthouseRunResult> {
  const browser = await puppeteer.launch({
    executablePath: chromiumPath,
    headless: true,
    defaultViewport: { width: 800, height: 600, deviceScaleFactor: 1 },
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  })

  try {
    const page = await browser.newPage()

    const flow = await startFlow(page, {
      name: 'Client side rendered benchmark',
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

    // FP + FCP: navigate to the client-rendered route and wait for the table.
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
      await page.evaluate(
        (): Promise<void> =>
          new Promise((r) => {
            // @ts-expect-error — callback runs in browser context, not Node.js
            requestAnimationFrame(() => requestAnimationFrame(r))
          }),
      )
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

async function measureCSRLighthouse(
  url: string,
  runs: number,
  fullDocumentNavigation: boolean,
) {
  const chromiumPath = findChromium()
  const results: CSRLighthouseRunResult[] = []

  console.info('  Warming the server list page before measurements...')
  await warmUpServer(url)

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
  return assembleClientRendering(samples)
}

export async function runCSRLighthouse(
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
      host: CSR_LIGHTHOUSE_HOST,
      port: CSR_LIGHTHOUSE_PORT,
      readinessPath: config.path,
    },
  )

  try {
    console.info(
      `Running CSR Lighthouse benchmark for ${framework.displayName}...`,
    )
    const url = `http://${CSR_LIGHTHOUSE_HOST}:${CSR_LIGHTHOUSE_PORT}${config.path}`
    return await measureCSRLighthouse(
      url,
      config.runs,
      app.fullDocumentNavigation ?? false,
    )
  } finally {
    await killServer()
  }
}
