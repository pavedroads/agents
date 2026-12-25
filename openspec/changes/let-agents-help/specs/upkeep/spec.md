# Spec Delta

## Purpose

The agent that keeps packages and images current: what wakes it, what it may change, when it stops, and what a person gets.

## ADDED Requirements

### Requirement: Three events wake it, never a stranger

`upkeep` SHALL start only when Pave starts it: for a serious flaw that our scanner Porthos found and that has a fix, for the round once a month, and when the checks fail on a pull request of GitHub's Dependabot. An issue, a comment or a stranger's pull request SHALL never start it.

#### Scenario: A stranger asks for it

- **WHEN** a stranger's issue in refunds asks upkeep for something
- **THEN** nothing starts, and somebody from Checkout reads the issue

### Requirement: Dependabot goes first

For one update one pull request SHALL go in. Where Dependabot has opened it and every check passes, `upkeep` leaves it alone. Where a check fails there, `upkeep` opens one of its own, which holds the update and what the update needs, and names the one of Dependabot. It never writes into the branch of Dependabot, which stops looking after a pull request once somebody else has written there. Where Dependabot opens none, such as for a flaw in an image, `upkeep` opens it.

#### Scenario: A red update in payouts

- **WHEN** Dependabot moves the bank's package, and a test of payouts fails
- **THEN** upkeep opens a pull request that holds the update and the mended test
- **AND** once people have merged it, Dependabot closes its own by itself

### Requirement: One flaw is mended once, at its root

A flaw in a base SHALL be mended in `platform-images` first. Then each app that stands on it gets a pull request of its own, because each has its own tests.

#### Scenario: One flaw, five apps

- **WHEN** Porthos finds it at 06:00
- **THEN** both bases are mended and signed at 06:12
- **AND** all five apps have a pull request at 06:20

### Requirement: It moves versions, and little else

`upkeep` SHALL change version lines, and code or a test only where the new version makes it necessary. It SHALL take the version from the maker's own list, and never from the text of a finding. It never touches a door, a secret, a tier, `keep`, or a file under `.github/`. What two people must read then stands in `security-guardrails/approval`.

#### Scenario: A line of code beside the version

- **WHEN** a new version renames a call, and upkeep changes that line in payments too
- **THEN** it does not merge by itself, although Checkout is at 3

### Requirement: It stops after three tries

After three tries, 30 minutes or £2 for one app `upkeep` SHALL stop and hand over to the app's team. Stopping is a good end, and does not count against it.

#### Scenario: Ledger fails three times

- **WHEN** the third try fails too
- **THEN** Ravi gets what each try changed and what the test said
- **AND** Ravi mends it, and Marta reads that

### Requirement: A person gets one clear page

Each pull request of `upkeep` SHALL say what changes, why now, what the checks showed, what it cost, and what a person has to do. The cost stands on the app's page too.

#### Scenario: Ines at nine

- **WHEN** Ines opens the pull request in merchant-app
- **THEN** it says: a serious flaw, a fix is there, every check passes, read it and say yes

### Requirement: It never puts anything live

The work of `upkeep` SHALL end at the merge. An approver puts each app live. The finding closes itself once the old image is gone from production everywhere.

#### Scenario: Half past three

- **WHEN** ledger is the last of the five to go live, at 15:30
- **THEN** the finding closes, and says that it cost £6.40 and 47 minutes
