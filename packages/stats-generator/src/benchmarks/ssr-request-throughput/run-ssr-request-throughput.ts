import type { FrameworkConfig, TestConfig } from '../../types.ts'
import type { RequestThroughputIteration } from './request-throughput.ts'
import {
  assembleRequestThroughput,
  createRequestThroughputIteration,
} from './request-throughput.ts'
import { Bench } from 'tinybench'
import { IncomingMessage, ServerResponse } from './mock-http.ts'
import { buildHandler as buildBaselineHtmlHandler } from './handlers/baseline-html.ts'
import { buildHandler as buildAstroHandler } from './handlers/astro.ts'
import { buildHandler as buildNextJSHandler } from './handlers/nextjs.ts'
import { buildHandler as buildNuxtHandler } from './handlers/nuxt.ts'
import { buildHandler as buildPrachtHandler } from './handlers/pracht.ts'
import { buildHandler as buildReactRouterHandler } from './handlers/react-router.ts'
import { buildHandler as buildSolidHandler } from './handlers/solid.ts'
import { buildHandler as buildSveltekitHandler } from './handlers/sveltekit.ts'
import { buildHandler as buildTanstackStartHandler } from './handlers/tanstack-start.ts'
import { buildHandler as buildVoidHandler } from './handlers/void.ts'
import type {
  NodeServerRenderHandler,
  ServerRenderHandler,
  WebServerRenderHandler,
} from './types.ts'

const HTML_ACCEPT_HEADER = 'text/html,application/xhtml+xml'

const handlers = new Map<string, () => Promise<ServerRenderHandler>>([
  ['app-baseline-html', buildBaselineHtmlHandler],
  ['app-astro', buildAstroHandler],
  ['app-next-js', buildNextJSHandler],
  ['app-nuxt', buildNuxtHandler],
  ['app-pracht', buildPrachtHandler],
  ['app-react-router', buildReactRouterHandler],
  ['app-solid', buildSolidHandler],
  ['app-sveltekit', buildSveltekitHandler],
  ['app-tanstack-start-react', buildTanstackStartHandler],
  ['app-void', buildVoidHandler],
])

interface SSRRequestThroughputConfig {
  runs: number
  durationMs: number
  warmupDurationMs: number
  minimumRequests: number
  warmupMinimumRequests: number
  path: string
}

interface HandlerResult {
  body: string
  length: number
  status: number
}

export async function consumeWebResponse(
  response: Response,
  collect: boolean,
): Promise<Pick<HandlerResult, 'body' | 'length'>> {
  if (collect) {
    const buffer = await response.arrayBuffer()
    return { body: new TextDecoder().decode(buffer), length: buffer.byteLength }
  }

  const reader = response.body?.getReader()
  if (!reader) return { body: '', length: 0 }

  let length = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      length += value.byteLength
    }
  } finally {
    reader.releaseLock()
  }

  return { body: '', length }
}

async function runWebHandler(
  handler: WebServerRenderHandler,
  path: string,
  collect = false,
): Promise<HandlerResult> {
  const request = new Request(`http://localhost${path}`, {
    headers: {
      Accept: HTML_ACCEPT_HEADER,
    },
  })
  const response = await handler(request)
  const { body, length } = await consumeWebResponse(response, collect)
  return { body, length, status: response.status }
}

async function runNodeHandler(
  handler: NodeServerRenderHandler,
  path: string,
  collect = false,
): Promise<HandlerResult> {
  const request = new IncomingMessage(path)
  request.headers = {
    accept: HTML_ACCEPT_HEADER,
    host: 'localhost',
  }
  const response = new ServerResponse(request, collect)

  await handler(request, response)
  await response.await
  return {
    body: response.body,
    length: response.length,
    status: response.statusCode ?? 200,
  }
}

async function runHandler(
  serverRenderHandler: ServerRenderHandler,
  path: string,
  collect = false,
): Promise<HandlerResult> {
  if (serverRenderHandler.type === 'web') {
    return runWebHandler(serverRenderHandler.handler, path, collect)
  }
  return runNodeHandler(serverRenderHandler.handler, path, collect)
}

function validateHandlerResult(
  name: string,
  result: HandlerResult,
  path: string,
) {
  if (result.status !== 200) {
    throw new Error(`${name} returned status ${result.status} for ${path}`)
  }

  if (result.length === 0) {
    throw new Error(`${name} returned an empty response for ${path}`)
  }

  if (!result.body.includes('<table')) {
    throw new Error(`${name} did not render the benchmark table for ${path}`)
  }
}

function getDuplicationFactor(body: string): number {
  const samples: Record<string, number> = {}
  const matches = body.matchAll(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,
  )

  for (const match of matches) {
    samples[match[0]] = (samples[match[0]] ?? 0) + 1
  }

  const values = Object.values(samples)
  if (values.length === 0) return 1
  return values.reduce((a, b) => a + b, 0) / values.length
}

async function measureRequestThroughput(
  name: string,
  handler: ServerRenderHandler,
  config: SSRRequestThroughputConfig,
) {
  const { runs, path } = config
  const options = {
    time: config.durationMs,
    warmupTime: config.warmupDurationMs,
    iterations: config.minimumRequests,
    warmupIterations: config.warmupMinimumRequests,
    retainSamples: true,
  }
  const iterations: RequestThroughputIteration[] = []
  validateHandlerResult(name, await runHandler(handler, path, true), path)

  for (let run = 1; run <= runs; run++) {
    // A fresh Bench excludes warmups and previous runs from each iteration.
    const bench = new Bench({
      ...options,
      setup: async (task, mode) => {
        if (mode === 'run' && task !== undefined) {
          console.info(`Running ${task.name} benchmark (${run}/${runs})...`)
        }
      },
    })
    bench.add(name, async () => {
      await runHandler(handler, path)
    })
    await bench.run()

    const task = bench.getTask(name)
    if (!task || !task.result || task.result.state !== 'completed') {
      throw new Error(`Benchmark run ${run} did not complete for ${name}`)
    }
    iterations.push(
      createRequestThroughputIteration(
        [...(task.result.throughput.samples ?? [])],
        [...(task.result.latency.samples ?? [])],
      ),
    )
  }

  const handlerResult = await runHandler(handler, path, true)
  validateHandlerResult(name, handlerResult, path)
  const { body, length } = handlerResult
  const duplicationFactor = getDuplicationFactor(body)

  return assembleRequestThroughput(iterations, {
    bodySize: { value: length, unit: 'bytes' },
    duplicationFactor: {
      value: Number(duplicationFactor.toFixed(2)),
      unit: 'ratio',
    },
  })
}

export async function runSSRRequestThroughput(
  framework: FrameworkConfig,
  app: TestConfig,
  config: SSRRequestThroughputConfig,
) {
  const buildHandler = handlers.get(app.package)
  if (!buildHandler) {
    throw new Error(
      `SSR request throughput handler is not configured for ${app.package}`,
    )
  }

  const name = `${app.benchmarkName ?? framework.name}-ssr-request-throughput`
  const previousNodeEnv = process.env.NODE_ENV
  process.env.NODE_ENV = 'production'

  try {
    const handler = await buildHandler()
    return await measureRequestThroughput(name, handler, config)
  } finally {
    if (previousNodeEnv === undefined) {
      delete process.env.NODE_ENV
    } else {
      process.env.NODE_ENV = previousNodeEnv
    }
  }
}
