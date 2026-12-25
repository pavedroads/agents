/** elin-berg becomes Elin Berg, and platform becomes Platform. @param {string} name */
export declare const nice: (name: string) => string;
/** Money is counted in whole millionths of a pound, so that no sum is ever rounded. @param {string} text such as "£2 a task" */
export declare function pounds(text: string): number;
/** Millionths as pounds and pence. A part of a penny counts as a penny. @param {number} millionths */
export declare function asPounds(millionths: number): string;
/** @param {string} text such as "30 minutes" */
export declare function milliseconds(text: string): number;
/** The day so many days before or after another one. @param {string} day such as 2027-03-31 @param {number} days */
export declare const dayPlus: (day: string, days: number) => string;
