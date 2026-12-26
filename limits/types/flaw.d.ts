export type Base = {
    name: string;
    mended: boolean;
};
export type Update = 'none' | 'dependabot' | 'agent' | 'merged' | 'live';
export type App = {
    app: string;
    repository: string;
    bases: Record<string, Update>;
};
export type Start = {
    repository: string;
    about: string;
};
/**
 * @typedef {{ name: string, mended: boolean }} Base  mended: the new image is made, tested and signed
 * @typedef {'none' | 'dependabot' | 'agent' | 'merged' | 'live'} Update  who has opened a pull request, or how far it is. live: production runs the mended image
 * @typedef {{ app: string, repository: string, bases: Record<string, Update> }} App  repository: where its code lies, as company-org says it. bases: each one with the flaw that this app stands on
 * @typedef {{ repository: string, about: string }} Start
 */
/**
 * A flaw is mended once, at its root. As soon as a base is mended, each app that stands on it gets a task for it, and waits for no other base.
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
