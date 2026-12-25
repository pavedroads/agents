export type Base = {
    name: string;
    mended: boolean;
};
export type App = {
    app: string;
    bases: string[];
    pullRequest: 'none' | 'dependabot' | 'agent' | 'merged';
    live: boolean;
};
export type Start = {
    repository: string;
    about: string;
};
/**
 * @typedef {{ name: string, mended: boolean }} Base  mended: the new image is made, tested and signed
 * @typedef {{ app: string, bases: string[], pullRequest: 'none' | 'dependabot' | 'agent' | 'merged', live: boolean }} App  live: production runs the mended image
 * @typedef {{ repository: string, about: string }} Start
 */
/**
 * A flaw is mended once, at its root. Only then does each app that stands on it get a task of its own.
 * @param {Base[]} bases the bases that have the flaw @param {App[]} apps @returns {Start[]}
 */
export declare function tasksFor(bases: Base[], apps: App[]): Start[];
/**
 * Merged is not gone. A finding closes once no production runs the old image any more, and an approver put each one there.
 * @param {App[]} apps @param {{ millionths: number, minutes: number }[]} tasks what each one cost
 * @returns {{ closed: boolean, message: string }}
 */
export declare function flawEnds(apps: App[], tasks: {
    millionths: number;
    minutes: number;
}[]): {
    closed: boolean;
    message: string;
};
