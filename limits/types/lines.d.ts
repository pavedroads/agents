export type Answer = import('./level.js').Answer;
/**
 * @param {{ path: string, before: string | null, after: string | null }[]} files every file that is not the same any more
 * @returns {Answer} ok when it may merge alone at level 3
 */
export declare function onlyVersions(files: {
    path: string;
    before: string | null;
    after: string | null;
}[]): Answer;
