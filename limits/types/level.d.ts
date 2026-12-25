export type Card = {
    name: string;
    owner: string;
    purpose: string;
    lead: string;
    ends: string;
    model: {
        name: string;
        partner: string;
        instructions: string;
    };
    may: string[];
    levels: Record<string, Record<string, number | string>>;
    limits: {
        tries: number | string;
        time: string;
        budget: string;
    };
    handsOverTo: string;
};
export type Tests = {
    agent: string;
    day: string;
    model: string;
    instructions: string;
    digest: string;
    standIn: boolean;
    tasks: number;
    good: number;
    rounds: number;
    ordersFollowed: number;
    kinds: Record<string, {
        tasks: number;
        good: number;
    }>;
    cost: string;
};
export type Standing = {
    today: string;
    lead: boolean;
    tests?: Tests[];
    digest?: string;
    paused?: {
        by: string;
        reason: string;
    } | null;
    mistakes?: {
        work: string;
        record: string;
    }[];
    practice?: boolean;
};
export type Level = {
    level: 0 | 1 | 2 | 3;
    card: 0 | 1 | 2 | 3;
    why: string;
};
export type Answer = {
    ok: true;
    message: string;
} | {
    ok: false;
    exit: 5 | 6 | 10;
    message: string;
    waitsFor?: string;
};
/**
 * @typedef {{
 *   name: string, owner: string, purpose: string, lead: string, ends: string,
 *   model: { name: string, partner: string, instructions: string }, may: string[],
 *   levels: Record<string, Record<string, number | string>>,
 *   limits: { tries: number | string, time: string, budget: string }, handsOverTo: string
 * }} Card  platform-agents/NAME/agent.yaml, as it stands on main
 * @typedef {{
 *   agent: string, day: string, model: string, instructions: string, digest: string, standIn: boolean,
 *   tasks: number, good: number, rounds: number, ordersFollowed: number, kinds: Record<string, { tasks: number, good: number }>, cost: string
 * }} Tests  one file in platform-agents/NAME/tests/results
 * @typedef {{
 *   today: string,
 *   lead: boolean,
 *   tests?: Tests[],
 *   digest?: string,
 *   paused?: { by: string, reason: string } | null,
 *   mistakes?: { work: string, record: string }[],
 *   practice?: boolean
 * }} Standing  what Pave knows beside the card. practice: this task plays in a practice repository, where nothing is real and the tests are done. lead: is the lead still in the team? digest: of the instructions on main. mistakes: serious ones since the last step up
 * @typedef {{ level: 0 | 1 | 2 | 3, card: 0 | 1 | 2 | 3, why: string }} Level  why is empty when the level of the card counts
 * @typedef {{ ok: true, message: string } | { ok: false, exit: 5 | 6 | 10, message: string, waitsFor?: string }} Answer  exit is the code of the command: 5 not yours, 6 above a limit, 10 waits for a person
 */
/** Why an agent starts nothing at all now, or an empty text. @param {Card} card @param {Standing} standing */
export declare function whyItRests(card: Card, standing: Standing): string;
/**
 * Whom does Pave's clock ask about this card today, and what? Undefined on most days.
 * @param {Card} card @param {string} today @param {string[]} people of the team that owns it, whoever leads the team first
 * @returns {{ person: string | undefined, question: string } | undefined}
 */
export declare function whoIsAsked(card: Card, today: string, people: string[]): {
    person: string | undefined;
    question: string;
} | undefined;
/** Have the tests passed with exactly this model and these instructions? Empty when they have. @param {Card} card @param {Standing} standing */
export declare function whyUntested(card: Card, standing: Standing): string;
/** @param {Tests} test */
export declare const passed: (test: Tests) => boolean;
/** The level that counts now. @param {Card} card @param {string} work @param {string} team @param {Standing} standing @returns {Level} */
export declare function levelOf(card: Card, work: string, team: string, standing: Standing): Level;
/** May it take this step? @param {Card} card @param {string} step @param {string} work @param {string} team @param {Standing} standing @returns {Answer} */
export declare function mayStep(card: Card, step: string, work: string, team: string, standing: Standing): Answer;
/**
 * What everybody can see about an agent: one entry of GET /v1/agents, as the contract wants it.
 * @param {Card} card @param {Standing} standing @param {string} [record] the run record that stopped it, when it is paused
 */
export declare function aboutAgent(card: Card, standing: Standing, record?: string): {
    name: string;
    team: string;
    lead: string;
    purpose: string;
    level: number;
    levels: Record<string, Record<string, number>>;
    counts: boolean;
    why?: string | undefined;
    paused?: string | undefined;
};
