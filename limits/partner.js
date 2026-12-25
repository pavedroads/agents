// The company behind a model is a partner like any other, and Security opens it to one agent.
import { nice } from './words.js'

/**
 * @typedef {import('./level.js').Card} Card
 * @typedef {{ name: string, addresses?: Record<string, string[]>, openTo?: Record<string, { sends: string[], ends: string, record: string }> }} Partner  guardrails/partners/NAME.yaml
 */

/** Why this agent may not call the company on its card, or an empty text. @param {Card} card @param {Partner | undefined} partner @param {string} today */
export function whyClosed(card, partner, today) {
  const { partner: name } = card.model
  const ask = `Ask Security: pave partner request ${name} --agent ${card.name}`
  if (!partner) return `There is no partner ${name}. ${ask}`
  const open = partner.openTo?.[`agent/${card.name}`]
  if (!open) return `${nice(name)} is not open to agent/${card.name}. ${ask}`
  if (open.ends < today) return `${nice(name)} was open to agent/${card.name} until ${open.ends}. ${ask}`
  return ''
}
