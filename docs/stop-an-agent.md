# Stop an agent

One person is enough: from the team of the agent, from Security, or on call. Nobody has to be asked first.

1. Stop one, or all of them, and say why:

   ```
   pave agent pause upkeep --reason INC-231
   pave agent pause all --reason INC-231
   ```

2. See that it stands still: `pave agent list`. A task that is running gets no for its next step. It ends, and a person gets what is there.

What goes on: every app, every release, and Dependabot.

Starting again takes two people. The first one asks, the second one agrees: `pave agent resume upkeep`.

Was it a serious mistake? Say so, with the run record. Then the agent is at 0 for that kind of work in every team, and climbs again step by step.

## What works today

No agent runs anywhere yet, and Pave does not take these commands yet. What they will do is written and tested as `pause`, `resume` and `pauseOf` in [limits](../limits): in the tests one person stops all agents in the middle of their work, and none of them takes another step.

The door for your own agent has `agent_pause` already. Until Pave takes it, the answer is a no.
