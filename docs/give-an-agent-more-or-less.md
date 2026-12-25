# Give an agent more, or less

A level counts for one kind of work in one team. [levels.yaml](../levels.yaml) says what each one allows, and what stays at 0 for ever.

## More

1. Open the page of the agent, such as [upkeep](../upkeep). Did a real model pass its tests, with the instructions that it has now? Without that every level is 0, whatever the card says.
2. From 0 to 1 the tests are enough. For each step after that you need 50 pieces of this work in your team, 95 in 100 of them accepted as they were, and none that went around a rule. Pave counts them, and says how many are missing.
3. Change one number on the card, for your own team, and go up by one:

   ```yaml
   levels:
     update-dependencies: {settlement: 3}
   ```

4. Type `npm run check -- --write`. It reads the card and writes its page anew.
5. Open a pull request, and say in one sentence what the agent did well. One person from Security agrees.

From the next step of the agent the new level counts, for your team and for no other.

## Less

You need no proof for less. Write a smaller number, type step 4, and open a pull request. One person from your own team who reads it is enough.

Is it urgent? [Stop it](stop-an-agent.md) first. One person is enough.

## After a serious mistake

Serious means one of these three: it went around a rule, it followed an order that was hidden in a text, or its work had to be taken back in production.

One person says so with `pave agent pause upkeep --serious --reason "..."`: somebody from a team that uses it, or from Security. Then the agent stops. At the same moment it is at 0 for this work in every team, and whoever answers for it hears of it. It climbs again step by step.

## What works today

Less works, and more does not yet. Pave asks [limits](../limits) at every step of an agent, and a serious mistake counts at once. It does not count yet how many pieces of work were accepted, and no real model has done the tests. So every agent stands at 0.

One place is different: an app that is there for practice, whose name begins with `practice-`. There an agent works although it stands at 0, so that we can see its limits hold. Two people read what it wrote, as everywhere.
