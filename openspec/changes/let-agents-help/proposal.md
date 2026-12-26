# Proposal

## Why

A team of five can't keep every package and image current by hand, and a serious flaw does not wait. An AI agent can do this work. But no maker can promise that a model tells an order from the text it reads, so its limits have to sit outside it, and it gets more trust only with proof.

## What Changes

- A card for each agent: who answers for it, what it may do, its levels, its limits and its last day
- A sealed workspace for each task, thrown away afterwards
- Instructions as files with a version, and tests with orders hidden in them
- A stand-in for the model, until there is a key
- Levels from 0 to 3 for each kind of work and each team: a slow way up, and down at once
- `upkeep`, the first agent, which keeps packages and images current
- One switch that stops one agent, or all: `pave agent pause`

## Capabilities

### New Capabilities

- `identity-and-limits`: who an agent is, what no card can hold, its workspace, its three limits, its last day and the switch
- `levels`: 0 to 3, how a level goes up and down, and what stays at 0
- `skills-and-tests`: what an agent is told, the tests before real work, a new model, and why a text is never an order
- `upkeep`: what wakes this agent, what it may change, when it stops, and what a person gets

### Modified Capabilities

None. This is the first change.

## Impact

- Owner: Platform. One person writes, another one from Platform agrees, and an agent is never one of them.
- Leans on `company-specs/agent-card`, `platform-cli/agent-door`, `platform-cli/clock`, `security-guardrails/approval`, `security-guardrails/partners` and `security-scanning/findings`.
- A key for a model costs money, and there is none yet. Until the owner gives one and Security agrees to its maker, everything is tried with the stand-in. The platform is complete without agents: GitHub's Dependabot goes on, and people do the rest.
- An agent gets nothing that a person did not get first.
