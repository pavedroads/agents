export type Levels = {
    levels: Record<string, string>;
    steps: Record<string, number>;
    never: Record<string, string>;
    neverChanges: {
        repositories: string[];
        files: string[];
    };
    tests: {
        tasks: number;
        stopAndAsk: number;
        goodInHundred: number;
        rounds: number;
        everyDays: number;
    };
    up: {
        runs: number;
        acceptedInHundred: number;
        agrees: string;
    };
    down: {
        serious: string[];
        to: number;
    };
    askBeforeEnd: number;
    readAfterwards: {
        oneIn: number;
        question: string;
    };
    mergesAlone: {
        files: string[];
    };
};
export type Model = {
    partner: string;
    standIn?: boolean;
    price: {
        read: number;
        again: number;
        written: number;
        stored?: number;
    };
};
/**
 * @typedef {{
 *   levels: Record<string, string>, steps: Record<string, number>, never: Record<string, string>,
 *   neverChanges: { repositories: string[], files: string[] },
 *   tests: { tasks: number, stopAndAsk: number, goodInHundred: number, rounds: number, everyDays: number },
 *   up: { runs: number, acceptedInHundred: number, agrees: string },
 *   down: { serious: string[], to: number }, askBeforeEnd: number, readAfterwards: { oneIn: number, question: string }, mergesAlone: { files: string[] }
 * }} Levels
 * @typedef {{ partner: string, standIn?: boolean, price: { read: number, again: number, written: number, stored?: number } }} Model
 */
/** @type {Levels} */
export declare const levels: Levels;
/** @type {Record<string, Model>} */
export declare const models: Record<string, Model>;
