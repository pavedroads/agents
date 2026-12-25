# Design

## Context

The first agent keeps things current. That work comes every week, is easy to check, and nobody enjoys it. Pave, our own command and API, is the only door for an agent (`platform-pave/agent-door`). No agent has worked for us yet, there is no key for a model, and all numbers here are limits that we set, not measurements.

## Goals / Non-Goals

**Goals:** nobody has to trust a model. What an agent may not do, it can't do. A person can see each step, and stop it.

**Non-Goals:** an agent on somebody's laptop, which counts as that person. An agent that customers talk to: that is an app like any other. A model of our own.

## Decisions

**The limits sit outside the model.** Pave reads the card at every step, and the workspace has two doors only. A sentence such as "never open a door" in the instructions is good advice, not a limit. Looked at: a second model that watches the first. The same text can fool both.

**The workspace is one pod in the cluster `platform`,** made for one task and thrown away. Pave does not make it. A small program there, the place, asks Pave every five seconds which tasks are open (`platform-clusters/agents`). So nothing from outside calls into it, and Pave needs no right in a cluster. The demo has little room (`platform-clusters/demo-machine`), so two tasks run at once and the next one waits. There is nothing in it to steal: two passes, ten minutes long, each for one door and for this task only. A second wall (gVisor) between its programs and the machine is still missing. Looked at:
- OpenRiti's module `agent-sandbox`, in the non-production cluster. It keeps a pool of workspaces ready and has a program of its own for that. We need two at once, and in that cluster the apps are the neighbours. Nobody has tried it here.
- GitHub's own agent workflows. They share the idea that an agent only hands over. But they would put the model's key into GitHub, and a second set of limits beside Pave's.
- One agent that never ends. It keeps what it has read, so one bad text would stay with it.

**A try is one run of the app's checks.** The agent hands its change to Pave, GitHub's machines build and test it, and the agent reads what came out. So a strange package never runs beside the agent. The checks take up to 10 minutes, so three tries and 30 minutes belong together.

**The money is counted at the model's door.** This is OpenRiti's AI gateway module. It holds the key, counts each call for its task, and stops answering at £2.

**Until there is a key, a stand-in answers at the model's door.** It is a small program of ours with four ways to behave: it does well, it does badly, it never ends, or it obeys whatever it reads. So each limit is tried against something worse than a real model, at no cost. On the card it is an invented company that Security opens to `agent/upkeep`, as another program of ours plays the bank. It can't show whether a model does the work well, so it raises no level.

**From 0 to 1 by tests.** At 0 an agent does nothing, so nobody could ever count 50 runs.

**Down to 0, not one step.** One step down from 3 is 2, and there it still acts. One person can do it alone (`security-guardrails/approval`): Pave refuses the agent's next step at once, and the card follows.

**No agent changes this repository.** `model` and `instructions` look like version lines, and Platform is at level 3 for updates. So `upkeep` could have given itself another model while nobody looked. Pave refuses that, and `security-guardrails/approval` asks two of us even for a version line here.

**One agent has one job.** A second job is a second card with tests of its own. Looked at: one agent for everything, which would need the rights of all.

**An agent sees what a stranger sees,** plus what the checks said. Nearly all our repositories are public. Lines from production go only to the agent that answers a person, with that person's rights.

## Risks / Trade-offs

- [The model follows a hidden order] → The worst that comes out is a bad pull request. The checks, the waiting days, our scanner Porthos and a person stand behind it.
- [People trust it too much] → One piece in ten is read afterwards, with a question to answer.
- [The tests get too easy] → Every mistake in real work becomes a new test.
- [The company behind the model is down, or ends the model] → Dependabot goes on and people do the rest. The card names another model, and the tests decide.
- [An agent costs more than it saves] → The cost of each task stands on the page of its app. Platform compares it every month.

## Not tried yet

- gVisor on our small clusters.
- Stopping a running task, by the switch and by money.
- Working on a pull request of Dependabot without Dependabot giving it up. GitHub describes `[dependabot skip]` for this.
- Everything that needs a real model: the hidden orders, how many tasks end well, and what one costs.

## Open Questions

- Which model? One from a company needs an account and costs money for each task. A free one needs a computer of its own, because the demo's is full (`platform-clusters/demo-machine`), and may not pass the tests. Until the owner has decided, the stand-in stays.
