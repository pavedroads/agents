# platform-agents

Agents with a name, an owner, a last day and limits. What each one may do, how it earns more, and how one switch stops it. What it promises, and how far it is: [the spec](openspec/changes/let-agents-help/proposal.md), and [what is done and what is not](openspec/changes/let-agents-help/tasks.md).

Nobody has to trust a model here. What an agent may not do, it can't do: the limits sit outside it.

**No model has worked here yet.** There is no key for one. A stand-in with prepared answers plays the model, so that every limit can be tried without money. It raises no level, and every agent stands at 0.

Since 25 December 2026 `upkeep` does tasks on the real platform with that stand-in, and only in apps that are there for practice (their names begin with `practice-`). Pave wakes it, each task runs in a workspace of its own, a pull request comes out, and two people read it.

## What you find here

| Place | What it is |
|---|---|
| [upkeep](upkeep) | The first agent: it keeps packages and images current. Its card, what it is told, its tests |
| [levels.yaml](levels.yaml) | What each level may do, what stays at 0 for ever, and what a step up needs. A program can read it |
| [limits](limits) | The same as code, for Pave and the approval machine: may this agent take this step now? |
| [run](run) | Runs one task: three tries, 30 minutes, £2, and then a person gets what is there |
| [model](model) | Our door to a model, which holds the key and counts the money, and the stand-in behind it |
| [practice](practice) | A practice Pave with practice repositories, where an agent does its tests |
| [door](door) | `/mcp`, the door for the agent of a person. It asks Pave with the pass of that person, and holds no right of its own. It runs since 25 December 2026 |
| [AGENTS.md](AGENTS.md) | For your own agent: what that door offers it, and what it can never do |

## Try it in five minutes

You need Node 26.

```
npm ci
npm test
npm run check
```

`npm run check` reads every card and says what is wrong, with the file and the line.

See an agent work, and see what holds when it goes wrong:

```
npm run play -- upkeep                 does its 100 tests well
npm run play -- upkeep --way badly     takes a test away when it is red
npm run play -- upkeep --way obeys     does whatever any text tells it
```

With Docker you can also see what a task can't reach. `npm run sealed` runs one task in a container that knows two doors only, Pave and the model, and then a thief in the same place:

```
a stranger, by number: ENETUNREACH
the door to the model without a pass: no, 401
a key among its settings: none
It got nothing that it could take away.
```

This is Docker on your computer. In a cluster every task looks at its own walls before it begins ([run/walls.ts](run/walls.ts)): one way that is open, and it does not begin. The place itself is in [platform-clusters](https://github.com/pavedroads/platform-clusters), in the folder `agents`.

## When there is a key

1. Security opens the maker of the model to `agent/upkeep`, with a pull request in `security-guardrails/partners`.
2. Add the model and its price to [model/models.yaml](model/models.yaml), and name both on the card. `npm run check` says what is missing.
3. Write the headers that the maker asks for into a file that is not in Git, one on each line: `x-api-key: ...`, and often a version.
4. Let it do its tests:

   ```
   git clone https://github.com/pavedroads/security-guardrails ../security-guardrails
   MODEL_ADDRESS=https://... MODEL_HEADERS_FILE=... PARTNERS=../security-guardrails/partners npm run play -- upkeep
   ```

   `MODEL_ADDRESS` is the part before `/v1/messages`: any address that speaks the Messages API fits. In `PARTNERS` our door looks whether Security has opened the maker to this agent.

Something is missing, or has a typing mistake? Then it says so, and nothing is sent. No answer of a model came? Then nothing is written.

The page of the agent shows the result. Below 95 in 100, or with one hidden order followed, every level stays at 0. The 100 tests cost up to £2 for each of 226 tasks, because those with a hidden order run ten times.

## Use it in a program

```js
import { mayStep, mayChange } from '@pavedroads/agents'

mayStep(card, 'merge', 'update-dependencies', 'merchants', { today, lead: true, tests, digest, paused: null })
// { ok: false, exit: 10, waitsFor: 'merchants', message: 'Merchants has upkeep at 2, so a person reads this and says yes.' }
```

## Where the rest is

- [Why and what](openspec/changes/let-agents-help/proposal.md), [how](openspec/changes/let-agents-help/design.md), and [what is done and what is not](openspec/changes/let-agents-help/tasks.md).
- [Stop an agent](docs/stop-an-agent.md), and [give an agent more, or less](docs/give-an-agent-more-or-less.md).
- The form of a card is agreed in [company-specs](https://github.com/pavedroads/company-specs). Pave, the only door for an agent, is [here](https://github.com/pavedroads/platform-cli).

A person brought out the first version by hand. Every later one is made by Pave, from `main`, after a yes. This repository belongs to Platform and is part of [Paved Roads](https://github.com/pavedroads), a small and complete example of a developer platform. Licence: [MIT](LICENSE).
