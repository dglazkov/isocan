# Reviews

Standing reviews of this repo, by the personas in
[`.agents/personas/`](../../.agents/personas/) (Claude Code reads the same
files through symlinks in `.claude/agents/`). Each one is a pass by somebody
whose only job is that lens.

| Persona | The lens | Its number |
| --- | --- | --- |
| `accessibility` | Usable by somebody not using it the way you are | contrast, names, targets, alt |
| `architect` | The op vocabulary, boundaries, the isomorphism | core's runtime deps, op types |
| `copy` | The words: labels, errors, tooltips, empty states | greppable copy tells |
| `design-auditor` | Tokens, both themes, the tells of a generated interface | grader checks, colour literals |
| `journeys` | Whether it works when somebody actually uses it | **none at push time, deliberately** — it walks nightly, and a failing journey turns that run red |
| `librarian` | Whether the docs' links still lead somewhere — the first **small** persona: Haiku, $0.05 a run, hands what it cannot settle to `reviewer` | dead relative links in tracked Markdown — a **ratchet** |
| `market-researcher` | What else exists and what to take from it | **none, honestly** |
| `performance` | Whether it still feels fast | the entry chunk, bytes past the last agreed size, and what the costliest living ground adds to a frame (a recorded reading) |
| `qa-tester` | Whether the tests mean anything | eslint errors |
| `reviewer` | Whether the code says true things about itself | unused exports, undocumented exports — both **ratchets** |

**Ten, and the count is the discipline rather than a target.** The design
says four fit in a head and warns against a persona per concern; the gate it
sets is stricter and is what these pass: *a persona needs a standing number
nobody else is watching.* `market-researcher` has none and says so out loud in
`isocan persona ls` — a lens that cannot state a number is worth keeping and
worth being honest about, not worth a made-up metric.

`journeys` was the ninth and was missing from this table until 6 Sep 2026,
which is its own small lesson: a list of the lenses, kept by hand, beside a
generated index that had been naming the missing one nightly for a week.

It is also the one persona that passes the gate a different way, and the
reasoning is worth keeping where somebody adding a goal will read it.
`ratchet.mjs` runs every persona's goals **on every push**, so a goal here
would buy a ninety-second browser walk per commit — which `test/journeys.test.ts`
refuses by name. What it measures instead is real and now includes
`idle-at-rest`: whether a canvas nobody is touching is doing anything, which
was **no** for two days in September while 3,700 tests stayed green. The open
question that left was cadence, not worth: a weekly walk meant up to seven
days before that kind of fire was seen. Nightly since 8 Sep 2026, which
answered it more cheaply than walking on every release would have.

What a nightly walk still lacked was a way to count. Until 11 Sep a failing
journey left `journeys.yml` green with a commit comment beside it, and
`text-tool` failed three nights that way (9–11 Sep) with nobody looking — it
was stale, asserting the Text tool's old ending after `4a758df6` changed it on
purpose. The run now fails when a journey does. That is still a notice rather
than a gate: nothing requires the run, and it never fires on a push, so no
commit waits on it and `ratchet.mjs` never pays for a walk.

