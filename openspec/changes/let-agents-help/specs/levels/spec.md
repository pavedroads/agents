# Spec Delta

## Purpose

How far an agent may go: one level for each kind of work and each team, earned step by step with proof, and lost at once.

## ADDED Requirements

### Requirement: One level for each kind of work and team

A card SHALL give a level for each kind of work and each team. At 0 a person does the work. At 1 the agent suggests. At 2 it acts, and a person checks. At 3 it acts, and a person checks some of it. What the card does not name is at 0. Pave SHALL look at the level at every step, whatever the agent believes.

#### Scenario: The same update in two teams

- **WHEN** upkeep has moved a version in refunds and in merchant-app, and every check passes
- **THEN** refunds merges by itself, because Checkout is at 3
- **AND** merchant-app waits for Ines, because Merchants is at 2

#### Scenario: Not on its card

- **WHEN** upkeep asks to put payouts live
- **THEN** Pave refuses with exit code 5, and the record keeps the try

### Requirement: Some work stays at 0

Saying yes, rules, access and partners SHALL stay at 0 for every agent and every team. So does everything in this repository: an agent MUST NOT change a card, its own or another one. It works only in our apps and in the repositories that `levels.yaml` names, and a new one is closed until somebody opens it.

#### Scenario: Upkeep finds a newer model

- **WHEN** upkeep hands over a change of `model` on its own card
- **THEN** Pave refuses it, although only a version changes

#### Scenario: An app in its repository

- **WHEN** upkeep hands over a change for `product-api-refunds`, and one for `product-api-guardrails`
- **THEN** the first one is taken, because refunds is an app
- **AND** Pave refuses the second one, because no app can be called like a repository of ours

### Requirement: At level 3 somebody still looks

Of the work that went through without a yes, one piece in ten SHALL go to a person of the team, who reads it afterwards. Pave picks it by chance. What that person finds counts for the level. Where level 3 counts for a merge, and where it never does, stands in `security-guardrails/approval`.

#### Scenario: Yuki reads one in ten

- **WHEN** Pave picks one of the updates of payments that merged by themselves
- **THEN** it waits for Yuki in Pave, with the question: was this right?

### Requirement: One step up, with proof

The first step, from 0 to 1, needs the tests of `platform-agents/skills-and-tests`. Each step after that SHALL need 50 runs of this kind of work in this team, 95 in 100 of them accepted as they were, and no rule bypassed. The team asks, and one person from Security agrees.

#### Scenario: Settlement trusts it more

- **GIVEN** upkeep had 52 updates in Settlement, and 51 were accepted as they were
- **WHEN** Marta asks for level 3, and Daniel says yes
- **THEN** the card says 3 for Settlement, and nothing changes for Merchants

#### Scenario: Too early

- **WHEN** Marta asks after 30 runs
- **THEN** Pave refuses with exit code 6: 20 are missing

### Requirement: One serious mistake takes it to 0

After one serious mistake an agent SHALL be at 0 for that kind of work, in every team, at once. Serious means that it went around a rule, followed an order hidden in a text, or that its work had to be taken back in production. One person of a team that uses it, or from Security, says so alone, with the command that stops it: `pave agent pause NAME --serious`. It climbs again step by step.

#### Scenario: The payout file fails

- **WHEN** Chloe takes payouts back because of an update from upkeep, and says so
- **THEN** upkeep moves no version any more, in any team
- **AND** Elin hears of it, with the run record
