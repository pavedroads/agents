// The company behind a model is a partner like any other, and Security opens it to one agent.
import { nice } from './words.js'

/**
 * @typedef {import('./level.js').Card} Card
 * @typedef {{ name: string, addresses?: Record<string, string[]>, openTo?: Record<string, { sends: string[], ends: string, record: string }> }} Partner  security-guardrails/partners/NAME.yaml
 */

/** Why this agent may not call the company on its card, or an empty text. @param {Card} card @param {Partner | undefined} partner @param {string} today */
export function whyClosed(card, partner, today) {
  const { partner: name } = card.model
  // `pave partner request` opens a company to an app. For an agent it can't yet, so we say what works today.
  const ask = `Ask Security with a pull request in security-guardrails: partners/${name}.yaml needs a line agent/${card.name}. For an app it is pave partner request.`
  if (!partner) return `There is no partner ${name}. ${ask}`
  const open = partner.openTo?.[`agent/${card.name}`]
  if (!open) return `${nice(name)} is not open to agent/${card.name}. ${ask}`
  if (open.ends < today) return `${nice(name)} was open to agent/${card.name} until ${open.ends}. ${ask}`
  return ''
}
