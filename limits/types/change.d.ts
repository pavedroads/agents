export type Answer = import('./level.js').Answer;
/** One wrong file, and nothing of the change is taken. @param {string} repository @param {string[]} paths @returns {Answer} */
export declare function mayChange(repository: string, paths: string[]): Answer;
/** The three events that start upkeep. @type {Record<string, string>} */
export declare const wakes: Record<string, string>;
/** Only Pave wakes an agent. Who wrote the issue or the comment makes no difference. @param {{ kind: string, from: string }} event @returns {Answer} */
export declare function mayWake(event: {
    kind: string;
    from: string;
}): Answer;
