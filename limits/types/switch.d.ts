export type Answer = import('./level.js').Answer;
export type Card = import('./level.js').Card;
export type Person = {
    name: string;
    teams: string[];
    agent?: boolean;
};
export type Stop = {
    by: string;
    reason: string;
    at: string;
};
export type Pause = Stop & {
    more?: Stop[];
    again?: {
        by: string;
        fits: boolean;
    };
};
export type Switch = Record<string, Pause>;
/** The pause that counts for this agent, if there is one. @param {Switch} now @param {string} agent */
export declare const pauseOf: (now: Switch, agent: string) => Pause | null;
/** The teams that an agent works for, from its card. @param {Pick<Card, 'levels'>} card */
export declare const usersOf: (card: Pick<Card, 'levels'>) => string[];
/**
 * @param {Switch} now @param {string} agent a name, or all @param {Person} person @param {string} reason @param {string} at
 * @returns {{ answer: Answer, now: Switch }}
 */
export declare function pause(now: Switch, agent: string, person: Person, reason: string, at: string): {
    answer: Answer;
    now: Switch;
};
/**
 * The first person asks, the second one starts it again. One of the two knows its work: from a team that uses it, or from Security.
 * @param {Switch} now @param {string} agent @param {Pick<Card, 'name' | 'levels'>[]} cards the cards of all agents @param {Person} person
 * @returns {{ answer: Answer, now: Switch }}
 */
export declare function resume(now: Switch, agent: string, cards: Pick<Card, 'name' | 'levels'>[], person: Person): {
    answer: Answer;
    now: Switch;
};
