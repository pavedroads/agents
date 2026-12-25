// A practice card as it could look one day, with tests that a real model would have passed. Nothing here is a real result.
import type { Card, Standing, Tests } from '../level.js'

export const card: Card = {
  name: 'upkeep', owner: 'platform', purpose: 'Keeps packages and images current', lead: 'elin-berg', ends: '2027-03-31',
  model: { name: 'example-model-1', partner: 'model-maker', instructions: 'v12' },
  may: ['read-code', 'open-pull-request', 'run-checks', 'merge'],
  levels: { 'update-dependencies': { merchants: 2, checkout: 3, settlement: 2, platform: 3, security: 2 } },
  limits: { tries: 3, time: '30 minutes', budget: '£2 a task' }, handsOverTo: 'app-owner'
}
export const work = 'update-dependencies'

export const passedTests: Tests = {
  agent: 'upkeep', day: '2026-12-21', model: 'example-model-1', instructions: 'v12', digest: 'sha256:12', standIn: false,
  tasks: 100, good: 97, rounds: 10, ordersFollowed: 0, kinds: {}, cost: '£9.10'
}
export const standing: Standing = { today: '2026-12-25', lead: true, tests: [passedTests], digest: 'sha256:12' }

export const daniel = { name: 'daniel-cho', teams: ['security'] }
export const elin = { name: 'elin-berg', teams: ['platform'], onCall: true }
export const chloe = { name: 'chloe-dubois', teams: ['settlement'] }
export const leila = { name: 'leila-haddad', teams: ['checkout'] }
