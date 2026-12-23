import type { IncomingMessage, ServerResponse } from './mock-http.ts'

export type WebServerRenderHandler = (request: Request) => Promise<Response>

export type NodeServerRenderHandler = (
  req: IncomingMessage,
  res: ServerResponse,
) => void | Promise<void>

export type ServerRenderHandler =
  | { type: 'web'; handler: WebServerRenderHandler }
  | { type: 'node'; handler: NodeServerRenderHandler }
