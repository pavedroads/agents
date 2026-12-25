// Tells Pave what a task has cost so far. Pave holds the limit of a task too, and never takes the word of the task for it.
// The task gets its answer only after that, so when a task ends, Pave has the last number already.
import type { Log } from '../server.ts'

export type Cost = { millionths: number, calls: number }     // the whole sum until now, in millionths of a pound
export type Tell = (task: string, cost: Cost) => Promise<void>

/** Pave is away? Then the task does not wait for it: the newest sum goes out again every few seconds, until Pave has it. */
export function tellPave(settings: { address: string, pass: () => string, log?: Log, every?: number, patience?: number }): Tell {
  const { log = () => {}, every = 15_000, patience = 3_000 } = settings
  const owed = new Map<string, Cost>(), told = new Map<string, number>()

  async function send(task: string): Promise<void> {
    const cost = owed.get(task)
    if (!cost) return
    let status = 0
    try {
      const response = await fetch(new URL(`/v1/tasks/${encodeURIComponent(task)}/cost`, settings.address), {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(patience), body: JSON.stringify(cost),
        // The same sum has the same number, so to say it twice changes nothing.
        headers: { authorization: `Bearer ${settings.pass()}`, 'content-type': 'application/json', 'idempotency-key': `cost-${task}-${cost.calls}-${cost.millionths}` }
      })
      status = response.status
      await response.body?.cancel()
    } catch { /* it is away, or our own pass is not there yet: said below */ }
    if (status !== 200 && (status < 400 || status >= 500 || status === 401 || status === 429)) return log({ level: 'error', task, message: `Pave did not take what this task cost (${status || 'no answer'}). It hears it again.` })
    if (status !== 200) log({ level: 'error', task, message: `Pave does not want to know what this task cost (${status}).` })
    told.set(task, cost.millionths)
    if (owed.get(task) === cost) owed.delete(task)
  }

  setInterval(() => { for (const task of owed.keys()) void send(task) }, every).unref()
  return async (task, cost) => {
    if (told.get(task) === cost.millionths) return
    owed.set(task, cost)
    await send(task)
  }
}
