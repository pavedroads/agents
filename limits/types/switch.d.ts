export type Answer = import('./level.js').Answer;
export type Person = {
    name: string;
    teams: string[];
    onCall?: boolean;
    agent?: boolean;
};
export type Pause = {
    by: string;
    reason: string;
    at: string;
    again?: string;
};
export type Switch = Record<string, Pause>;
/** The pause that counts for this agent, if there is one. @param {Switch} now @param {string} agent */
export declare const pauseOf: (now: Switch, agent: string) => Pause;
/**
 * @param {Switch} now @param {string} agent a name, or all @param {string} owner @param {Person} person @param {string} reason @param {string} at
 * @returns {{ answer: Answer, now: Switch }}
 */
export declare function pause(now: Switch, agent: string, owner: string, person: Person, reason: string, at: string): {
    answer: Answer;
    now: Switch;
};
/**
 * The first person asks, the second one starts it again.
 * @param {Switch} now @param {string} agent @param {string} owner @param {Person} person
 * @returns {{ answer: Answer, now: Switch }}
 */
export declare function resume(now: Switch, agent: string, owner: string, person: Person): {
    answer: Answer;
    now: Switch;
};
