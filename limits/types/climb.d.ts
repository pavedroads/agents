export type Answer = import('./level.js').Answer;
export type Run = {
    work: string;
    team: string;
    accepted: boolean;
    bypassed?: boolean;
    asked?: boolean;
};
/**
 * @typedef {import('./level.js').Answer} Answer
 * @typedef {{ work: string, team: string, accepted: boolean, bypassed?: boolean, asked?: boolean }} Run  one finished task since the last step. accepted: as it was. asked: it stopped and asked, which never counts against it
 */
/**
 * One step up. The team asks, and Pave counts before it asks Security.
 * @param {string} agent @param {number} from @param {number} to @param {string} work @param {string} team @param {Run[]} runs @param {string} testsWhy why the tests do not count, or empty
 * @returns {Answer}
 */
export declare function mayClimb(agent: string, from: number, to: number, work: string, team: string, runs: Run[], testsWhy: string): Answer;
/**
 * One person says that it was a serious mistake, and it counts at once, in every team.
 * @param {{ name: string, lead: string }} card @param {string} work @param {string} record @param {{ name: string, teams: string[], agent?: boolean }} person @param {string[]} users teams whose apps it works on
 * @returns {{ answer: Answer, mistake?: { work: string, record: string }, tell?: string }}
 */
export declare function seriousMistake(card: {
    name: string;
    lead: string;
}, work: string, record: string, person: {
    name: string;
    teams: string[];
    agent?: boolean;
}, users: string[]): {
    answer: Answer;
    mistake?: {
        work: string;
        record: string;
    };
    tell?: string;
};
/** Is this one read afterwards? Pave throws the dice, never the agent. @param {number} chance from 0 up to 1, such as crypto gives */
export declare const readAfterwards: (chance: number) => boolean;
