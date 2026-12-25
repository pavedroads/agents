# agents

Agents with a name, an owner, a last day and limits. What each one may do, how it earns more, and how one switch stops it.

Nobody has to trust a model here. What an agent may not do, it can't do: the limits sit outside it.

**No model has worked here yet.** There is no key for one. A stand-in with prepared answers plays the model, so that every limit can be tried without money. It raises no level, and every agent stands at 0.

## What you find here

| Place | What it is |
|---|---|
| [upkeep](upkeep) | The first agent: it keeps packages and images current. Its card, what it is told, its tests |
| [levels.yaml](levels.yaml) | What each level may do, what stays at 0 for ever, and what a step up needs. A program can read it |
| [limits](limits) | The same as code, for Pave and the approval machine: may this agent take this step now? |
| [AGENTS.md](AGENTS.md) | For your own agent: what Pave offers it, and what it can never do |

## Try it in five minutes

You need Node 26.

```
npm ci
npm test
npm run check
```

`npm run check` reads every card and says what is wrong, with the file and the line.

## Use it in a program

```js
import { mayStep, mayChange } from '@pavedroads/agents'

mayStep(card, 'merge', 'update-dependencies', 'merchants', { today, lead: true, tests, digest, paused: null })
// { ok: false, exit: 10, waitsFor: 'merchants', message: 'Merchants has upkeep at 2, so a person reads this and says yes.' }
```

## Where the rest is

- [Why and what](openspec/changes/let-agents-help/proposal.md), [how](openspec/changes/let-agents-help/design.md), and [what is done and what is not](openspec/changes/let-agents-help/tasks.md).
- [Stop an agent](docs/stop-an-agent.md).
- The form of a card is agreed in [specs](https://github.com/pavedroads/specs). Pave, the only door for an agent, is [here](https://github.com/pavedroads/pave).

Versions are made by Pave from the pull requests that are merged. This repository belongs to Platform and is part of [Paved Roads](https://github.com/pavedroads), a small and complete example of a developer platform. Licence: [MIT](LICENSE).
