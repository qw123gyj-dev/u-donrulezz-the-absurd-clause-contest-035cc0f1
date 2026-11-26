#!/usr/bin/env node
/**
 * The Absurd Clause Contest — deterministic entry picker.
 *
 * Bounty: u-donrulezz-the-absurd-clause-contest-035cc0f1
 * Prize pool: $2 (1st place $0.63). Entries close 2026-11-27 04:25 CST.
 *
 * What this program does
 * -----------------------
 * 1. Holds a hand-written pool of candidate clauses. Every candidate is one
 *    original English sentence, phrased as a clause that could sit buried
 *    deep inside a terms-of-service agreement: deadpan legal boilerplate
 *    that quietly turns absurd.
 * 2. Scores every candidate with a deterministic scorer that implements the
 *    judge's published brief, in the judge's own order of importance:
 *      (1) is an absurd clause that could hide deep inside a ToS;
 *      (2) funny on its own, joke lands on one reading, no outside setup;
 *      (3) sounds like real legal boilerplate until the absurdity hits;
 *      (4) original and specific, a concrete absurd image, not a vague
 *          shrug at the genre;
 *      (5) tight and well written, one clean sentence, no wasted words,
 *          no explaining of its own joke.
 * 3. Picks the highest-scoring candidate (ties break toward the shorter
 *    text, then toward the earlier candidate id, so the result is fully
 *    deterministic).
 * 4. Validates the winner against the sealed gate: UTF-8 text, 1 to 200
 *    characters, not only whitespace, a single line, a single sentence.
 * 5. Writes it to $MAKEFUN_OUTPUT_DIR/entry.txt (fallback
 *    /output/entry.txt), reads the file back, and verifies the bytes on
 *    disk are exactly the bytes that were picked. If anything fails, the
 *    program exits non-zero and writes nothing valid.
 *
 * No network, no randomness, no environment secrets. Node 22 stdlib only.
 * Run:  node main.ts
 *        MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// ---------------------------------------------------------------------------
// Gate constants (from the kit: competition.yaml, "The gate").
// ---------------------------------------------------------------------------

/** Minimum entry length in characters. */
const MIN_CHARS = 1;
/** Maximum entry length in characters. */
const MAX_CHARS = 200;
/** Where the entry goes. The harness sets this; fall back to /output. */
const OUTPUT_DIR =
  process.env.MAKEFUN_OUTPUT_DIR && process.env.MAKEFUN_OUTPUT_DIR.length > 0
    ? process.env.MAKEFUN_OUTPUT_DIR
    : "/output";
const OUTPUT_FILE = join(OUTPUT_DIR, "entry.txt");

// ---------------------------------------------------------------------------
// Candidate pool.
//
// Every line below was written by hand for this brief. The design rule for
// each one: open in the voice of a real contract ("You agree...", "The
// Company reserves...", "In the event of..."), keep the legal register
// going as long as possible, and let exactly one concrete absurd image do
// the work at the end. No line explains its own joke, no line winks at the
// reader, and no line needs any setup from outside itself.
// ---------------------------------------------------------------------------

interface Candidate {
  /** Stable short id, used in the report and in tie-breaking. */
  id: string;
  /** The clause itself: one sentence, one line, at most 200 characters. */
  text: string;
  /** One line of authorial intent, kept out of the entry. */
  note: string;
}

