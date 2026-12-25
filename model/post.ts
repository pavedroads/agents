// One call that may take long. Node's own fetch gives up when the first line of an answer takes more than five minutes, and a model can need longer.
import { request as plain } from 'node:http'
import { request as sealed } from 'node:https'

/** No answer came. sent: the whole call had left us, so it may cost money all the same. */
export class NoWord extends Error {
  readonly sent: boolean
  constructor(sent: boolean, cause: unknown) { super('No answer came.', { cause }); this.sent = sent }
}

/** It follows no other address, whatever the answer says. */
export function post(address: string, headers: Record<string, string>, body: string, signal: AbortSignal): Promise<{ status: number, text: string }> {
  return new Promise((done, no) => {
    let sent = false
    const lost = (error: unknown) => no(new NoWord(sent, error))
    const call = (address.startsWith('https:') ? sealed : plain)(address, { method: 'POST', signal, headers: { ...headers, 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } }, answer => {
      let text = ''
      answer.setEncoding('utf8').on('data', part => { text += part }).on('error', lost).on('end', () => done({ status: answer.statusCode ?? 0, text }))
    })
    call.on('finish', () => { sent = true }).on('error', lost)
    call.setSocketKeepAlive(true, 30_000)       // so that nobody on the way closes a line that is quiet for minutes
    call.end(body)
  })
}
