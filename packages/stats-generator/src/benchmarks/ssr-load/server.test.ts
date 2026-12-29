import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { waitForSSRLoadServer } from './server.ts'

test('SSR load readiness does not require table content by default', async () => {
  const server = createServer((_request, response) => {
    response.end('ready')
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  try {
    await waitForSSRLoadServer(`http://127.0.0.1:${address.port}`)
  } finally {
    server.closeAllConnections()
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
})

test('SSR load readiness uses the supplied response validator', async () => {
  let requests = 0
  const server = createServer((request, response) => {
    assert.equal(request.headers.accept, 'text/html,application/xhtml+xml')
    response.end(++requests === 1 ? 'loading' : 'ready')
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  try {
    await waitForSSRLoadServer(
      `http://127.0.0.1:${address.port}`,
      async (response) => (await response.text()) === 'ready',
    )
    assert.equal(requests, 2)
  } finally {
    server.closeAllConnections()
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
})