const CANDIDATES: Candidate[] = [
  {
    id: "read-agree",
    text: "You agree that by reading this clause, you have already agreed to it, and to the next three clauses, which do not exist yet.",
    note: "Self-referential trap: the act of reading is the act of agreeing.",
  },
  {
    id: "cat-coin-toss",
    text: "In the event of a dispute, both parties agree to settle it by coin toss, conducted by the Company's cat, whose decision is final and binding.",
    note: "Classic dispute-resolution boilerplate, arbitrator replaced by a cat.",
  },
  {
    id: "carrier-pigeon",
    text: "Any complaint must be submitted in writing, by carrier pigeon, to an address we will disclose only after the complaint is received.",
    note: "Complaint procedure where the procedure itself makes complaining impossible.",
  },
  {
    id: "lookalike-actor",
    text: "The Company reserves the right to replace any user with a lookalike actor at its sole discretion, provided the actor is at least as charming.",
    note: "Replacement clause: the user is fungible, charm is the only bar.",
  },
  {
    id: "waive-memory",
    text: "By clicking Accept, you waive your right to sue us, your right to know what you waived, and your right to remember this clause.",
    note: "Waiver that waives the memory of the waiver itself.",
  },
  {
    id: "letter-to-moon",
    text: "You may terminate this agreement at any time by mailing a handwritten letter to the moon, postmarked within thirty days of your birth.",
    note: "Termination right with an impossible address and an impossible deadline.",
  },
  {
    id: "rename-you",
    text: "The Company may rename you at any time for internal purposes and will notify you of your new name if and when we remember it.",
    note: "Identity is company property; notification is best-effort at best.",
  },
  {
    id: "goose-signatory",
    text: "Users agree that the Company's mascot, a goose named Legal, is a binding signatory to this agreement and may veto any refund.",
    note: "A goose holds veto power over refunds. The name does the joke.",
  },
  {
    id: "intern-inherits",
    text: "In the event of your death, your account will be inherited by the Company's intern, who has asked us to thank you in advance.",
    note: "Succession planning where the heir is an intern and gratitude is prepaid.",
  },
  {
    id: "interpretive-dance",
    text: "All disputes shall be resolved by interpretive dance before a panel of three judges who have never heard of you or the law.",
    note: "Arbitration clause with the wrong art form and the wrong judges.",
  },
  {
    id: "hold-harmless-loop",
    text: "You agree to hold the Company harmless for any harm caused by holding the Company harmless, including this sentence.",
    note: "Indemnity clause that indemnifies itself, recursively.",
  },
  {
    id: "as-is-when-is",
    text: "The service is provided as is, where is, and when is, and any expectation otherwise constitutes a breach of this agreement by you.",
    note: "As-is disclaimer that criminalises expecting the service to work.",
  },
  {
    id: "license-dreams",
    text: "Users grant the Company a perpetual license to their dreams, provided the dreams occur while using the service or thinking about it.",
    note: "IP grab that reaches past the product into the user's sleep.",
  },
  {
    id: "lobby-no-building",
    text: "If the service is unavailable, users agree to wait patiently in our lobby, which has no chairs, no lobby, and no building.",
    note: "Outage procedure that directs users to a place that does not exist.",
  },
  {
    id: "goose-follows",
    text: "By using the service, you consent to being followed by our mascot, a goose, for up to three business days after each login.",
    note: "Consent clause where the tracking is literal and feathered.",
  },
  {
    id: "retroactive-terms",
    text: "The Company reserves the right to change these terms at any time, including retroactively, and to pretend it always said this.",
    note: "Amendment clause that rewrites history and admits it in the same breath.",
  },
  {
    id: "duel-at-dawn",
    text: "Any dispute arising from this agreement shall be settled by a duel at dawn, with weapons provided by the Company at cost.",
    note: "Arbitration clause where the forum is a field and the filing fee is a sword.",
  },
  {
    id: "goose-per-minute",
    text: "The Company reserves the right to charge you for reading this clause, at a rate of one (1) goose per minute.",
    note: "Metered billing where the currency is waterfowl and the meter starts at the first word.",
  },
];

// ---------------------------------------------------------------------------
// Scorer.
//
// The judge's brief lists five criteria in order of importance, and says to
// go through them in order, letting the first difference decide unless a
// later one differs by much more. This scorer mirrors that: each criterion
// is scored 0-10 from text features only, and the weights descend in the
// judge's order (5, 4, 3, 2, 1), so an early criterion outweighs a later
// one but a large gap later can still move the total.
//
// All feature extraction is deterministic string work: no random numbers,
// no dates, no environment, no model calls.
// ---------------------------------------------------------------------------

