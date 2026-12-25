export { levels, models } from './data.js';
export { aboutAgent, levelOf, mayStep, passed, whoIsAsked, whyItRests, whyUntested } from './level.js';
export { mayChange, mayWake, wakes } from './change.js';
export { onlyVersions } from './lines.js';
export { flawEnds, tasksFor } from './flaw.js';
export { pause, pauseOf, resume, usersOf } from './switch.js';
export { mayClimb, readAfterwards, seriousMistake } from './climb.js';
export { whyClosed } from './partner.js';
export { asPounds, dayPlus, milliseconds, nice, pounds } from './words.js';
export type Answer = import('./level.js').Answer;
export type Card = import('./level.js').Card;
export type Standing = import('./level.js').Standing;
export type Tests = import('./level.js').Tests;
export type Person = import('./switch.js').Person;
export type Switch = import('./switch.js').Switch;
/**
 * The same names for whoever writes TypeScript.
 * @typedef {import('./level.js').Answer} Answer
 * @typedef {import('./level.js').Card} Card
 * @typedef {import('./level.js').Standing} Standing
 * @typedef {import('./level.js').Tests} Tests
 * @typedef {import('./switch.js').Person} Person
 * @typedef {import('./switch.js').Switch} Switch
 */
