// Names, days, money and time as people write them, and as a program counts them.

/** elin-berg becomes Elin Berg, and platform becomes Platform. @param {string} name */
export const nice = name => name.split('-').map(part => part.slice(0, 1).toUpperCase() + part.slice(1)).join(' ')

/** Money is counted in whole millionths of a pound, so that no sum is ever rounded. @param {string} text such as "£2 a task" */
export function pounds(text) {
  const found = /^£([0-9]+)(?:\.([0-9]{1,6}))?(?: a task)?$/.exec(text.trim())
  if (!found) throw new Error(`${text}: write pounds like this: £2 a task.`)
  return Number(found[1]) * 1_000_000 + Number((found[2] ?? '').padEnd(6, '0'))
}

/** Millionths as pounds and pence. A part of a penny counts as a penny. @param {number} millionths */
export function asPounds(millionths) {
  const pence = Math.ceil(millionths / 10_000)
  return pence % 100 ? `£${(pence / 100).toFixed(2)}` : `£${pence / 100}`
}

const units = { ms: 1, s: 1000, minute: 60_000, hour: 3_600_000, day: 86_400_000 }

/** @param {string} text such as "30 minutes" */
export function milliseconds(text) {
  const found = /^([0-9]+(?:\.[0-9]+)?) (ms|s|minute|hour|day)s?$/.exec(text.trim())
  if (!found) throw new Error(`${text}: write a number, a space and a unit, such as 30 minutes.`)
  return Number(found[1]) * units[/** @type {keyof typeof units} */ (found[2])]
}

/** The day so many days before or after another one. @param {string} day such as 2027-03-31 @param {number} days */
export const dayPlus = (day, days) => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)