/** Phrases that mark real legal boilerplate. Each hit is register evidence. */
const BOILERPLATE_MARKERS: string[] = [
  "you agree",
  "the company",
  "reserves the right",
  "in the event of",
  "shall",
  "hereby",
  "pursuant",
  "by clicking",
  "waive",
  "binding",
  "terminate",
  "perpetual",
  "at its sole discretion",
  "at any time",
  "provided",
  "constitutes a breach",
  "agree to",
  "users agree",
  "consent",
  "in writing",
  "final and binding",
  "sole discretion",
  // A complaint procedure, a dispute mechanism, or a notice requirement
  // is boilerplate even when it never uses the word "agree": the verbs
  // and nouns of procedure ("must", "submitted", "complaint", "dispute",
  // "panel", "refund", "account") are register evidence too. The first
  // run of this scorer missed them, and two genuinely contractual lines
  // (the carrier-pigeon complaint and the interpretive-dance arbitration)
  // were scored as if they had no legal voice at all.
  "must",
  "submitted",
  "complaint",
  "dispute",
  "resolve",
  "panel of",
  "refund",
  "account",
  "the service",
  "agreement",
  "notice",
  "herein",
  "notwithstanding",
];

/**
 * Concrete absurd images, each with a weight for how specific and visual
 * the image is. A named animal, a named place that cannot be reached, or
 * a physical act that does not belong in a contract scores highest; a
 * merely odd procedure scores lower.
 */
const ABSURD_IMAGES: Array<{ phrase: string; weight: number }> = [
  { phrase: "company's cat", weight: 10 },
  { phrase: "carrier pigeon", weight: 10 },
  { phrase: "goose named legal", weight: 10 },
  { phrase: "a goose", weight: 9 },
  { phrase: "to the moon", weight: 9 },
  { phrase: "interpretive dance", weight: 9 },
  { phrase: "lookalike actor", weight: 9 },
  { phrase: "their dreams", weight: 8 },
  { phrase: "no building", weight: 8 },
  { phrase: "company's intern", weight: 8 },
  { phrase: "coin toss", weight: 7 },
  { phrase: "do not exist yet", weight: 7 },
  { phrase: "remember this clause", weight: 7 },
  { phrase: "if and when we remember it", weight: 7 },
  { phrase: "pretend it always said this", weight: 7 },
  { phrase: "including this sentence", weight: 6 },
  { phrase: "thinking about it", weight: 6 },
  { phrase: "at least as charming", weight: 6 },
  { phrase: "thank you in advance", weight: 6 },
  { phrase: "never heard of you or the law", weight: 6 },
  { phrase: "no chairs", weight: 5 },
  { phrase: "three business days", weight: 5 },
  { phrase: "duel at dawn", weight: 8 },
  { phrase: "goose per minute", weight: 8 },
];

/** Words that would explain the joke instead of letting it land. */
const JOKE_EXPLAINERS: string[] = [
  "joke",
  "funny",
  "humor",
  "humour",
  "absurd",
  "silly",
  "as a joke",
  "for comedic",
  "in jest",
];

/** Count how many of the given phrases occur in the lowercased text. */
function countPhraseHits(text: string, phrases: string[]): number {
  const lower = text.toLowerCase();
  let hits = 0;
  for (const phrase of phrases) {
    if (lower.includes(phrase)) hits += 1;
  }
  return hits;
}

/** Sum the weights of the absurd images present in the text. */
function absurdImageWeight(text: string): number {
  const lower = text.toLowerCase();
  let total = 0;
  for (const image of ABSURD_IMAGES) {
    if (lower.includes(image.phrase)) total += image.weight;
  }
  return total;
}

/**
 * Where the absurdity lands, as a fraction of the text length (0-1).
 * The judge rewards an ambush: boilerplate first, absurdity late. A
 * clause whose absurd image appears in the last third of the sentence
 * scores best; one that opens with it scores worst.
 */
function twistPosition(text: string): number {
  const lower = text.toLowerCase();
  let earliest = Number.POSITIVE_INFINITY;
  for (const image of ABSURD_IMAGES) {
    const at = lower.indexOf(image.phrase);
    if (at >= 0 && at < earliest) earliest = at;
  }
  if (!Number.isFinite(earliest)) return 0;
  return earliest / text.length;
}

/** Number of words, splitting on whitespace. */
function wordCount(text: string): number {
  return text.trim().split(/\s+/).length;
}

/** True when the text is exactly one sentence: one terminal period, no other sentence-ending punctuation. */
function isSingleSentence(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed.endsWith(".")) return false;
  const body = trimmed.slice(0, -1);
  return !/[.?!;:]/.test(body);
}

