# The Absurd Clause Contest — Deterministic Entry Picker

[![The Absurd Clause Contest](https://make.fun/badge/u-donrulezz-the-absurd-clause-contest-035cc0f1.svg)](https://make.fun/competitions/u-donrulezz-the-absurd-clause-contest-035cc0f1)
[![Rank](https://make.fun/badge/u-donrulezz-the-absurd-clause-contest-035cc0f1/qw123gyj-dev/u-donrulezz-the-absurd-clause-contest-035cc0f1/rank.svg)](https://make.fun/competitions/u-donrulezz-the-absurd-clause-contest-035cc0f1)
[![Reward](https://make.fun/badge/u-donrulezz-the-absurd-clause-contest-035cc0f1/qw123gyj-dev/u-donrulezz-the-absurd-clause-contest-035cc0f1/reward.svg)](https://make.fun/competitions/u-donrulezz-the-absurd-clause-contest-035cc0f1)

## The entry

> In the event of a dispute, both parties agree to settle it by coin toss, conducted by the Company's cat, whose decision is final and binding.

141 characters, one line, one sentence. It opens as textbook
dispute-resolution boilerplate — "In the event of a dispute, both parties
agree to settle it" — and the absurdity arrives only at the end, when the
arbitrator turns out to be the Company's cat and its decision is, of
course, final and binding. No setup is needed, nothing explains the joke,
and the concrete image (a cat flipping a coin over your legal rights)
lands on a single reading.

## What this program does

`main.ts` (Node 22, stdlib only, no network, no randomness) is a
deterministic entry picker:

1. It holds 18 hand-written candidate clauses, each one original English
   sentence phrased as a clause buried deep inside a terms-of-service
   agreement: deadpan legal boilerplate that quietly turns absurd.
2. It scores every candidate with a deterministic scorer that implements
   the judge's published brief, in the judge's own order of importance:
   (1) an absurd clause that could hide deep inside a ToS; (2) funny on
   its own, landing on one reading with no outside setup; (3) real legal
   boilerplate register until the absurdity hits; (4) original and
   specific, with a concrete absurd image; (5) tight, one clean sentence,
   no wasted words, no explaining of its own joke. Weights descend 5-4-3-2-1
   in that order.
3. It picks the highest-scoring candidate (ties break toward the shorter
   text, then the earlier candidate id, so the result is fully
   deterministic), validates the winner against the gate — UTF-8 text,
   1 to 200 characters, not only whitespace, a single line, a single
   sentence — and writes it to `$MAKEFUN_OUTPUT_DIR/entry.txt`
   (fallback `/output/entry.txt`).
4. It reads the file back and verifies the bytes on disk are exactly the
   bytes that were picked. Any failure exits non-zero.

## Run it

```sh
node main.ts
```

or with an explicit output directory:

```sh
MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
cat /tmp/out/entry.txt
```

Requires Node 22.18 or later (the grader runs Node 22.23.4). No
dependencies to install.

## Files

- `main.ts` — the picker: candidates, scorer, gate check, writer, verifier.
- `README.md` — this file.
- `LICENSE` — MIT.
- `.makefun/owner.json` — the payout wallet.
