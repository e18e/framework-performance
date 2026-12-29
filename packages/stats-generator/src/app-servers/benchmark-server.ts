import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { packagesDir } from '../utils/paths.ts'

export type ResponseValidator = (response: Response) => Promise<boolean>

interface BenchmarkServerConfig {
  package: string
  serveScript?: string
}

interface BenchmarkServerOptions {
  host: string
  port: number
  readinessPath: string
  timeoutMs?: number
  readiness?: ReadinessOptions
}

interface BenchmarkServerHandle {
  url: string
  stop: () => Promise<void>
}

interface ReadinessOptions {
  headers?: RequestInit['headers']
  isReady?: ResponseValidator
}

export async function waitForBenchmarkServer(
  url: string,
  signal: AbortSignal,
  options: ReadinessOptions = {},
): Promise<void> {
  while (true) {
    signal.throwIfAborted()
    try {
      const response = await fetch(url, { signal, headers: options.headers })
      try {
        const ready =
          response.status === 200 &&
          (!options.isReady || (await options.isReady(response)))
        if (ready) return
      } finally {
        if (!response.bodyUsed) await response.body?.cancel()
      }
    } catch {
      signal.throwIfAborted()
    }
    await sleep(500, undefined, { signal })
  }
}

export async function startBenchmarkServer(
  config: BenchmarkServerConfig,
  options: BenchmarkServerOptions,
): Promise<BenchmarkServerHandle> {
  if (!config.serveScript) {
    throw new Error(`Serve script is not configured for ${config.package}`)
  }

  const { host, port, readinessPath, timeoutMs = 30_000 } = options
  const scriptPath = fileURLToPath(
    new URL(`./${config.serveScript}`, import.meta.url),
  )
  const proc = spawn(
    process.execPath,
    [scriptPath, join(packagesDir, config.package)],
    {
      env: {
        ...process.env,
        HOST: host,
        NODE_ENV: 'production',
        PORT: String(port),
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  )
  proc.stdout.on('data', (chunk: Buffer) =>
    process.stdout.write(`[${config.package}] ${chunk}`),
  )
  proc.stderr.on('data', (chunk: Buffer) =>
    process.stderr.write(`[${config.package}] ${chunk}`),
  )

  const lifecycle = new AbortController()
  proc.once('error', (error) => lifecycle.abort(error))
  proc.once('exit', (code, signal) => {
    lifecycle.abort(
      new Error(`Server process exited with ${signal ?? `code ${code}`}`),
    )
  })
  const stop = async () => {
    lifecycle.abort(new Error('Server stopped'))
    if (
      proc.pid === undefined ||
      proc.exitCode !== null ||
      proc.signalCode !== null
    )
      return

    const exited = once(proc, 'exit')
    if (!proc.killed) proc.kill('SIGTERM')
    await exited
  }
  const url = `http://${host}:${port}${readinessPath}`
  try {
    await waitForBenchmarkServer(
      url,
      AbortSignal.any([lifecycle.signal, AbortSignal.timeout(timeoutMs)]),
      options.readiness,
    )
  } catch (error) {
    await stop()
    throw new Error(
      `Server at ${url} failed to become ready within ${timeoutMs}ms`,
      { cause: error },
    )
  }
  return { url, stop }
}

export async function withBenchmarkServer<T>(
  config: BenchmarkServerConfig,
  options: BenchmarkServerOptions,
  benchmark: (url: string) => Promise<T>,
): Promise<T> {
  const server = await startBenchmarkServer(config, options)
  try {
    return await benchmark(server.url)
  } finally {
    await server.stop()
  }
}