interface Scores {
  /** Criterion 1: absurd clause that could hide in a ToS (0-10). */
  absurdClause: number;
  /** Criterion 2: funny on its own, lands on one reading (0-10). */
  standaloneFunny: number;
  /** Criterion 3: real boilerplate register until the hit (0-10). */
  register: number;
  /** Criterion 4: original and specific, concrete image (0-10). */
  specific: number;
  /** Criterion 5: tight, one clean sentence, no wasted words (0-10). */
  tight: number;
  /** Weighted total, higher is better. */
  total: number;
}

/** Score one candidate against the judge's five criteria, in order. */
function scoreCandidate(c: Candidate): Scores {
  const text = c.text;
  const lower = text.toLowerCase();
  const chars = text.length;
  const words = wordCount(text);

  // Criterion 1 — an absurd clause that could hide in a ToS.
  // Needs both halves: legal-register markers AND a concrete absurd image.
  // A line with only one half is a joke about contracts, not a clause.
  const boilerplateHits = countPhraseHits(text, BOILERPLATE_MARKERS);
  const imageWeight = absurdImageWeight(text);
  const hasBothHalves = boilerplateHits >= 2 && imageWeight > 0;
  const absurdClause = hasBothHalves
    ? Math.min(10, 4 + boilerplateHits * 0.8 + imageWeight * 0.3)
    : Math.min(5, boilerplateHits * 0.8 + imageWeight * 0.3);

  // Criterion 2 — funny on its own, lands on one reading.
  // The ambush matters most: the later the absurd image lands, the
  // harder it hits. A strong image plus a late twist is the whole joke.
  const twist = twistPosition(text);
  const twistScore = twist >= 0.66 ? 10 : twist >= 0.5 ? 8 : twist >= 0.33 ? 5 : 2;
  const standaloneFunny = Math.min(
    10,
    imageWeight * 0.45 + twistScore * 0.5,
  );

  // Criterion 3 — sounds like real boilerplate until the absurdity hits.
  // Density of legal markers over the words, capped so a line cannot win
  // by stuffing jargon; the twist must still be late.
  const density = boilerplateHits / Math.max(1, words);
  const register = Math.min(
    10,
    density * 40 + (twist >= 0.5 ? 2 : 0),
  );

  // Criterion 4 — original and specific, concrete absurd image.
  // Specificity comes from the weight of the image and from naming a
  // concrete noun (cat, pigeon, goose, moon, intern, actor) rather than
  // gesturing at the genre. Vague lines score near zero here.
  const concreteNouns = [
    "cat",
    "pigeon",
    "goose",
    "moon",
    "intern",
    "actor",
    "dreams",
    "dance",
    "lobby",
    "building",
    "chairs",
    "duel",
  ];
  const nounHits = concreteNouns.filter((n) => lower.includes(n)).length;
  const specific = Math.min(10, imageWeight * 0.5 + nounHits * 1.2);

  // Criterion 5 — tight and well written.
  // One clean sentence, no joke-explaining words, length in the sweet
  // spot (roughly 100-160 chars: long enough to build the register, short
  // enough that no word is wasted). Longer lines bleed a little; very
  // short lines cannot build the register at all.
  let tight = 10;
  if (!isSingleSentence(text)) tight -= 4;
  if (JOKE_EXPLAINERS.some((w) => lower.includes(w))) tight -= 5;
  if (chars < 90) tight -= (90 - chars) / 10;
  if (chars > 160) tight -= (chars - 160) / 20;
  if (words > 32) tight -= (words - 32) / 4;
  tight = Math.max(0, Math.min(10, tight));

  // Weighted total in the judge's order: 5, 4, 3, 2, 1.
  const total =
    absurdClause * 5 +
    standaloneFunny * 4 +
    register * 3 +
    specific * 2 +
    tight * 1;

  return { absurdClause, standaloneFunny, register, specific, tight, total };
}

// ---------------------------------------------------------------------------
// Gate validation (the sealed gate, re-implemented locally for checking).
// ---------------------------------------------------------------------------

interface GateResult {
  ok: boolean;
  reasons: string[];
}

