export type Card = import('./level.js').Card;
export type Partner = {
    name: string;
    addresses?: Record<string, string[]>;
    openTo?: Record<string, {
        sends: string[];
        ends: string;
        record: string;
    }>;
};
/**
 * @typedef {import('./level.js').Card} Card
 * @typedef {{ name: string, addresses?: Record<string, string[]>, openTo?: Record<string, { sends: string[], ends: string, record: string }> }} Partner  security-guardrails/partners/NAME.yaml
 */
/** Why this agent may not call the company on its card, or an empty text. @param {Card} card @param {Partner | undefined} partner @param {string} today */
export declare function whyClosed(card: Card, partner: Partner | undefined, today: string): string;