Two roles were considered and NOT added, for the same reason: **security** (the
jails are real and well-tested, but there is no standing number today, and the
architect's review already covers the boundaries) and **docs** (drift between
what the docs claim and what the code does — which is already, by name, part of
the architect's charter).

They exist because the work moves fast and the things that rot quietly —
a token nobody used, a test that asserts nothing, a dependency that stopped
being justified — are exactly the things nobody notices while shipping.

## How the memory works

Every run **reads before it looks**. The index below is the first thing a
persona opens, so a run in October knows what a run in August already
measured and can say "still true", "fixed", or "worse" instead of rediscovering
it. A finding that keeps reappearing across runs is a finding that needs a test,
not a third mention.

- **Findings** land here as `YYYY-MM-DD-<persona>.md`, and the table below is
  **generated from them** by `scripts/reviews.mjs` — it was hand-kept until
  1 Sep 2026 and had fallen four run-days behind, which meant every run in that
  stretch opened the memory it is supposed to read and found nothing after
  24 Aug. Editing it by hand is editing the wrong file; the pages are the
  source.
- **[lessons.md](lessons.md)** is different and more valuable: the standing list
  of failure modes this codebase has actually produced, each with the guard that
  now catches it. It is append-only in spirit — a lesson leaves only when the
  thing it describes has become impossible.
- **Market research** goes to [`docs/research/`](../research/) instead, which
  already exists for exactly that and has its own index.

## What makes a finding worth writing down

The same bar the `/design-audit` command holds: cite the line, or the measured
value, or the command whose output you pasted. "Improve consistency" is not a
finding. "`--chip-hover` is declared in both themes and referenced nowhere
since 0e51081" is.

Say what is GOOD too, specifically. A review with no green is a review people
stop believing, and it is the half that tells you what not to break.

## The runs

<!-- generated by scripts/reviews.mjs — do not edit between these markers -->

**921 automated runs**, newest first. **89 findings unanswered** — the only thing a run wants from a person — and 162 runs carrying a missed bound.

A missed goal is news; a broken instrument is a failure. `unanswered` is not a
backlog to be cleared for tidiness — it is the row nobody has said `accepted` or
`rejected` on yet, and a finding that keeps reappearing needs a guard rather than
a third mention.

**A finding older than 3 days with no answer fails `npm test`**
(`test/review-queue.test.ts`, #197). The column used to be ignorable, so it was
decorative: 26 findings sat here across six nights while the number one of them
described grew by a hundred kilobytes.

**13 questions have been asked 3 nights or more.**
A number that keeps missing the same bound stops being news: it is a bound to
either enforce or move, and the repetition is the argument for doing one of them.
`accepted` on the newest night does not end it — an answer that has to be given
again every week is the treadmill, not the fix.

| Asked | Bound | Nights | Now | First asked |
| --- | --- | --- | --- | --- |
| lines in the files every feature must edit | 25267 | **54** | 27252 | 2026-09-21, at 25318 |
| bytes past the last size somebody agreed to | 0 | **47** | 267 (answered) | 2026-09-08, at 3899 |
| exports with no comment above them | 253 | **22** | 271 | 2026-09-03, at 301 |
| the entry chunk a first visit downloads | 640000 | **15** | 745817 (answered) | 2026-09-03, at 648435 |
| the entry chunk a first visit downloads | 747000 | **14** | 753694 | 2026-09-20, at 750401 |
| CSS rule bodies copied word for word from elsewhere | 47 | **12** | 59 (answered) | 2026-08-31, at 49 |
| eslint errors | 0 | **7** | 2 | 2026-11-14, at 2 |
| runtime dependencies of @isocan/core | 1 | **7** | 9 (answered) | 2026-09-12, at 6 |
| lines in the files every feature must edit | 24058 | **5** | 25029 (answered) | 2026-09-15, at 25054 |
| tokens an agent reads before its first act | 3500 | **5** | 3505 | 2026-10-23, at 3505 |
| exports nothing outside their own file uses | 0 | **4** | 52 (answered) | 2026-09-03, at 25 |
| exports nothing outside their own file uses | 39 | **4** | 63 | 2026-11-30, at 65 |
| operations in the vocabulary | 46 | **4** | 47 | 2026-10-15, at 47 |

**10 personas, fired by `43 8 * * *` (persona.yml) and `17 7 * * *` (journeys.yml).** Every one declares the cadence that actually runs it.

| Persona | Says | Last ran | |
| --- | --- | --- | --- |
| accessibility | `43 8 * * *` | 2026-12-04 |  |
| architect | `43 8 * * *` | 2026-12-04 |  |
| copy | `43 8 * * *` | 2026-12-04 |  |
| design-auditor | `43 8 * * *` | 2026-12-04 |  |
| journeys | `17 7 * * *` | 2026-12-04 |  |
| librarian | `43 8 * * *` | 2026-12-04 |  |
| market-researcher | `43 8 * * *` | 2026-12-04 |  |
| performance | `43 8 * * *` | 2026-12-04 |  |
| qa-tester | `43 8 * * *` | 2026-12-04 |  |
| reviewer | `43 8 * * *` | 2026-12-04 |  |

**Of the questions each persona asked, how many a person kept.** A fold over
the outcome column and nothing else, so the only way to move it is to answer
differently. `open` is not a bad mark — it says something about the reader.

| Persona | Kept | Accepted | Rejected | Open |
| --- | --- | --- | --- | --- |
| reviewer | 100% | 4 | 0 | 2 |
| architect | 75% | 3 | 1 | 3 |
| performance | 67% | 2 | 1 | 1 |
| qa-tester | — | 0 | 0 | 1 |

| Date | Persona | Goals | Missed | Unanswered |
| --- | --- | --- | --- | --- |
| [2026-12-04](2026-12-04-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-12-04](2026-12-04-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 27252 (was 25267 on 2026-09-20) | 1 |
| [2026-12-04](2026-12-04-copy.md) | copy | 1/2 held | — | — |
| [2026-12-04](2026-12-04-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-12-04](2026-12-04-journeys.md) | journeys | no standing number | — | — |
| [2026-12-04](2026-12-04-librarian.md) | librarian | 1/1 held | — | — |
| [2026-12-04](2026-12-04-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-12-04](2026-12-04-performance.md) | performance | 4/5 held | **the entry chunk a first visit downloads** — 753694 (was 600420 on 2026-09-02) | 1 |
| [2026-12-04](2026-12-04-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-12-04](2026-12-04-reviewer.md) | reviewer | 2/3 held | **exports nothing outside their own file uses** — 63 (was 39 on 2026-09-06) | 1 |
| [2026-12-03](2026-12-03-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-12-03](2026-12-03-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 27243 (was 25267 on 2026-09-20) | 1 |
| [2026-12-03](2026-12-03-copy.md) | copy | 1/2 held | — | — |
| [2026-12-03](2026-12-03-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-12-03](2026-12-03-journeys.md) | journeys | no standing number | — | — |
| [2026-12-03](2026-12-03-librarian.md) | librarian | 1/1 held | — | — |
| [2026-12-03](2026-12-03-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-12-03](2026-12-03-performance.md) | performance | 4/5 held | **the entry chunk a first visit downloads** — 749667 (was 600420 on 2026-09-02) | 1 |
| [2026-12-03](2026-12-03-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-12-03](2026-12-03-reviewer.md) | reviewer | 1/3 held | **exports nothing outside their own file uses** — 65 (was 39 on 2026-09-06); **exports with no comment above them** — 271 (was 253 on 2026-09-02) | 2 |
| [2026-12-01](2026-12-01-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-12-01](2026-12-01-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 27245 (was 25267 on 2026-09-20) | 1 |
| [2026-12-01](2026-12-01-copy.md) | copy | 1/2 held | — | — |
| [2026-12-01](2026-12-01-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-12-01](2026-12-01-journeys.md) | journeys | no standing number | — | — |
| [2026-12-01](2026-12-01-librarian.md) | librarian | 1/1 held | — | — |
| [2026-12-01](2026-12-01-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-12-01](2026-12-01-performance.md) | performance | 4/5 held | **the entry chunk a first visit downloads** — 749667 (was 600420 on 2026-09-02) | 1 |
| [2026-12-01](2026-12-01-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-12-01](2026-12-01-reviewer.md) | reviewer | 1/3 held | **exports nothing outside their own file uses** — 65 (was 39 on 2026-09-06); **exports with no comment above them** — 271 (was 253 on 2026-09-02) | 2 |
| [2026-11-30](2026-11-30-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-30](2026-11-30-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 27245 (was 25267 on 2026-09-20) | 1 |
| [2026-11-30](2026-11-30-copy.md) | copy | 1/2 held | — | — |
| [2026-11-30](2026-11-30-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-30](2026-11-30-journeys.md) | journeys | no standing number | — | — |
| [2026-11-30](2026-11-30-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-30](2026-11-30-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-30](2026-11-30-performance.md) | performance | 4/5 held | **the entry chunk a first visit downloads** — 749667 (was 600420 on 2026-09-02) | 1 |
| [2026-11-30](2026-11-30-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-11-30](2026-11-30-reviewer.md) | reviewer | 1/3 held | **exports nothing outside their own file uses** — 65 (was 39 on 2026-09-06); **exports with no comment above them** — 271 (was 253 on 2026-09-02) | — |
| [2026-11-29](2026-11-29-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-29](2026-11-29-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 27245 (was 25267 on 2026-09-20) | 1 |
| [2026-11-29](2026-11-29-copy.md) | copy | 1/2 held | — | — |
| [2026-11-29](2026-11-29-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-29](2026-11-29-journeys.md) | journeys | no standing number | — | — |
| [2026-11-29](2026-11-29-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-29](2026-11-29-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-29](2026-11-29-performance.md) | performance | 3/5 held | **the entry chunk a first visit downloads** — 749667 (was 600420 on 2026-09-02); **bytes past the last size somebody agreed to** — 267 (was 0 on 2026-09-07) | — |
| [2026-11-29](2026-11-29-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-11-29](2026-11-29-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-28](2026-11-28-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-28](2026-11-28-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 27245 (was 25267 on 2026-09-20) | 1 |
| [2026-11-28](2026-11-28-copy.md) | copy | 1/2 held | — | — |
| [2026-11-28](2026-11-28-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-28](2026-11-28-journeys.md) | journeys | no standing number | — | — |
| [2026-11-28](2026-11-28-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-28](2026-11-28-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-28](2026-11-28-performance.md) | performance | 3/5 held | **the entry chunk a first visit downloads** — 749667 (was 600420 on 2026-09-02); **bytes past the last size somebody agreed to** — 267 (was 0 on 2026-09-07) | — |
| [2026-11-28](2026-11-28-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-11-28](2026-11-28-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-27](2026-11-27-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-27](2026-11-27-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 27245 (was 25267 on 2026-09-20) | 1 |
| [2026-11-27](2026-11-27-copy.md) | copy | 1/2 held | — | — |
| [2026-11-27](2026-11-27-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-27](2026-11-27-journeys.md) | journeys | no standing number | — | — |
| [2026-11-27](2026-11-27-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-27](2026-11-27-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-27](2026-11-27-performance.md) | performance | 3/5 held | **the entry chunk a first visit downloads** — 749667 (was 600420 on 2026-09-02); **bytes past the last size somebody agreed to** — 267 (was 0 on 2026-09-07) | — |
| [2026-11-27](2026-11-27-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-11-27](2026-11-27-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-26](2026-11-26-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-26](2026-11-26-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 27245 (was 25267 on 2026-09-20) | 1 |
| [2026-11-26](2026-11-26-copy.md) | copy | 1/2 held | — | — |
| [2026-11-26](2026-11-26-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-26](2026-11-26-journeys.md) | journeys | no standing number | — | — |
| [2026-11-26](2026-11-26-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-26](2026-11-26-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-26](2026-11-26-performance.md) | performance | 3/5 held | **the entry chunk a first visit downloads** — 749667 (was 600420 on 2026-09-02); **bytes past the last size somebody agreed to** — 267 (was 0 on 2026-09-07) | — |
| [2026-11-26](2026-11-26-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-11-26](2026-11-26-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-25](2026-11-25-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-25](2026-11-25-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 27245 (was 25267 on 2026-09-20) | 1 |
| [2026-11-25](2026-11-25-copy.md) | copy | 1/2 held | — | — |
| [2026-11-25](2026-11-25-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-25](2026-11-25-journeys.md) | journeys | no standing number | — | — |
| [2026-11-25](2026-11-25-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-25](2026-11-25-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-25](2026-11-25-performance.md) | performance | 3/5 held | **the entry chunk a first visit downloads** — 749667 (was 600420 on 2026-09-02); **bytes past the last size somebody agreed to** — 267 (was 0 on 2026-09-07) | — |
| [2026-11-25](2026-11-25-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-11-25](2026-11-25-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-24](2026-11-24-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-24](2026-11-24-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 27236 (was 25267 on 2026-09-20) | 1 |
| [2026-11-24](2026-11-24-copy.md) | copy | 1/2 held | — | — |
| [2026-11-24](2026-11-24-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-24](2026-11-24-journeys.md) | journeys | no standing number | — | — |
| [2026-11-24](2026-11-24-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-24](2026-11-24-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-24](2026-11-24-performance.md) | performance | 4/5 held | **the entry chunk a first visit downloads** — 748960 (was 600420 on 2026-09-02) | 1 |
| [2026-11-24](2026-11-24-qa-tester.md) | qa-tester | 0/1 held | **eslint errors** — 2 (was 0 on 2026-08-29) | 1 |
| [2026-11-24](2026-11-24-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-23](2026-11-23-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-23](2026-11-23-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 27231 (was 25267 on 2026-09-20) | 1 |
| [2026-11-23](2026-11-23-copy.md) | copy | 1/2 held | — | — |
| [2026-11-23](2026-11-23-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-23](2026-11-23-journeys.md) | journeys | no standing number | — | — |
| [2026-11-23](2026-11-23-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-23](2026-11-23-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-23](2026-11-23-performance.md) | performance | 5/5 held | — | — |
| [2026-11-23](2026-11-23-qa-tester.md) | qa-tester | 0/1 held | **eslint errors** — 2 (was 0 on 2026-08-29) | 1 |
| [2026-11-23](2026-11-23-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-22](2026-11-22-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-22](2026-11-22-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 27033 (was 25267 on 2026-09-20) | 1 |
| [2026-11-22](2026-11-22-copy.md) | copy | 1/2 held | — | — |
| [2026-11-22](2026-11-22-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-22](2026-11-22-journeys.md) | journeys | no standing number | — | — |
| [2026-11-22](2026-11-22-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-22](2026-11-22-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-22](2026-11-22-performance.md) | performance | 5/5 held | — | — |
| [2026-11-22](2026-11-22-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-11-22](2026-11-22-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-21](2026-11-21-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-21](2026-11-21-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 27033 (was 25267 on 2026-09-20) | 1 |
| [2026-11-21](2026-11-21-copy.md) | copy | 1/2 held | — | — |
| [2026-11-21](2026-11-21-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-21](2026-11-21-journeys.md) | journeys | no standing number | — | — |
| [2026-11-21](2026-11-21-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-21](2026-11-21-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-21](2026-11-21-performance.md) | performance | 5/5 held | — | — |
| [2026-11-21](2026-11-21-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-11-21](2026-11-21-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-20](2026-11-20-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-20](2026-11-20-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 27033 (was 25267 on 2026-09-20) | 1 |
| [2026-11-20](2026-11-20-copy.md) | copy | 1/2 held | — | — |
| [2026-11-20](2026-11-20-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-20](2026-11-20-journeys.md) | journeys | no standing number | — | — |
| [2026-11-20](2026-11-20-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-20](2026-11-20-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-20](2026-11-20-performance.md) | performance | 5/5 held | — | — |
| [2026-11-20](2026-11-20-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-11-20](2026-11-20-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-19](2026-11-19-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-19](2026-11-19-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 27033 (was 25267 on 2026-09-20) | 1 |
| [2026-11-19](2026-11-19-copy.md) | copy | 1/2 held | — | — |
| [2026-11-19](2026-11-19-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-19](2026-11-19-journeys.md) | journeys | no standing number | — | — |
| [2026-11-19](2026-11-19-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-19](2026-11-19-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-19](2026-11-19-performance.md) | performance | 5/5 held | — | — |
| [2026-11-19](2026-11-19-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-11-19](2026-11-19-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-18](2026-11-18-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-18](2026-11-18-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 27057 (was 25267 on 2026-09-20) | 1 |
| [2026-11-18](2026-11-18-copy.md) | copy | 1/2 held | — | — |
| [2026-11-18](2026-11-18-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-18](2026-11-18-journeys.md) | journeys | no standing number | — | — |
| [2026-11-18](2026-11-18-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-18](2026-11-18-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-18](2026-11-18-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 10793 (was 0 on 2026-09-07) | — |
| [2026-11-18](2026-11-18-qa-tester.md) | qa-tester | 0/1 held | **eslint errors** — 2 (was 0 on 2026-08-29) | — |
| [2026-11-18](2026-11-18-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-17](2026-11-17-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-17](2026-11-17-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 27057 (was 25267 on 2026-09-20) | 1 |
| [2026-11-17](2026-11-17-copy.md) | copy | 1/2 held | — | — |
| [2026-11-17](2026-11-17-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-17](2026-11-17-journeys.md) | journeys | no standing number | — | — |
| [2026-11-17](2026-11-17-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-17](2026-11-17-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-17](2026-11-17-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 10793 (was 0 on 2026-09-07) | — |
| [2026-11-17](2026-11-17-qa-tester.md) | qa-tester | 0/1 held | **eslint errors** — 2 (was 0 on 2026-08-29) | — |
| [2026-11-17](2026-11-17-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-16](2026-11-16-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-16](2026-11-16-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 27057 (was 25267 on 2026-09-20) | 1 |
| [2026-11-16](2026-11-16-copy.md) | copy | 1/2 held | — | — |
| [2026-11-16](2026-11-16-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-16](2026-11-16-journeys.md) | journeys | no standing number | — | — |
| [2026-11-16](2026-11-16-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-16](2026-11-16-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-16](2026-11-16-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 10793 (was 0 on 2026-09-07) | — |
| [2026-11-16](2026-11-16-qa-tester.md) | qa-tester | 0/1 held | **eslint errors** — 2 (was 0 on 2026-08-29) | — |
| [2026-11-16](2026-11-16-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-15](2026-11-15-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-15](2026-11-15-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 27057 (was 25267 on 2026-09-20) | 1 |
| [2026-11-15](2026-11-15-copy.md) | copy | 1/2 held | — | — |
| [2026-11-15](2026-11-15-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-15](2026-11-15-journeys.md) | journeys | no standing number | — | — |
| [2026-11-15](2026-11-15-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-15](2026-11-15-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-15](2026-11-15-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 10793 (was 0 on 2026-09-07) | — |
| [2026-11-15](2026-11-15-qa-tester.md) | qa-tester | 0/1 held | **eslint errors** — 2 (was 0 on 2026-08-29) | — |
| [2026-11-15](2026-11-15-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-14](2026-11-14-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-14](2026-11-14-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 27057 (was 25267 on 2026-09-20) | 1 |
| [2026-11-14](2026-11-14-copy.md) | copy | 1/2 held | — | — |
| [2026-11-14](2026-11-14-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-14](2026-11-14-journeys.md) | journeys | no standing number | — | — |
| [2026-11-14](2026-11-14-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-14](2026-11-14-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-14](2026-11-14-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 10793 (was 0 on 2026-09-07) | — |
| [2026-11-14](2026-11-14-qa-tester.md) | qa-tester | 0/1 held | **eslint errors** — 2 (was 0 on 2026-08-29) | — |
| [2026-11-14](2026-11-14-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-13](2026-11-13-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-13](2026-11-13-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 27057 (was 25267 on 2026-09-20) | 1 |
| [2026-11-13](2026-11-13-copy.md) | copy | 1/2 held | — | — |
| [2026-11-13](2026-11-13-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-13](2026-11-13-journeys.md) | journeys | no standing number | — | — |
| [2026-11-13](2026-11-13-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-13](2026-11-13-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-13](2026-11-13-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 7958 (was 0 on 2026-09-07) | 1 |
| [2026-11-13](2026-11-13-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-11-13](2026-11-13-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-12](2026-11-12-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-12](2026-11-12-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 27039 (was 25267 on 2026-09-20) | 1 |
| [2026-11-12](2026-11-12-copy.md) | copy | 1/2 held | — | — |
| [2026-11-12](2026-11-12-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-12](2026-11-12-journeys.md) | journeys | no standing number | — | — |
| [2026-11-12](2026-11-12-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-12](2026-11-12-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-12](2026-11-12-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 6442 (was 0 on 2026-09-07) | 1 |
| [2026-11-12](2026-11-12-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-11-12](2026-11-12-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-11](2026-11-11-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-11](2026-11-11-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 27039 (was 25267 on 2026-09-20) | 1 |
| [2026-11-11](2026-11-11-copy.md) | copy | 1/2 held | — | — |
| [2026-11-11](2026-11-11-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-11](2026-11-11-journeys.md) | journeys | no standing number | — | — |
| [2026-11-11](2026-11-11-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-11](2026-11-11-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-11](2026-11-11-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 6085 (was 0 on 2026-09-07) | 1 |
| [2026-11-11](2026-11-11-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-11-11](2026-11-11-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-09](2026-11-09-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-09](2026-11-09-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 26985 (was 25267 on 2026-09-20) | 1 |
| [2026-11-09](2026-11-09-copy.md) | copy | 1/2 held | — | — |
| [2026-11-09](2026-11-09-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-09](2026-11-09-journeys.md) | journeys | no standing number | — | — |
| [2026-11-09](2026-11-09-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-09](2026-11-09-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-09](2026-11-09-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 5223 (was 0 on 2026-09-07) | 1 |
| [2026-11-09](2026-11-09-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-11-09](2026-11-09-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-08](2026-11-08-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-08](2026-11-08-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 26985 (was 25267 on 2026-09-20) | 1 |
| [2026-11-08](2026-11-08-copy.md) | copy | 1/2 held | — | — |
| [2026-11-08](2026-11-08-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-08](2026-11-08-journeys.md) | journeys | no standing number | — | — |
| [2026-11-08](2026-11-08-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-08](2026-11-08-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-08](2026-11-08-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 5223 (was 0 on 2026-09-07) | 1 |
| [2026-11-08](2026-11-08-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-11-08](2026-11-08-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-07](2026-11-07-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-07](2026-11-07-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 26985 (was 25267 on 2026-09-20) | 1 |
| [2026-11-07](2026-11-07-copy.md) | copy | 1/2 held | — | — |
| [2026-11-07](2026-11-07-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-07](2026-11-07-journeys.md) | journeys | no standing number | — | — |
| [2026-11-07](2026-11-07-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-07](2026-11-07-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-07](2026-11-07-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 5223 (was 0 on 2026-09-07) | 1 |
| [2026-11-07](2026-11-07-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-11-07](2026-11-07-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-06](2026-11-06-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-06](2026-11-06-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 26985 (was 25267 on 2026-09-20) | 1 |
| [2026-11-06](2026-11-06-copy.md) | copy | 1/2 held | — | — |
| [2026-11-06](2026-11-06-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-06](2026-11-06-journeys.md) | journeys | no standing number | — | — |
| [2026-11-06](2026-11-06-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-06](2026-11-06-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-06](2026-11-06-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 5223 (was 0 on 2026-09-07) | 1 |
| [2026-11-06](2026-11-06-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-11-06](2026-11-06-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-05](2026-11-05-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-05](2026-11-05-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 26985 (was 25267 on 2026-09-20) | 1 |
| [2026-11-05](2026-11-05-copy.md) | copy | 1/2 held | — | — |
| [2026-11-05](2026-11-05-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-05](2026-11-05-journeys.md) | journeys | no standing number | — | — |
| [2026-11-05](2026-11-05-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-05](2026-11-05-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-05](2026-11-05-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 5223 (was 0 on 2026-09-07) | 1 |
| [2026-11-05](2026-11-05-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-11-05](2026-11-05-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-04](2026-11-04-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-04](2026-11-04-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 26985 (was 25267 on 2026-09-20) | 1 |
| [2026-11-04](2026-11-04-copy.md) | copy | 1/2 held | — | — |
| [2026-11-04](2026-11-04-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-04](2026-11-04-journeys.md) | journeys | no standing number | — | — |
| [2026-11-04](2026-11-04-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-04](2026-11-04-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-04](2026-11-04-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 5223 (was 0 on 2026-09-07) | 1 |
| [2026-11-04](2026-11-04-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-11-04](2026-11-04-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-03](2026-11-03-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-03](2026-11-03-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 26985 (was 25267 on 2026-09-20) | 1 |
| [2026-11-03](2026-11-03-copy.md) | copy | 1/2 held | — | — |
| [2026-11-03](2026-11-03-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-03](2026-11-03-journeys.md) | journeys | no standing number | — | — |
| [2026-11-03](2026-11-03-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-03](2026-11-03-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-03](2026-11-03-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 5223 (was 0 on 2026-09-07) | 1 |
| [2026-11-03](2026-11-03-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-11-03](2026-11-03-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-02](2026-11-02-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-02](2026-11-02-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 26985 (was 25267 on 2026-09-20) | 1 |
| [2026-11-02](2026-11-02-copy.md) | copy | 1/2 held | — | — |
| [2026-11-02](2026-11-02-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-02](2026-11-02-journeys.md) | journeys | no standing number | — | — |
| [2026-11-02](2026-11-02-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-02](2026-11-02-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-02](2026-11-02-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 1223 (was 0 on 2026-09-07) | 1 |
| [2026-11-02](2026-11-02-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-11-02](2026-11-02-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-11-01](2026-11-01-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-11-01](2026-11-01-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 26985 (was 25267 on 2026-09-20) | 1 |
| [2026-11-01](2026-11-01-copy.md) | copy | 1/2 held | — | — |
| [2026-11-01](2026-11-01-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-11-01](2026-11-01-journeys.md) | journeys | no standing number | — | — |
| [2026-11-01](2026-11-01-librarian.md) | librarian | 1/1 held | — | — |
| [2026-11-01](2026-11-01-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-11-01](2026-11-01-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 1223 (was 0 on 2026-09-07) | 1 |
| [2026-11-01](2026-11-01-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-11-01](2026-11-01-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-31](2026-10-31-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-31](2026-10-31-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 26981 (was 25267 on 2026-09-20) | 1 |
| [2026-10-31](2026-10-31-copy.md) | copy | 1/2 held | — | — |
| [2026-10-31](2026-10-31-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-10-31](2026-10-31-journeys.md) | journeys | no standing number | — | — |
| [2026-10-31](2026-10-31-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-31](2026-10-31-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-31](2026-10-31-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 1223 (was 0 on 2026-09-07) | 1 |
| [2026-10-31](2026-10-31-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-31](2026-10-31-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-30](2026-10-30-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-30](2026-10-30-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 26981 (was 25267 on 2026-09-20) | 1 |
| [2026-10-30](2026-10-30-copy.md) | copy | 1/2 held | — | — |
| [2026-10-30](2026-10-30-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-10-30](2026-10-30-journeys.md) | journeys | no standing number | — | — |
| [2026-10-30](2026-10-30-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-30](2026-10-30-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-30](2026-10-30-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 1223 (was 0 on 2026-09-07) | 1 |
| [2026-10-30](2026-10-30-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-30](2026-10-30-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-29](2026-10-29-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-29](2026-10-29-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 26981 (was 25267 on 2026-09-20) | 1 |
| [2026-10-29](2026-10-29-copy.md) | copy | 1/2 held | — | — |
| [2026-10-29](2026-10-29-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-10-29](2026-10-29-journeys.md) | journeys | no standing number | — | — |
| [2026-10-29](2026-10-29-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-29](2026-10-29-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-29](2026-10-29-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 1223 (was 0 on 2026-09-07) | 1 |
| [2026-10-29](2026-10-29-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-29](2026-10-29-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-28](2026-10-28-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-28](2026-10-28-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 26981 (was 25267 on 2026-09-20) | 1 |
| [2026-10-28](2026-10-28-copy.md) | copy | 1/2 held | — | — |
| [2026-10-28](2026-10-28-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-10-28](2026-10-28-journeys.md) | journeys | no standing number | — | — |
| [2026-10-28](2026-10-28-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-28](2026-10-28-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-28](2026-10-28-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 1223 (was 0 on 2026-09-07) | 1 |
| [2026-10-28](2026-10-28-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-28](2026-10-28-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-27](2026-10-27-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-27](2026-10-27-architect.md) | architect | 3/5 held | **lines in the files every feature must edit** — 26983 (was 25267 on 2026-09-20); **tokens an agent reads before its first act** — 3505 (was 2982 on 2026-09-24) | 2 |
| [2026-10-27](2026-10-27-copy.md) | copy | 1/2 held | — | — |
| [2026-10-27](2026-10-27-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-10-27](2026-10-27-journeys.md) | journeys | no standing number | — | — |
| [2026-10-27](2026-10-27-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-27](2026-10-27-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-27](2026-10-27-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 1103 (was 0 on 2026-09-07) | 1 |
| [2026-10-27](2026-10-27-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-27](2026-10-27-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-26](2026-10-26-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-26](2026-10-26-architect.md) | architect | 3/5 held | **lines in the files every feature must edit** — 26983 (was 25267 on 2026-09-20); **tokens an agent reads before its first act** — 3505 (was 2982 on 2026-09-24) | 2 |
| [2026-10-26](2026-10-26-copy.md) | copy | 1/2 held | — | — |
| [2026-10-26](2026-10-26-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-10-26](2026-10-26-journeys.md) | journeys | no standing number | — | — |
| [2026-10-26](2026-10-26-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-26](2026-10-26-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-26](2026-10-26-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 1103 (was 0 on 2026-09-07) | 1 |
| [2026-10-26](2026-10-26-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-26](2026-10-26-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-25](2026-10-25-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-25](2026-10-25-architect.md) | architect | 3/5 held | **lines in the files every feature must edit** — 26983 (was 25267 on 2026-09-20); **tokens an agent reads before its first act** — 3505 (was 2982 on 2026-09-24) | 2 |
| [2026-10-25](2026-10-25-copy.md) | copy | 1/2 held | — | — |
| [2026-10-25](2026-10-25-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-10-25](2026-10-25-journeys.md) | journeys | no standing number | — | — |
| [2026-10-25](2026-10-25-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-25](2026-10-25-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-25](2026-10-25-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 1103 (was 0 on 2026-09-07) | 1 |
| [2026-10-25](2026-10-25-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-25](2026-10-25-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-24](2026-10-24-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-24](2026-10-24-architect.md) | architect | 3/5 held | **lines in the files every feature must edit** — 26983 (was 25267 on 2026-09-20); **tokens an agent reads before its first act** — 3505 (was 2982 on 2026-09-24) | 2 |
| [2026-10-24](2026-10-24-copy.md) | copy | 1/2 held | — | — |
| [2026-10-24](2026-10-24-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-10-24](2026-10-24-journeys.md) | journeys | no standing number | — | — |
| [2026-10-24](2026-10-24-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-24](2026-10-24-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-24](2026-10-24-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 1103 (was 0 on 2026-09-07) | 1 |
| [2026-10-24](2026-10-24-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-24](2026-10-24-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-23](2026-10-23-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-23](2026-10-23-architect.md) | architect | 3/5 held | **lines in the files every feature must edit** — 26983 (was 25267 on 2026-09-20); **tokens an agent reads before its first act** — 3505 (was 2982 on 2026-09-24) | 1 |
| [2026-10-23](2026-10-23-copy.md) | copy | 1/2 held | — | — |
| [2026-10-23](2026-10-23-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-10-23](2026-10-23-journeys.md) | journeys | no standing number | — | — |
| [2026-10-23](2026-10-23-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-23](2026-10-23-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-23](2026-10-23-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 1103 (was 0 on 2026-09-07) | 1 |
| [2026-10-23](2026-10-23-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-23](2026-10-23-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-22](2026-10-22-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-22](2026-10-22-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 26962 (was 25267 on 2026-09-20) | 1 |
| [2026-10-22](2026-10-22-copy.md) | copy | 1/2 held | — | — |
| [2026-10-22](2026-10-22-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-10-22](2026-10-22-journeys.md) | journeys | no standing number | — | — |
| [2026-10-22](2026-10-22-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-22](2026-10-22-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-22](2026-10-22-performance.md) | performance | 5/5 held | — | — |
| [2026-10-22](2026-10-22-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-22](2026-10-22-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-21](2026-10-21-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-21](2026-10-21-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 26962 (was 25267 on 2026-09-20) | 1 |
| [2026-10-21](2026-10-21-copy.md) | copy | 1/2 held | — | — |
| [2026-10-21](2026-10-21-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-10-21](2026-10-21-journeys.md) | journeys | no standing number | — | — |
| [2026-10-21](2026-10-21-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-21](2026-10-21-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-21](2026-10-21-performance.md) | performance | 5/5 held | — | — |
| [2026-10-21](2026-10-21-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-21](2026-10-21-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-20](2026-10-20-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-20](2026-10-20-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 26955 (was 25267 on 2026-09-20) | 1 |
| [2026-10-20](2026-10-20-copy.md) | copy | 1/2 held | — | — |
| [2026-10-20](2026-10-20-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-10-20](2026-10-20-journeys.md) | journeys | no standing number | — | — |
| [2026-10-20](2026-10-20-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-20](2026-10-20-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-20](2026-10-20-performance.md) | performance | 3/5 held | **the entry chunk a first visit downloads** — 750368 (was 600420 on 2026-09-02); **bytes past the last size somebody agreed to** — 15868 (was 0 on 2026-09-07) | — |
| [2026-10-20](2026-10-20-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-20](2026-10-20-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-19](2026-10-19-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-19](2026-10-19-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 26697 (was 25267 on 2026-09-20) | 1 |
| [2026-10-19](2026-10-19-copy.md) | copy | 1/2 held | — | — |
| [2026-10-19](2026-10-19-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-10-19](2026-10-19-journeys.md) | journeys | no standing number | — | — |
| [2026-10-19](2026-10-19-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-19](2026-10-19-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-19](2026-10-19-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 11835 (was 0 on 2026-09-07) | — |
| [2026-10-19](2026-10-19-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-19](2026-10-19-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-18](2026-10-18-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-18](2026-10-18-architect.md) | architect | 3/5 held | **lines in the files every feature must edit** — 26435 (was 25267 on 2026-09-20); **operations in the vocabulary** — 47 (was 45 on 2026-09-15) | 2 |
| [2026-10-18](2026-10-18-copy.md) | copy | 1/2 held | — | — |
| [2026-10-18](2026-10-18-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-10-18](2026-10-18-journeys.md) | journeys | no standing number | — | — |
| [2026-10-18](2026-10-18-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-18](2026-10-18-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-18](2026-10-18-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 9479 (was 0 on 2026-09-07) | — |
| [2026-10-18](2026-10-18-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-18](2026-10-18-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-17](2026-10-17-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-17](2026-10-17-architect.md) | architect | 3/5 held | **lines in the files every feature must edit** — 26420 (was 25267 on 2026-09-20); **operations in the vocabulary** — 47 (was 45 on 2026-09-15) | 2 |
| [2026-10-17](2026-10-17-copy.md) | copy | 1/2 held | — | — |
| [2026-10-17](2026-10-17-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-10-17](2026-10-17-journeys.md) | journeys | no standing number | — | — |
| [2026-10-17](2026-10-17-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-17](2026-10-17-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-17](2026-10-17-performance.md) | performance | 4/5 held | **bytes past the last size somebody agreed to** — 9118 (was 0 on 2026-09-07) | — |
| [2026-10-17](2026-10-17-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-17](2026-10-17-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-16](2026-10-16-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-16](2026-10-16-architect.md) | architect | 3/5 held | **lines in the files every feature must edit** — 26192 (was 25267 on 2026-09-20); **operations in the vocabulary** — 47 (was 45 on 2026-09-15) | 2 |
| [2026-10-16](2026-10-16-copy.md) | copy | 1/2 held | — | — |
| [2026-10-16](2026-10-16-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-10-16](2026-10-16-journeys.md) | journeys | no standing number | — | — |
| [2026-10-16](2026-10-16-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-16](2026-10-16-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-16](2026-10-16-performance.md) | performance | 5/5 held | — | — |
| [2026-10-16](2026-10-16-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-16](2026-10-16-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-15](2026-10-15-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-15](2026-10-15-architect.md) | architect | 3/5 held | **lines in the files every feature must edit** — 25954 (was 25267 on 2026-09-20); **operations in the vocabulary** — 47 (was 45 on 2026-09-15) | 1 |
| [2026-10-15](2026-10-15-copy.md) | copy | 1/2 held | — | — |
| [2026-10-15](2026-10-15-design-auditor.md) | design-auditor | 2/3 held | — | — |
| [2026-10-15](2026-10-15-journeys.md) | journeys | no standing number | — | — |
| [2026-10-15](2026-10-15-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-15](2026-10-15-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-15](2026-10-15-performance.md) | performance | 3/3 held | — | — |
| [2026-10-15](2026-10-15-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-15](2026-10-15-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-14](2026-10-14-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-14](2026-10-14-architect.md) | architect | 5/5 held | — | — |
| [2026-10-14](2026-10-14-copy.md) | copy | 1/2 held | — | — |
| [2026-10-14](2026-10-14-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-10-14](2026-10-14-journeys.md) | journeys | no standing number | — | — |
| [2026-10-14](2026-10-14-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-14](2026-10-14-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-14](2026-10-14-performance.md) | performance | 2/3 held | **bytes past the last size somebody agreed to** — 3946 (was 0 on 2026-09-07) | — |
| [2026-10-14](2026-10-14-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-14](2026-10-14-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-13](2026-10-13-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-13](2026-10-13-architect.md) | architect | 5/5 held | — | — |
| [2026-10-13](2026-10-13-copy.md) | copy | 1/1 held | — | — |
| [2026-10-13](2026-10-13-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-10-13](2026-10-13-journeys.md) | journeys | no standing number | — | — |
| [2026-10-13](2026-10-13-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-13](2026-10-13-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-13](2026-10-13-performance.md) | performance | 3/3 held | — | — |
| [2026-10-13](2026-10-13-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-13](2026-10-13-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-12](2026-10-12-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-12](2026-10-12-architect.md) | architect | 5/5 held | — | — |
| [2026-10-12](2026-10-12-copy.md) | copy | 1/1 held | — | — |
| [2026-10-12](2026-10-12-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-10-12](2026-10-12-journeys.md) | journeys | no standing number | — | — |
| [2026-10-12](2026-10-12-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-12](2026-10-12-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-12](2026-10-12-performance.md) | performance | 3/3 held | — | — |
| [2026-10-12](2026-10-12-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-12](2026-10-12-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-11](2026-10-11-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-11](2026-10-11-architect.md) | architect | 5/5 held | — | — |
| [2026-10-11](2026-10-11-copy.md) | copy | 1/1 held | — | — |
| [2026-10-11](2026-10-11-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-10-11](2026-10-11-journeys.md) | journeys | no standing number | — | — |
| [2026-10-11](2026-10-11-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-11](2026-10-11-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-11](2026-10-11-performance.md) | performance | 3/3 held | — | — |
| [2026-10-11](2026-10-11-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-11](2026-10-11-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-10](2026-10-10-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-10](2026-10-10-architect.md) | architect | 5/5 held | — | — |
| [2026-10-10](2026-10-10-copy.md) | copy | 1/1 held | — | — |
| [2026-10-10](2026-10-10-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-10-10](2026-10-10-journeys.md) | journeys | no standing number | — | — |
| [2026-10-10](2026-10-10-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-10](2026-10-10-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-10](2026-10-10-performance.md) | performance | 3/3 held | — | — |
| [2026-10-10](2026-10-10-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-10](2026-10-10-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-09](2026-10-09-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-09](2026-10-09-architect.md) | architect | 5/5 held | — | — |
| [2026-10-09](2026-10-09-copy.md) | copy | 1/1 held | — | — |
| [2026-10-09](2026-10-09-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-10-09](2026-10-09-journeys.md) | journeys | no standing number | — | — |
| [2026-10-09](2026-10-09-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-09](2026-10-09-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-09](2026-10-09-performance.md) | performance | 2/2 held | — | — |
| [2026-10-09](2026-10-09-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-09](2026-10-09-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-08](2026-10-08-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-08](2026-10-08-architect.md) | architect | 5/5 held | — | — |
| [2026-10-08](2026-10-08-copy.md) | copy | 1/1 held | — | — |
| [2026-10-08](2026-10-08-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-10-08](2026-10-08-journeys.md) | journeys | no standing number | — | — |
| [2026-10-08](2026-10-08-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-08](2026-10-08-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-08](2026-10-08-performance.md) | performance | 2/2 held | — | — |
| [2026-10-08](2026-10-08-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-08](2026-10-08-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-07](2026-10-07-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-07](2026-10-07-architect.md) | architect | 5/5 held | — | — |
| [2026-10-07](2026-10-07-copy.md) | copy | 1/1 held | — | — |
| [2026-10-07](2026-10-07-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-10-07](2026-10-07-journeys.md) | journeys | no standing number | — | — |
| [2026-10-07](2026-10-07-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-07](2026-10-07-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-07](2026-10-07-performance.md) | performance | 2/2 held | — | — |
| [2026-10-07](2026-10-07-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-07](2026-10-07-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-06](2026-10-06-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-06](2026-10-06-architect.md) | architect | 5/5 held | — | — |
| [2026-10-06](2026-10-06-copy.md) | copy | 1/1 held | — | — |
| [2026-10-06](2026-10-06-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-10-06](2026-10-06-journeys.md) | journeys | no standing number | — | — |
| [2026-10-06](2026-10-06-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-06](2026-10-06-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-06](2026-10-06-performance.md) | performance | 2/2 held | — | — |
| [2026-10-06](2026-10-06-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-06](2026-10-06-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-05](2026-10-05-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-05](2026-10-05-architect.md) | architect | 5/5 held | — | — |
| [2026-10-05](2026-10-05-copy.md) | copy | 1/1 held | — | — |
| [2026-10-05](2026-10-05-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-10-05](2026-10-05-journeys.md) | journeys | no standing number | — | — |
| [2026-10-05](2026-10-05-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-05](2026-10-05-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-05](2026-10-05-performance.md) | performance | 2/2 held | — | — |
| [2026-10-05](2026-10-05-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-05](2026-10-05-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-04](2026-10-04-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-04](2026-10-04-architect.md) | architect | 5/5 held | — | — |
| [2026-10-04](2026-10-04-copy.md) | copy | 1/1 held | — | — |
| [2026-10-04](2026-10-04-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-10-04](2026-10-04-journeys.md) | journeys | no standing number | — | — |
| [2026-10-04](2026-10-04-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-04](2026-10-04-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-04](2026-10-04-performance.md) | performance | 2/2 held | — | — |
| [2026-10-04](2026-10-04-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-04](2026-10-04-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-03](2026-10-03-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-03](2026-10-03-architect.md) | architect | 5/5 held | — | — |
| [2026-10-03](2026-10-03-copy.md) | copy | 1/1 held | — | — |
| [2026-10-03](2026-10-03-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-10-03](2026-10-03-journeys.md) | journeys | no standing number | — | — |
| [2026-10-03](2026-10-03-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-03](2026-10-03-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-03](2026-10-03-performance.md) | performance | 2/2 held | — | — |
| [2026-10-03](2026-10-03-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-03](2026-10-03-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-02](2026-10-02-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-02](2026-10-02-architect.md) | architect | 5/5 held | — | — |
| [2026-10-02](2026-10-02-copy.md) | copy | 1/1 held | — | — |
| [2026-10-02](2026-10-02-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-10-02](2026-10-02-journeys.md) | journeys | no standing number | — | — |
| [2026-10-02](2026-10-02-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-02](2026-10-02-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-02](2026-10-02-performance.md) | performance | 2/2 held | — | — |
| [2026-10-02](2026-10-02-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-02](2026-10-02-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-10-01](2026-10-01-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-10-01](2026-10-01-architect.md) | architect | 5/5 held | — | — |
| [2026-10-01](2026-10-01-copy.md) | copy | 1/1 held | — | — |
| [2026-10-01](2026-10-01-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-10-01](2026-10-01-journeys.md) | journeys | no standing number | — | — |
| [2026-10-01](2026-10-01-librarian.md) | librarian | 1/1 held | — | — |
| [2026-10-01](2026-10-01-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-10-01](2026-10-01-performance.md) | performance | 2/2 held | — | — |
| [2026-10-01](2026-10-01-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-10-01](2026-10-01-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-09-30](2026-09-30-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-30](2026-09-30-architect.md) | architect | 5/5 held | — | — |
| [2026-09-30](2026-09-30-copy.md) | copy | 1/1 held | — | — |
| [2026-09-30](2026-09-30-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-30](2026-09-30-journeys.md) | journeys | no standing number | — | — |
| [2026-09-30](2026-09-30-librarian.md) | librarian | 1/1 held | — | — |
| [2026-09-30](2026-09-30-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-30](2026-09-30-performance.md) | performance | 2/2 held | — | — |
| [2026-09-30](2026-09-30-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-30](2026-09-30-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-09-29](2026-09-29-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-29](2026-09-29-architect.md) | architect | 5/5 held | — | — |
| [2026-09-29](2026-09-29-copy.md) | copy | 1/1 held | — | — |
| [2026-09-29](2026-09-29-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-29](2026-09-29-journeys.md) | journeys | no standing number | — | — |
| [2026-09-29](2026-09-29-librarian.md) | librarian | 1/1 held | — | — |
| [2026-09-29](2026-09-29-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-29](2026-09-29-performance.md) | performance | 1/2 held | **bytes past the last size somebody agreed to** — 3706 (was 0 on 2026-09-07) | — |
| [2026-09-29](2026-09-29-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-29](2026-09-29-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-09-28](2026-09-28-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-28](2026-09-28-architect.md) | architect | 5/5 held | — | — |
| [2026-09-28](2026-09-28-copy.md) | copy | 1/1 held | — | — |
| [2026-09-28](2026-09-28-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-28](2026-09-28-journeys.md) | journeys | no standing number | — | — |
| [2026-09-28](2026-09-28-librarian.md) | librarian | 1/1 held | — | — |
| [2026-09-28](2026-09-28-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-28](2026-09-28-performance.md) | performance | 2/2 held | — | — |
| [2026-09-28](2026-09-28-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-28](2026-09-28-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-09-27](2026-09-27-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-27](2026-09-27-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 25506 (was 25267 on 2026-09-20) | — |
| [2026-09-27](2026-09-27-copy.md) | copy | 1/1 held | — | — |
| [2026-09-27](2026-09-27-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-27](2026-09-27-journeys.md) | journeys | no standing number | — | — |
| [2026-09-27](2026-09-27-librarian.md) | librarian | 1/1 held | — | — |
| [2026-09-27](2026-09-27-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-27](2026-09-27-performance.md) | performance | 2/2 held | — | — |
| [2026-09-27](2026-09-27-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-27](2026-09-27-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-09-26](2026-09-26-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-26](2026-09-26-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 25362 (was 25267 on 2026-09-20) | — |
| [2026-09-26](2026-09-26-copy.md) | copy | 1/1 held | — | — |
| [2026-09-26](2026-09-26-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-26](2026-09-26-journeys.md) | journeys | no standing number | — | — |
| [2026-09-26](2026-09-26-librarian.md) | librarian | 1/1 held | — | — |
| [2026-09-26](2026-09-26-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-26](2026-09-26-performance.md) | performance | 1/2 held | **bytes past the last size somebody agreed to** — 1346 (was 0 on 2026-09-07) | — |
| [2026-09-26](2026-09-26-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-26](2026-09-26-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-09-25](2026-09-25-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-25](2026-09-25-architect.md) | architect | 4/5 held | **lines in the files every feature must edit** — 25362 (was 25267 on 2026-09-20) | — |
| [2026-09-25](2026-09-25-copy.md) | copy | 1/1 held | — | — |
| [2026-09-25](2026-09-25-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-25](2026-09-25-journeys.md) | journeys | no standing number | — | — |
| [2026-09-25](2026-09-25-librarian.md) | librarian | 1/1 held | — | — |
| [2026-09-25](2026-09-25-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-25](2026-09-25-performance.md) | performance | 2/2 held | — | — |
| [2026-09-25](2026-09-25-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-25](2026-09-25-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-09-24](2026-09-24-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-24](2026-09-24-architect.md) | architect | 4/4 held | — | — |
| [2026-09-24](2026-09-24-copy.md) | copy | 1/1 held | — | — |
| [2026-09-24](2026-09-24-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-24](2026-09-24-journeys.md) | journeys | no standing number | — | — |
| [2026-09-24](2026-09-24-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-24](2026-09-24-performance.md) | performance | 2/2 held | — | — |
| [2026-09-24](2026-09-24-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-24](2026-09-24-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-09-23](2026-09-23-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-23](2026-09-23-architect.md) | architect | 4/4 held | — | — |
| [2026-09-23](2026-09-23-copy.md) | copy | 1/1 held | — | — |
| [2026-09-23](2026-09-23-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-23](2026-09-23-journeys.md) | journeys | no standing number | — | — |
| [2026-09-23](2026-09-23-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-23](2026-09-23-performance.md) | performance | 2/2 held | — | — |
| [2026-09-23](2026-09-23-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-23](2026-09-23-reviewer.md) | reviewer | 3/3 held | — | — |
| [2026-09-22](2026-09-22-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-22](2026-09-22-architect.md) | architect | 3/4 held | **lines in the files every feature must edit** — 25344 (was 25267 on 2026-09-20) | — |
| [2026-09-22](2026-09-22-copy.md) | copy | 1/1 held | — | — |
| [2026-09-22](2026-09-22-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-22](2026-09-22-journeys.md) | journeys | no standing number | — | — |
| [2026-09-22](2026-09-22-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-22](2026-09-22-performance.md) | performance | 0/2 held | **the entry chunk a first visit downloads** — 756004 (was 600420 on 2026-09-02); **bytes past the last size somebody agreed to** — 9004 (was 0 on 2026-09-07) | — |
| [2026-09-22](2026-09-22-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-22](2026-09-22-reviewer.md) | reviewer | 2/3 held | **exports with no comment above them** — 331 (was 253 on 2026-09-02) | — |
| [2026-09-21](2026-09-21-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-21](2026-09-21-architect.md) | architect | 3/4 held | **lines in the files every feature must edit** — 25318 (was 25267 on 2026-09-20) | — |
| [2026-09-21](2026-09-21-copy.md) | copy | 1/1 held | — | — |
| [2026-09-21](2026-09-21-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-21](2026-09-21-journeys.md) | journeys | no standing number | — | — |
| [2026-09-21](2026-09-21-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-21](2026-09-21-performance.md) | performance | 0/2 held | **the entry chunk a first visit downloads** — 753083 (was 600420 on 2026-09-02); **bytes past the last size somebody agreed to** — 6083 (was 0 on 2026-09-07) | — |
| [2026-09-21](2026-09-21-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-21](2026-09-21-reviewer.md) | reviewer | 2/3 held | **exports with no comment above them** — 331 (was 253 on 2026-09-02) | — |
| [2026-09-20](2026-09-20-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-20](2026-09-20-architect.md) | architect | 4/4 held | — | — |
| [2026-09-20](2026-09-20-copy.md) | copy | 1/1 held | — | — |
| [2026-09-20](2026-09-20-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-20](2026-09-20-journeys.md) | journeys | no standing number | — | — |
| [2026-09-20](2026-09-20-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-20](2026-09-20-performance.md) | performance | 0/2 held | **the entry chunk a first visit downloads** — 750401 (was 600420 on 2026-09-02); **bytes past the last size somebody agreed to** — 3401 (was 0 on 2026-09-07) | — |
| [2026-09-20](2026-09-20-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-20](2026-09-20-reviewer.md) | reviewer | 2/3 held | **exports with no comment above them** — 331 (was 253 on 2026-09-02) | — |
| [2026-09-19](2026-09-19-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-19](2026-09-19-architect.md) | architect | 2/4 held | **runtime dependencies of @isocan/core** — 9 (was 1 on 2026-08-29); **lines in the files every feature must edit** — 25029 (was 24058 on 2026-09-13) | — |
| [2026-09-19](2026-09-19-copy.md) | copy | 1/1 held | — | — |
| [2026-09-19](2026-09-19-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-19](2026-09-19-journeys.md) | journeys | no standing number | — | — |
| [2026-09-19](2026-09-19-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-19](2026-09-19-performance.md) | performance | 1/2 held | **the entry chunk a first visit downloads** — 745817 (was 600420 on 2026-09-02) | — |
| [2026-09-19](2026-09-19-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-19](2026-09-19-reviewer.md) | reviewer | 2/3 held | **exports with no comment above them** — 330 (was 253 on 2026-09-02) | — |
| [2026-09-18](2026-09-18-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-18](2026-09-18-architect.md) | architect | 2/4 held | **runtime dependencies of @isocan/core** — 9 (was 1 on 2026-08-29); **lines in the files every feature must edit** — 25300 (was 24058 on 2026-09-13) | — |
| [2026-09-18](2026-09-18-copy.md) | copy | 1/1 held | — | — |
| [2026-09-18](2026-09-18-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-18](2026-09-18-journeys.md) | journeys | no standing number | — | — |
| [2026-09-18](2026-09-18-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-18](2026-09-18-performance.md) | performance | 1/2 held | **the entry chunk a first visit downloads** — 745811 (was 600420 on 2026-09-02) | — |
| [2026-09-18](2026-09-18-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-18](2026-09-18-reviewer.md) | reviewer | 2/3 held | **exports with no comment above them** — 330 (was 253 on 2026-09-02) | — |
| [2026-09-17](2026-09-17-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-17](2026-09-17-architect.md) | architect | 2/4 held | **runtime dependencies of @isocan/core** — 9 (was 1 on 2026-08-29); **lines in the files every feature must edit** — 25297 (was 24058 on 2026-09-13) | — |
| [2026-09-17](2026-09-17-copy.md) | copy | 1/1 held | — | — |
| [2026-09-17](2026-09-17-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-17](2026-09-17-journeys.md) | journeys | no standing number | — | — |
| [2026-09-17](2026-09-17-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-17](2026-09-17-performance.md) | performance | 1/2 held | **the entry chunk a first visit downloads** — 745811 (was 600420 on 2026-09-02) | — |
| [2026-09-17](2026-09-17-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-17](2026-09-17-reviewer.md) | reviewer | 2/3 held | **exports with no comment above them** — 330 (was 253 on 2026-09-02) | — |
| [2026-09-16](2026-09-16-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-16](2026-09-16-architect.md) | architect | 2/4 held | **runtime dependencies of @isocan/core** — 9 (was 1 on 2026-08-29); **lines in the files every feature must edit** — 25242 (was 24058 on 2026-09-13) | — |
| [2026-09-16](2026-09-16-copy.md) | copy | 1/1 held | — | — |
| [2026-09-16](2026-09-16-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-16](2026-09-16-journeys.md) | journeys | no standing number | — | — |
| [2026-09-16](2026-09-16-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-16](2026-09-16-performance.md) | performance | 0/2 held | **the entry chunk a first visit downloads** — 746413 (was 600420 on 2026-09-02); **bytes past the last size somebody agreed to** — 1413 (was 0 on 2026-09-07) | — |
| [2026-09-16](2026-09-16-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-16](2026-09-16-reviewer.md) | reviewer | 2/3 held | **exports with no comment above them** — 330 (was 253 on 2026-09-02) | — |
| [2026-09-15](2026-09-15-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-15](2026-09-15-architect.md) | architect | 2/4 held | **runtime dependencies of @isocan/core** — 9 (was 1 on 2026-08-29); **lines in the files every feature must edit** — 25054 (was 24058 on 2026-09-13) | — |
| [2026-09-15](2026-09-15-copy.md) | copy | 1/1 held | — | — |
| [2026-09-15](2026-09-15-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-15](2026-09-15-journeys.md) | journeys | no standing number | — | — |
| [2026-09-15](2026-09-15-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-15](2026-09-15-performance.md) | performance | 1/2 held | **the entry chunk a first visit downloads** — 740427 (was 600420 on 2026-09-02) | — |
| [2026-09-15](2026-09-15-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-15](2026-09-15-reviewer.md) | reviewer | 2/3 held | **exports with no comment above them** — 330 (was 253 on 2026-09-02) | — |
| [2026-09-13](2026-09-13-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-13](2026-09-13-architect.md) | architect | 2/3 held | **runtime dependencies of @isocan/core** — 6 (was 1 on 2026-08-29) | — |
| [2026-09-13](2026-09-13-copy.md) | copy | 1/1 held | — | — |
| [2026-09-13](2026-09-13-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-13](2026-09-13-journeys.md) | journeys | no standing number | — | — |
| [2026-09-13](2026-09-13-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-13](2026-09-13-performance.md) | performance | 0/2 held | **the entry chunk a first visit downloads** — 707695 (was 600420 on 2026-09-02); **bytes past the last size somebody agreed to** — 5295 (was 0 on 2026-09-07) | — |
| [2026-09-13](2026-09-13-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-13](2026-09-13-reviewer.md) | reviewer | 2/3 held | **exports with no comment above them** — 331 (was 253 on 2026-09-02) | — |
| [2026-09-12](2026-09-12-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-12](2026-09-12-architect.md) | architect | 2/3 held | **runtime dependencies of @isocan/core** — 6 (was 1 on 2026-08-29) | — |
| [2026-09-12](2026-09-12-copy.md) | copy | 1/1 held | — | — |
| [2026-09-12](2026-09-12-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-12](2026-09-12-journeys.md) | journeys | no standing number | — | — |
| [2026-09-12](2026-09-12-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-12](2026-09-12-performance.md) | performance | 1/2 held | **the entry chunk a first visit downloads** — 657915 (was 600420 on 2026-09-02) | — |
| [2026-09-12](2026-09-12-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-12](2026-09-12-reviewer.md) | reviewer | 1/3 held | **exports with no comment above them** — 331 (was 253 on 2026-09-02); **CSS rule bodies copied word for word from elsewhere** — 59 (was 47 on 2026-08-30) | — |
| [2026-09-11](2026-09-11-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-11](2026-09-11-architect.md) | architect | 2/3 held | **operations in the vocabulary** — 35 (was 33 on 2026-09-01) | — |
| [2026-09-11](2026-09-11-copy.md) | copy | 1/1 held | — | — |
| [2026-09-11](2026-09-11-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-11](2026-09-11-journeys.md) | journeys | no standing number | — | — |
| [2026-09-11](2026-09-11-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-11](2026-09-11-performance.md) | performance | 0/2 held | **the entry chunk a first visit downloads** — 646899 (was 600420 on 2026-09-02); **bytes past the last size somebody agreed to** — 5799 (was 0 on 2026-09-07) | — |
| [2026-09-11](2026-09-11-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-11](2026-09-11-reviewer.md) | reviewer | 1/3 held | **exports with no comment above them** — 331 (was 253 on 2026-09-02); **CSS rule bodies copied word for word from elsewhere** — 59 (was 47 on 2026-08-30) | — |
| [2026-09-10](2026-09-10-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-10](2026-09-10-architect.md) | architect | 2/3 held | **operations in the vocabulary** — 35 (was 33 on 2026-09-01) | — |
| [2026-09-10](2026-09-10-copy.md) | copy | 1/1 held | — | — |
| [2026-09-10](2026-09-10-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-10](2026-09-10-journeys.md) | journeys | no standing number | — | — |
| [2026-09-10](2026-09-10-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-10](2026-09-10-performance.md) | performance | 0/2 held | **the entry chunk a first visit downloads** — 645806 (was 600420 on 2026-09-02); **bytes past the last size somebody agreed to** — 4706 (was 0 on 2026-09-07) | — |
| [2026-09-10](2026-09-10-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-10](2026-09-10-reviewer.md) | reviewer | 1/3 held | **exports with no comment above them** — 331 (was 253 on 2026-09-02); **CSS rule bodies copied word for word from elsewhere** — 59 (was 47 on 2026-08-30) | — |
| [2026-09-09](2026-09-09-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-09](2026-09-09-architect.md) | architect | 3/3 held | — | — |
| [2026-09-09](2026-09-09-copy.md) | copy | 1/1 held | — | — |
| [2026-09-09](2026-09-09-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-09](2026-09-09-journeys.md) | journeys | no standing number | — | — |
| [2026-09-09](2026-09-09-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-09](2026-09-09-performance.md) | performance | 1/2 held | **bytes past the last size somebody agreed to** — 1169 (was 0 on 2026-09-07) | — |
| [2026-09-09](2026-09-09-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-09](2026-09-09-reviewer.md) | reviewer | 1/3 held | **exports with no comment above them** — 329 (was 253 on 2026-09-02); **CSS rule bodies copied word for word from elsewhere** — 59 (was 47 on 2026-08-30) | — |
| [2026-09-08](2026-09-08-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-08](2026-09-08-architect.md) | architect | 2/2 held | — | — |
| [2026-09-08](2026-09-08-copy.md) | copy | 1/1 held | — | — |
| [2026-09-08](2026-09-08-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-08](2026-09-08-journeys.md) | journeys | no standing number | — | — |
| [2026-09-08](2026-09-08-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-08](2026-09-08-performance.md) | performance | 0/2 held | **the entry chunk a first visit downloads** — 699999 (was 600420 on 2026-09-02); **bytes past the last size somebody agreed to** — 3899 (was 0 on 2026-09-07) | — |
| [2026-09-08](2026-09-08-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-08](2026-09-08-reviewer.md) | reviewer | 1/3 held | **exports with no comment above them** — 331 (was 253 on 2026-09-02); **CSS rule bodies copied word for word from elsewhere** — 59 (was 47 on 2026-08-30) | — |
| [2026-09-07](2026-09-07-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-07](2026-09-07-architect.md) | architect | 2/2 held | — | — |
| [2026-09-07](2026-09-07-copy.md) | copy | 1/1 held | — | — |
| [2026-09-07](2026-09-07-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-07](2026-09-07-journeys.md) | journeys | no standing number | — | — |
| [2026-09-07](2026-09-07-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-07](2026-09-07-performance.md) | performance | 0/1 held | **the entry chunk a first visit downloads** — 694503 (was 600420 on 2026-09-02) | — |
| [2026-09-07](2026-09-07-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-07](2026-09-07-reviewer.md) | reviewer | 1/3 held | **exports with no comment above them** — 331 (was 253 on 2026-09-02); **CSS rule bodies copied word for word from elsewhere** — 59 (was 47 on 2026-08-30) | — |
| [2026-09-06](2026-09-06-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-06](2026-09-06-architect.md) | architect | 2/2 held | — | — |
| [2026-09-06](2026-09-06-copy.md) | copy | 1/1 held | — | — |
| [2026-09-06](2026-09-06-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-06](2026-09-06-journeys.md) | journeys | no standing number | — | — |
| [2026-09-06](2026-09-06-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-06](2026-09-06-performance.md) | performance | 0/1 held | **the entry chunk a first visit downloads** — 722753 (was 600420 on 2026-09-02) | — |
| [2026-09-06](2026-09-06-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-06](2026-09-06-reviewer.md) | reviewer | 0/3 held | **exports nothing outside their own file uses** — 52 (was 0 on 2026-09-02); **exports with no comment above them** — 360 (was 253 on 2026-09-02); **CSS rule bodies copied word for word from elsewhere** — 60 (was 47 on 2026-08-30) | — |
| [2026-09-05](2026-09-05-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-05](2026-09-05-architect.md) | architect | 2/2 held | — | — |
| [2026-09-05](2026-09-05-copy.md) | copy | 1/1 held | — | — |
| [2026-09-05](2026-09-05-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-05](2026-09-05-journeys.md) | journeys | no standing number | — | — |
| [2026-09-05](2026-09-05-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-05](2026-09-05-performance.md) | performance | 0/1 held | **the entry chunk a first visit downloads** — 753610 (was 600420 on 2026-09-02) | — |
| [2026-09-05](2026-09-05-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-05](2026-09-05-reviewer.md) | reviewer | 0/3 held | **exports nothing outside their own file uses** — 44 (was 0 on 2026-09-02); **exports with no comment above them** — 344 (was 253 on 2026-09-02); **CSS rule bodies copied word for word from elsewhere** — 56 (was 47 on 2026-08-30) | — |
| [2026-09-04](2026-09-04-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-04](2026-09-04-architect.md) | architect | 2/2 held | — | — |
| [2026-09-04](2026-09-04-copy.md) | copy | 1/1 held | — | — |
| [2026-09-04](2026-09-04-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-04](2026-09-04-journeys.md) | journeys | no standing number | — | — |
| [2026-09-04](2026-09-04-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-04](2026-09-04-performance.md) | performance | 0/1 held | **the entry chunk a first visit downloads** — 650621 (was 600420 on 2026-09-02) | — |
| [2026-09-04](2026-09-04-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-04](2026-09-04-reviewer.md) | reviewer | 0/3 held | **exports nothing outside their own file uses** — 28 (was 0 on 2026-09-02); **exports with no comment above them** — 312 (was 253 on 2026-09-02); **CSS rule bodies copied word for word from elsewhere** — 53 (was 47 on 2026-08-30) | — |
| [2026-09-03](2026-09-03-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-03](2026-09-03-architect.md) | architect | 2/2 held | — | — |
| [2026-09-03](2026-09-03-copy.md) | copy | 1/1 held | — | — |
| [2026-09-03](2026-09-03-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-03](2026-09-03-journeys.md) | journeys | no standing number | — | — |
| [2026-09-03](2026-09-03-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-03](2026-09-03-performance.md) | performance | 0/1 held | **the entry chunk a first visit downloads** — 648435 (was 600420 on 2026-09-02) | — |
| [2026-09-03](2026-09-03-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-03](2026-09-03-reviewer.md) | reviewer | 0/3 held | **exports nothing outside their own file uses** — 25 (was 0 on 2026-09-02); **exports with no comment above them** — 301 (was 253 on 2026-09-02); **CSS rule bodies copied word for word from elsewhere** — 53 (was 47 on 2026-08-30) | — |
| [2026-09-02](2026-09-02-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-02](2026-09-02-architect.md) | architect | 2/2 held | — | — |
| [2026-09-02](2026-09-02-copy.md) | copy | 1/1 held | — | — |
| [2026-09-02](2026-09-02-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-02](2026-09-02-journeys.md) | journeys | no standing number | — | — |
| [2026-09-02](2026-09-02-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-02](2026-09-02-performance.md) | performance | 1/1 held | — | — |
| [2026-09-02](2026-09-02-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-02](2026-09-02-reviewer.md) | reviewer | 2/3 held | **CSS rule bodies copied word for word from elsewhere** — 48 (was 47 on 2026-08-30) | — |
| [2026-09-01](2026-09-01-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-09-01](2026-09-01-architect.md) | architect | 1/2 held | **operations in the vocabulary** — 32 (was 31 on 2026-08-30) | — |
| [2026-09-01](2026-09-01-copy.md) | copy | 1/1 held | — | — |
| [2026-09-01](2026-09-01-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-09-01](2026-09-01-journeys.md) | journeys | no standing number | — | — |
| [2026-09-01](2026-09-01-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-09-01](2026-09-01-performance.md) | performance | 0/1 held | **largest built JavaScript chunk** — 737756 (was 673076 on 2026-08-29) | — |
| [2026-09-01](2026-09-01-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-09-01](2026-09-01-reviewer.md) | reviewer | 1/3 held | **exports nothing outside their own file uses** — 139 (was 129 on 2026-08-30); **exports with no comment above them** — 307 (was 277 on 2026-08-30) | — |
| [2026-08-31](2026-08-31-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-08-31](2026-08-31-architect.md) | architect | 1/2 held | **operations in the vocabulary** — 32 (was 31 on 2026-08-30) | — |
| [2026-08-31](2026-08-31-copy.md) | copy | 1/1 held | — | — |
| [2026-08-31](2026-08-31-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-08-31](2026-08-31-journeys.md) | journeys | no standing number | — | — |
| [2026-08-31](2026-08-31-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-08-31](2026-08-31-performance.md) | performance | 0/1 held | **largest built JavaScript chunk** — 713306 (was 673076 on 2026-08-29) | — |
| [2026-08-31](2026-08-31-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-08-31](2026-08-31-reviewer.md) | reviewer | 0/3 held | **exports nothing outside their own file uses** — 137 (was 129 on 2026-08-30); **exports with no comment above them** — 304 (was 277 on 2026-08-30); **CSS rule bodies copied word for word from elsewhere** — 49 (was 47 on 2026-08-30) | — |
| [2026-08-30](2026-08-30-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-08-30](2026-08-30-architect.md) | architect | 2/2 held | — | — |
| [2026-08-30](2026-08-30-copy.md) | copy | 1/1 held | — | — |
| [2026-08-30](2026-08-30-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-08-30](2026-08-30-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-08-30](2026-08-30-performance.md) | performance | 1/1 held | — | — |
| [2026-08-30](2026-08-30-qa-tester.md) | qa-tester | 1/1 held | — | — |
| [2026-08-30](2026-08-30-reviewer.md) | reviewer | 2/2 held | — | — |
| [2026-08-29](2026-08-29-accessibility.md) | accessibility | 2/2 held | — | — |
| [2026-08-29](2026-08-29-architect.md) | architect | 2/2 held | — | — |
| [2026-08-29](2026-08-29-copy.md) | copy | 1/1 held | — | — |
| [2026-08-29](2026-08-29-design-auditor.md) | design-auditor | 2/2 held | — | — |
| [2026-08-29](2026-08-29-market-researcher.md) | market-researcher | no standing number | — | — |
| [2026-08-29](2026-08-29-performance.md) | performance | 1/1 held | — | — |
| [2026-08-29](2026-08-29-qa-tester.md) | qa-tester | 1/1 held | — | — |

<!-- end generated -->

## Before the runs were automated

The three review days below predate `persona-run.mjs`. They are paragraphs
of measured prose rather than a goals table, so nothing generates them and
nothing should overwrite them — they are still the most detailed reading this
codebase has had.

| Date | Persona | What it found |
| --- | --- | --- |
| [2026-08-24b](2026-08-24b-design.md) | design | Third run, second today; every standing finding re-measured against `5c1d1d5`, which landed underneath me mid-review (lesson #7, twice running). **The title-row work is right and measures right**: nine zooms from 149% to 25%, gap above the card **6.00 ± 0.02 screen px at every one** and **0.00 px of movement on select**, and `titlebar.test.ts` / `worldchrome.test.ts` carry the mutations that walked past their own first drafts. But the fix stopped at the class it was about. `.version-badge` is counter-scaled by the same line of `ItemView` and still positioned in WORLD px — `bottom: -9px; right: 14px` — so its gap below the card runs **11.93 screen px at 149% to 1.60 at 20%** on an element that is 27.7×16 in every row of that table, and below **43%** (derived `6 > 14·s`, first seen at 39%) it slides under `.resize-handle-se`, measured 0.53×9.52 px growing to 3.20×7.80 — while the CSS two lines above says every corner belongs to a handle *and that is why the badge sits on the edge*. `worldchrome.test.ts`'s own list names the four handles individually for exactly this reason and omits the badge; three strings fix it. **Focus ring, third run, now with a number per ground**: tabbed 40 times in dark, **26 distinct stops, every one `2px solid rgb(64,89,216)`** — 3.32 on `--ground`, 3.05 on `--panel`, **2.90** on `--card`, **2.50** on `--chip`, against SC 1.4.11's 3:1; a `--focus` token (`#1f3fd0` / `#8fa8ff`) takes it to 6.32–8.41 and is a no-op in light. `--ink-soft` on `--chip` is **4.41 dark / 4.54 light** and is now TWO rules, so it is the token and not the rule: `#868f9e` → `#8891a0` gives 4.53/5.26/6.03. `color-scheme` measured `normal` in all four theme states (third run). **9 of 29 rendered controls under 24×24**, smallest `.attached-chip button` at **13.6×10 = 136px² of a 576px² floor**. Trash button still the 1 of 26 tab stops with no accessible name. New `packages/web/test/scale.test.ts` (green, 10 cases, **10 mutations — 8 caught on the right case, 2 negative controls silent**, including the parser blinded) ratchets what had none: **407 spacing lengths in 25 distinct values**, 106 radius literals in 14 against 10 `var(--radius)`, **8 rules spelling out `border-radius: 8px`**, 170 font-sizes in 17 with five half-pixel. It imposes no 4px grid — nobody chose one — only *do not invent a new step*, as an equality so a fix must be recorded. The contrast probe was WRONG first (sRGB denominator 2.055) and reported 32 findings; self-tested against the repo's own published 5.12/5.15 it reports **9 of 196 distinct text elements over 1,550 samples in four theme states**, 8 of them the one already-ratcheted accent-as-ink cause and the 9th a `:disabled` control. Green: **zero dead tokens** (39 declared, 39 referenced), zero literal colours, the layer scale held across two new components (45 z-index, 29 tokenised, the 16 raw ones all local ordering inside `.item`), the third state stamped before first paint, and the `?` list true in BOTH directions — every key the handlers answer is documented, `Z` included, which is the direction `shortcuts.test.ts` does not check. Copy: zero hits on every greppable `slop.ts` tell; the only matches in the repo are comments arguing against them. |
| [2026-08-24b](2026-08-24b-qa.md) | qa | Third run, second today. **53 mutations, 24 killed as found (45%)** — 27 of 29 survivors now dead, 2 equivalent. The newer the file, the more the test was written from the path rather than from the rule; the pattern is now three runs old. **The two guards written this weekend to prevent vacuous passes were both vacuous.** `worldchrome.test.ts`'s `has rules for every selector it claims to check` — the comment says "so the file cannot pass vacuously" — passed 226/226 with `.item.peeked`'s ring DELETED (a descendant rule kept the list non-empty and the sizing sweep then had nothing to reject) and with `.resize-handle` renamed to `.resize-handle-base` (the four corner rules are superstrings). `titlebar.test.ts`, hours old, passed 3/3 alone with the rule it exists to guard deleted. Both closed with existence-AND-function checks and a boundary-aware matcher; 12 mutations, 12 killed. New **lesson #16**. The same file did not watch `.item-titlebar` at all, so the hop bug the next commit fixed could be restored, both halves, with the web suite green — closed and **proved against the pre-fix CSS**. **`e0dc1b2`'s "floor that was not one" had no guard**: `Math.max(MIN_NAME_ROOM, …)` drew the name through the star at 13%, and the rule lived inline in a component nothing could import (lesson #5, one file along). Extracted to `nameRoom`/`nameFits` in `lib/chrome.ts`; the guard asserts LINEARITY rather than the constants, so a 1px floor dies and retuning does not lie (9 mutations, 9 killed, new **lesson #17**). **`alreadyWritten`'s backwards oplog scan could be truncated to the LAST ENTRY** with `idempotency.test.ts` green — every case retried with nothing in between, while the real shape is a queue and other people writing; the retry is now buried under five of the actor's own ops and under another actor's (new **lesson #18**). **`parseRange`'s four boundary branches were all optional** — `bytes=<size>-` (what `curl -C -` sends when finished), an inverted range, a trailer longer than the file, and `bytes=-0` — with `blobs.test.ts` green; three now die, one is an equivalent mutant named. `size === 0` is unreachable only because three separate doors refuse it, so the reachability argument is now a test. **`mentions.ts`'s word-boundary controls were all ASCII**: `/[\p{L}\p{N}_]/u` → `/[A-Za-z0-9_]/` was green, which makes `سلام@دیون` a mention. Two people with one name (the default case for agents) reach exactly one, silently — pinned, not fixed, because it needs a design answer. **The flake was `restart.test.ts` and it is the copy that never got the fix**: `stdio: "ignore"`, a bare `the other copy never came up`, and a 15s budget nobody re-measured when the global went to 30s — the evidence habit was learned in `daemon-takeover.test.ts` and written down. Now fails in 164ms with the child's stderr. That run also found `expect(root).toMatch(/isocan$/)`, a test asserting the checkout's DIRECTORY NAME. `geometry.test.ts`, landed under me, is the best new test of the week. Lesson #7 recurred a third day (`5c1d1d5` swept this review's files — and said so by name, which is new). |
| [2026-08-24b](2026-08-24b-architecture.md) | architect | Third run, second today; standing findings re-measured, not recalled. **Two green suite runs** (1071 passed, 112 files, 57.6s), typecheck clean, core still one dependency and zero `node:` imports, `applyOperation` exported once and every `canvas.items[…]` write outside the reducer is a read. **N1 fixed, and better than proposed** — `c088f61` normalizes `item.add` fully in the engine so the reducer's own search is a no-op on the way back, with `positionIsMeaningful` moved to core; D8 is the first drift row in three runs closed by the CODE. **The worst finding is measured divergence**: three mime tables in two directions, and `kinds.ts:34` names `application/pdf` — a type the CLI's table cannot produce — so `isocan add report.pdf` is `other` and a browser drop of the same file is `document`, which is exactly what that file's own comment says it exists to prevent. **Second: the door checks who you are exhaustively and what you sent not at all.** `POST /api/ops {"type":"item.move","x":"banana","y":null}` → **200, applied, durably logged**; `Operation` is a TypeScript union and TypeScript is not there at runtime. Bounded today; `extensions.md:60` (`does` may be an `Operation`) and phase 10's IndexedDB queue unbound it. **`architecture.md`'s "Distance to the map" lists the Share dialog and grant routes as unbuilt** — `ShareDialog.tsx`, `http.ts:786/818/876` and `main.ts:1351` shipped in phase 7; `placement.ts`/`fit.ts` still 0 mentions. The retired "on call" presence is still taught in **five** places, one of them `Presence.tsx:19-22` describing a dashed ring the component has no rule for. Judged `extensions.md`: model correct (`role=tool` is invariant 3 exactly, no new op), but `role` is a namespace with no registry, `does` needs runtime validation first, and "Both surfaces" is satisfied by `--prop` — an escape hatch `isocan star` and `isocan design` both declined to accept. `cloud-desk.ts`'s "one writer" is **five** (`:118, :262, :396, :420, :452`), all correct, and the invariant actually held is `denormalize`. Tarball worse again: 396 files / 5.1 MB, **47% docs+tests+infra**, 113 test files inside `packages/`. `npm test`: **44 of 112 files are 97% of the cost** (core's 31 files: 192ms total); CI **9 red of 100 release runs**, every one at `npm test`, and **0 of 9 since the 30s timeout landed**. Found the `worldchrome` allowlist stop watching the titlebar when the rule moved selectors — **closed under me** by the session that owns the file, better than proposed. |
| [2026-08-24](2026-08-24-qa.md) | qa | Second run; standing findings re-checked by running them. **`main` is green again**; the stamp and undo-stack guards hold. **42 mutations on the weekend's three files, only 22 killed as found (52%) against last run's 60/63 on the mature core** — 17 survivors now dead, 3 equivalent. The weekend's code was the weak half. `placement.ts`: `overlaps()`'s ENTIRE y test can become `a.y === b.y` — a box one pixel lower reads as clear — with the core suite green 340/340, because every fixture collides along x; six more survivors covered the clearance, the lattice gap, the tie-break, the distance sort and the give-up path. It matters more now that `item.add` resolves through it inside the reducer. `spatialnav.ts`: **the ⌘Up fix was tested on one arm of a four-arm switch** — the identical regression on Down and on Left left the web suite green 178/178; `ORTHOGONAL_WEIGHT` and centre-vs-corner were also unmeasured. `fit.ts`: a width-only or height-only fit was silently dropped. 34 new cases, each proved by the mutation it was written for; one of my own tests derived its fixture from the constant under test and passed for the wrong reason (new lesson #11). **The flake is named**: 6 more clean runs proved nothing, so I measured the suite under 24x CPU load — **90 tests over 2500ms and 7 failures**, five at the 5s default in `identity.test.ts`, `restart.test.ts` and three MORE cases of `session-identity.test.ts`, whose one named case had just been fixed alone. `vitest.config.ts` now sets 30s with the measurement beside it; same load, **7 → 0**. `grade.mjs --selftest` is real — 9 breaks, 9 caught by name — but **nothing runs it**. Two guards had the silent-zero shape and passed with their parser broken (`oneblock`, `layers`), both closed and proved both ways. `mentions.ts` migrated off the stamped name: the @-menu offered a renamed person under their old name, which reached nobody. Three copies of the `freePort` TOCTOU remain. |
| [2026-08-24](2026-08-24-design.md) | design | Second run; every standing finding re-measured rather than recalled — **nine of nine app findings and five of five marketing findings are still true**, two of them worse (spacing 23 → 32 distinct values, 325 → 403 declarations; `.cursor-chip em` dims white to 3.50:1 over Teal, putting six of seven identity colours under 4.5). The accent ratchet from the baseline held across a whole new component: 0 new offenders, 0 z-index outside the scale. The new `DesignSystemView` is the priority and its own claim is the worst finding: `readableInk` measures every swatch against black-or-white, whose floor over the whole sRGB cube is **4.58:1**, so the badge that exists to catch an unreadable palette cannot ever fail — while `prj_CIhLRcdYrD`'s own `text-muted #858688` is **3.27:1** on its own `surface` and prints 5.8. `checkDesign` is in core, the CLI runs it, the view stops one import short. At the 420×320 `isocan add` gives the item it renders **15,359px into 318px (48 screens)** with the masthead alone taking 88% and the first swatch 191px below the fold; `⇧F` caps at 2,400 (16%). `.ds-prose` renders the same `remarkGfm` markdown with 2 rules where `.md-view` has 12, so a table loses its borders and pushes the view 33px sideways. Three of the view's own labels are under 4.5:1 in **every** theme, all by `opacity` — including the contrast badge itself, printing "4.6" at 3.77:1. New `packages/web/test/dimmed.test.ts` (green, 7 mutations) derives the 0.93 opacity budget from the tokens, proves the 4.58 floor by search, and ratchets the four rules. `scripts/grade.mjs` does not overlap: it grades files, gives marketing 8/8, and cannot see a React view at all. |
| [2026-08-24](2026-08-24-architecture.md) | architect | Second run; standing findings re-checked, not remembered. **Finding 1 is closed with a test.** The substring guard had already cost something: `fit` (`main.ts:2743`, shipped this week on both surfaces), `session move` and `trash empty` were all registered, all absent from the guide, all green — `surface.test.ts` now derives the documented set from inline code spans and a second test freezes the prose regression. **Finding 4 fixed for the named test** by another session mid-review (`3c7825e`), with a better diagnosis than the review proposed — but the class reproduced: of five runs here, four green (1032 tests, 35s) and one red (8 tests, 3 files) during the one run that took 68.8s under a concurrent session. Load, not logic, again. **Finding 5 worse**: `docs/` grew to 1,315 KB of a 5.0 MB tarball nothing reads. Findings 2, 3a–c, 6, 7 and D1–D4 all still true. New: `item.add`'s final position is decided in the reducer and never logged, so `isocan add b.md --at 0,0 --json` reports `0,0` for an item measured at **460,0** — and `nearestFreeSpot` is now frozen into replay semantics (engine.ts:1529 normalizes the anchor but not the collision). `fit` is one gesture and N+1 undo steps on both surfaces, identically. `architecture.md` claims the whole system is mapped and mentions `placement.ts`/`fit.ts` zero times. Judged both proposals: `item.adopt`'s shape cannot be applied purely (the reducer would have to mint version ids) and its inverse is **not** computable as claimed — `invertOperation` returns one op, so adopt needs a new internal op, not the two that exist; counter-shape proposed. `content-origin.md` accepted — split the local half from the hosted half, design blob addressing first, and land a seam-test-shaped guard on `allow-same-origin`. |
| [2026-08-23](2026-08-23-qa.md) | qa | Baseline. 63 mutations, **60 killed** — the reducer, inverses and per-actor undo stacks are genuinely guarded. Three real findings. `110027d` committed a live mutation into `packages/core/src/reducer.ts`, dropping `item.add`'s trash check, so **main is red** (fix in the working tree). Lesson #2's guard defined its own `nameOf` and imported nothing — reintroducing "null is working" left it 10/10 green; the rule now lives in `sessionName` and the test imports it (5 mutations, 5 killed), though seven other call sites still use the stamped name. The reducer's own "every mutation stamps updatedAt/updatedBy" was never checked — dropping `item.move`'s stamp was the one genuine survivor (now 13 mutations, 13 killed). `oneblock`'s count only sees a *second* bare rule: 2 mutations on the 57 classes that lack a canonical block survived the whole suite; partly closed with a derived modifier invariant. A no-op `discardUndoTarget` HANGS the suite instead of failing it — new `undo-stacks.test.ts` (10/10). All 45 skips are the emulator-gated cloud suites, correctly designed and CI-enforced. The daemon-takeover flake did not reproduce in 8 runs or under 3× CPU oversubscription, and the port hypothesis measured 0 collisions in 3,900 allocations; hardened anyway with a per-worker port range and failures that name their cause. |
| [2026-08-23](2026-08-23-design.md) | design | Baseline. The two worst app findings share one root cause: `--accent` is a FILL in dark and the app uses it as ink — 14 rules paint text at 2.5–2.9:1 on graphite, and the focus ring itself is 2.90:1 on nine of nineteen focusable controls (under SC 1.4.11's 3:1) while measuring 6.9–7.8:1 in light. `--accent-text` already exists for this. `color-scheme` is never declared, so scrollbars and native controls stay light in dark mode. Teal and Amber are 4.23/4.24:1 under their white initials. Spacing and radii still have no guard: 23 distinct spacing values (64% off the 4px grid) and 13 literal radii against 11 uses of `--radius`. Added `packages/web/test/accent.test.ts` (green, mutation-tested) to ratchet the 14. Marketing: the focus ring is 1.81:1 inside the closing band, and the crew chips wear four colours `IDENTITY_COLORS` does not contain — one of them the cobalt the product reserves. |
| [2026-08-23](2026-08-23-architecture.md) | architect | Isomorphism holds — every op the web issues, the CLI issues. But `surface.test.ts:49` matches substrings, so `session move` is registered and absent from the guide with the build green; nothing watches the web surface at all. Three computations duplicated across clients, one already divergent (a 5,200-byte file is "5.1 KB" in the CLI and "5 KB" in the files panel). `npm test` failed a different test in 2 of 3 runs. README drift in four places, one self-contradicting ("On call" vs #60). |
