import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { test } from 'node:test'
import {
  waitForBenchmarkServer,
  withBenchmarkServer,
} from './benchmark-server.ts'

const TEST_SERVER = {
  package: 'app-baseline-html',
  serveScript: 'baseline-html.ts',
}

async function availablePort(): Promise<number> {
  const server = createServer()
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  await new Promise<void>((resolve) => server.close(() => resolve()))
  return address.port
}

async function withTestServer<T>(benchmark: (url: string) => Promise<T>) {
  return withBenchmarkServer(
    TEST_SERVER,
    {
      host: '127.0.0.1',
      port: await availablePort(),
      readinessPath: '/initial-load',
    },
    benchmark,
  )
}

test('readiness deadline interrupts a server that never responds', async () => {
  const server = createServer(() => {})
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  try {
    await assert.rejects(
      waitForBenchmarkServer(
        `http://127.0.0.1:${address.port}`,
        AbortSignal.timeout(100),
      ),
      { name: 'TimeoutError' },
    )
  } finally {
    server.closeAllConnections()
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
})

test('readiness can require response content in addition to HTTP 200', async () => {
  let requests = 0
  const server = createServer((request, response) => {
    assert.equal(request.headers.accept, 'text/html')
    response.end(++requests === 1 ? 'loading' : '<table></table>')
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  try {
    await waitForBenchmarkServer(
      `http://127.0.0.1:${address.port}`,
      AbortSignal.timeout(5000),
      {
        headers: { Accept: 'text/html' },
        isReady: async (response) => (await response.text()).includes('<table'),
      },
    )
    assert.equal(requests, 2)
  } finally {
    server.closeAllConnections()
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
})

test('benchmark server provides its URL and stops after a successful run', async () => {
  let serverUrl = ''
  const status = await withTestServer(async (url) => {
    serverUrl = url
    const response = await fetch(url)
    await response.text()
    return response.status
  })

  assert.equal(status, 200)
  assert.match(serverUrl, /^http:\/\/127\.0\.0\.1:\d+\/initial-load$/)
  await assert.rejects(fetch(serverUrl))
})

test('benchmark server stops when the benchmark fails', async () => {
  const failure = new Error('Benchmark failed')
  let serverUrl = ''

  await assert.rejects(
    withTestServer(async (url) => {
      serverUrl = url
      throw failure
    }),
    (error) => error === failure,
  )
  await assert.rejects(fetch(serverUrl))
})
