// What our programs share that others call: nobody who calls can end one for everybody else.
import type { IncomingMessage, RequestListener, ServerResponse } from 'node:http'

export type Log = (line: Record<string, unknown>) => void

/** An error that nobody catches ends a program. So every one is caught here: whoever hung up hears nothing, and everybody else hears `sorry`. */
export const safely = (handle: (request: IncomingMessage, response: ServerResponse) => Promise<unknown>, sorry: object, log: Log = () => {}): RequestListener => async (request, response) => {
  try { await handle(request, response) } catch (error) {
    if (request.errored || request.destroyed && !request.complete) return      // the caller has gone
    log({ level: 'error', message: error instanceof Error ? error.message : 'Something broke.' })
    if (response.headersSent) response.destroy()
    else response.writeHead(500, { 'content-type': 'application/json' }).end(JSON.stringify(sorry))
  }
}

/** The body of a call, or undefined when it is too large. It is read to its end all the same, and nothing more of it is kept: whoever still sends could miss the answer. */
export async function bodyOf(request: IncomingMessage, largest: number): Promise<string | undefined> {
  const parts: Buffer[] = []
  let bytes = 0
  for await (const part of request as AsyncIterable<Buffer>) { bytes += part.length; if (bytes <= largest) parts.push(part) }
  return bytes > largest ? undefined : Buffer.concat(parts).toString('utf8')
}