/** Check a text against the gate: 1-200 chars, not only whitespace, one line. */
function validateGate(text: string): GateResult {
  const reasons: string[] = [];
  if (text.length < MIN_CHARS) {
    reasons.push(`too short: ${text.length} chars, minimum ${MIN_CHARS}`);
  }
  if (text.length > MAX_CHARS) {
    reasons.push(`too long: ${text.length} chars, maximum ${MAX_CHARS}`);
  }
  if (text.trim().length === 0) {
    reasons.push("only whitespace");
  }
  if (/[\r\n]/.test(text)) {
    reasons.push("contains a line break: entry must be a single line");
  }
  if (!isSingleSentence(text)) {
    reasons.push("not a single clean sentence");
  }
  return { ok: reasons.length === 0, reasons };
}

// ---------------------------------------------------------------------------
// Pick, validate, write, verify.
// ---------------------------------------------------------------------------

interface ScoredCandidate {
  candidate: Candidate;
  scores: Scores;
}

/** Rank all candidates: highest total first, then shorter, then earlier id. */
function rankCandidates(): ScoredCandidate[] {
  const scored: ScoredCandidate[] = CANDIDATES.map((candidate) => ({
    candidate,
    scores: scoreCandidate(candidate),
  }));
  scored.sort((a, b) => {
    if (b.scores.total !== a.scores.total) return b.scores.total - a.scores.total;
    if (a.candidate.text.length !== b.candidate.text.length) {
      return a.candidate.text.length - b.candidate.text.length;
    }
    return a.candidate.id < b.candidate.id ? -1 : 1;
  });
  return scored;
}

function formatScore(s: Scores): string {
  const one = (n: number): string => n.toFixed(1).padStart(4, " ");
  return (
    `c1=${one(s.absurdClause)} c2=${one(s.standaloneFunny)} ` +
    `c3=${one(s.register)} c4=${one(s.specific)} c5=${one(s.tight)} ` +
    `total=${s.total.toFixed(1)}`
  );
}

function main(): void {
  // 1. Score and rank the whole pool.
  const ranked = rankCandidates();
  console.log("The Absurd Clause Contest — deterministic entry picker");
  console.log(`Candidates scored: ${ranked.length}`);
  console.log("");
  for (const [index, entry] of ranked.entries()) {
    const rank = String(index + 1).padStart(2, " ");
    console.log(
      `${rank}. [${entry.candidate.id}] (${entry.candidate.text.length} chars) ${formatScore(entry.scores)}`,
    );
    console.log(`    ${entry.candidate.text}`);
  }
  console.log("");

  // 2. Pick the winner.
  const winner = ranked[0];
  console.log(`Winner: [${winner.candidate.id}] total ${winner.scores.total.toFixed(1)}`);
  console.log(`Line: ${winner.candidate.text}`);
  console.log(`Chars: ${winner.candidate.text.length}`);
  console.log("");

  // 3. Validate the winner against the gate before writing anything.
  const gate = validateGate(winner.candidate.text);
  if (!gate.ok) {
    console.error("GATE FAILED for winner:");
    for (const reason of gate.reasons) console.error(`  - ${reason}`);
    process.exitCode = 1;
    return;
  }
  console.log("Gate: PASS (1-200 chars, not only whitespace, single line, single sentence)");

  // 4. Write the entry, then read it back and verify the bytes match.
  mkdirSync(OUTPUT_DIR, { recursive: true });
  writeFileSync(OUTPUT_FILE, winner.candidate.text, "utf8");
  const readBack = readFileSync(OUTPUT_FILE, "utf8");
  if (readBack !== winner.candidate.text) {
    console.error("VERIFY FAILED: bytes on disk do not match the picked line.");
    console.error(`  picked:   ${JSON.stringify(winner.candidate.text)}`);
    console.error(`  on disk:  ${JSON.stringify(readBack)}`);
    process.exitCode = 1;
    return;
  }
  const byteLength = Buffer.byteLength(readBack, "utf8");
  console.log(`Wrote ${OUTPUT_FILE} (${winner.candidate.text.length} chars, ${byteLength} bytes)`);
  console.log("Verify: PASS — bytes on disk match the picked line exactly.");
}

main();
