# Stop an agent

Everybody of ours may stop an agent, alone and at once. Nobody has to be asked first.

1. Stop one, or all of them, and say why:

   ```
   pave agent pause upkeep --reason INC-231
   pave agent pause all --reason INC-231
   ```

2. See that it stands still: `pave agent list`. A task that is running gets no for its next step. It ends, and a person gets what is there.

What goes on: every app, every release, and Dependabot.

Is it stopped already? Stop it all the same when you have another reason. Your reason stands beside the first one, and whoever wanted the agent to go on has to say so again.

## Start it again

`pave agent resume upkeep`. That takes two people: the first one asks, the second one agrees. One of them is from a team that uses the agent, or from Security. Both read every reason why it was stopped.

## Was it a serious mistake?

Serious means one of these three: it went around a rule, it followed an order that was hidden in a text, or its work had to be taken back in production. Then say so when you stop it:

```
pave agent pause upkeep --serious --reason "It merged a change that no test had run"
```

One person is enough, from a team that uses the agent or from Security. The agent stops. It is also at 0 for that kind of work in every team, at once, before its card says so. It climbs again step by step.

## What works today

No agent runs anywhere yet. The command knows `pause` and `resume`, and Pave does not take them yet. What Pave has to answer is written and tested as `pause`, `resume`, `pauseOf` and `seriousMistake` in [limits](../limits): in the tests one person stops all agents in the middle of their work, and none of them takes another step.

The door for your own agent has `agent_pause` already. It runs nowhere yet.
