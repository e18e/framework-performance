import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { waitForBenchmarkServer } from './benchmark-server.ts'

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
