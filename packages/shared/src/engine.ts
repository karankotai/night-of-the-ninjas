import { NINJA_CARDS } from "./cards";
import type { CardDef, House, HouseDef, NightPhase } from "./types";
import { RULES } from "./types";

// ─────────────────────────────────────────────────────────────────────────────
// Deterministic RNG (so games/rules tests are reproducible)
// ─────────────────────────────────────────────────────────────────────────────

/** mulberry32 — small, fast, seedable PRNG. Returns floats in [0, 1). */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates shuffle (returns a new array; does not mutate the input). */
export function shuffle<T>(input: readonly T[], rng: () => number): T[] {
  const arr = input.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ─────────────────────────────────────────────────────────────────────────────
// Setup
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Build the set of House cards used for a given player count.
 * Crane/Lotus get ranks 1..N, lowest first; an odd count adds the lone Ronin.
 * e.g. 4 players -> Crane 1-2 + Lotus 1-2.
 *      7 players -> Crane 1-3 + Lotus 1-3 + Ronin.
 */
export function buildHousePool(playerCount: number): HouseDef[] {
  if (playerCount < RULES.MIN_PLAYERS || playerCount > RULES.MAX_PLAYERS) {
    throw new Error(
      `Player count ${playerCount} outside supported range ` +
        `${RULES.MIN_PLAYERS}-${RULES.MAX_PLAYERS}`,
    );
  }
  const pool: HouseDef[] = [];
  const perHouse = Math.floor(playerCount / 2);
  for (let rank = 1; rank <= perHouse; rank++) {
    pool.push({ id: `crane-${rank}`, house: "CRANE", rank });
    pool.push({ id: `lotus-${rank}`, house: "LOTUS", rank });
  }
  if (playerCount % 2 === 1) {
    pool.push({ id: "ronin", house: "RONIN", rank: 0 });
  }
  return pool;
}

/** A fresh copy of the 33-card Ninja deck. */
export function createNinjaDeck(): CardDef[] {
  return NINJA_CARDS.map((c) => ({ ...c }));
}

/**
 * Secretly deal one House card per seat.
 * @returns map of seat index -> HouseDef id
 */
export function dealHouses(
  pool: readonly HouseDef[],
  seats: readonly number[],
  rng: () => number,
): Record<number, string> {
  const shuffled = shuffle(pool, rng);
  const result: Record<number, string> = {};
  seats.forEach((seat, i) => {
    result[seat] = shuffled[i % shuffled.length].id;
  });
  return result;
}

/**
 * Deal the initial draft hands (3 cards each) from the Ninja deck.
 * @returns map of seat index -> card ids
 */
export function dealDraftHands(
  seats: readonly number[],
  rng: () => number,
): Record<number, string[]> {
  const deck = shuffle(createNinjaDeck(), rng).map((c) => c.id);
  const hands: Record<number, string[]> = {};
  let cursor = 0;
  for (const seat of seats) {
    hands[seat] = deck.slice(cursor, cursor + RULES.DRAFT_HAND_SIZE);
    cursor += RULES.DRAFT_HAND_SIZE;
  }
  return hands;
}

// ─────────────────────────────────────────────────────────────────────────────
// The Night — resolution order
// ─────────────────────────────────────────────────────────────────────────────

/** The Night phase a card belongs to; special cards have no phase. */
export function phaseOf(card: CardDef): NightPhase | null {
  return card.category === "SPECIAL" ? null : card.category;
}

/**
 * Order the cards played in a phase by rank (ascending), then by seat for
 * stable tie-breaking. Only cards whose category matches the phase resolve.
 */
export function resolvePhaseOrder(
  phase: NightPhase,
  plays: readonly { seat: number; card: CardDef }[],
): { seat: number; card: CardDef }[] {
  return plays
    .filter((p) => phaseOf(p.card) === phase)
    .slice()
    .sort((a, b) => a.card.rank - b.card.rank || a.seat - b.seat);
}

// ─────────────────────────────────────────────────────────────────────────────
// Scoring
// ─────────────────────────────────────────────────────────────────────────────

export interface AlivePlayer {
  seat: number;
  house: House;
  /** House card rank (1..5). Ronin uses 0. */
  rank: number;
}

export interface RoundResult {
  /** The House whose members each gain an Honor token, or null if none qualify. */
  winningHouse: House | null;
  /** Whether the lone Ronin survived and therefore gains a token. */
  roninSurvives: boolean;
  /**
   * True when both Houses are still represented and match on every surviving
   * member's rank. Per the rulebook, no House then wins the round: each
   * surviving player instead draws one Honor token.
   */
  tie: boolean;
}

/**
 * Determine the winning House at the House Reveal.
 *
 * Rule: compare the surviving members of each House by their best rank; lower
 * (= more senior) wins. Ties are broken by the next-best survivor, continuing
 * down the sorted lists. If the lists match at every position, the round is a
 * draw and no House wins. A surviving Ronin always earns Honor regardless.
 */
export function scoreRound(alive: readonly AlivePlayer[]): RoundResult {
  const roninSurvives = alive.some((a) => a.house === "RONIN");

  const crane: number[] = [];
  const lotus: number[] = [];
  for (const p of alive) {
    if (p.house === "CRANE") crane.push(p.rank);
    else if (p.house === "LOTUS") lotus.push(p.rank);
  }
  crane.sort((a, b) => a - b);
  lotus.sort((a, b) => a - b);

  let winningHouse: House | null = null;
  let tie = false;
  if (crane.length === 0 && lotus.length === 0) {
    winningHouse = null;
  } else if (crane.length === 0) {
    winningHouse = "LOTUS";
  } else if (lotus.length === 0) {
    winningHouse = "CRANE";
  } else {
    const depth = Math.max(crane.length, lotus.length);
    for (let i = 0; i < depth; i++) {
      const c = crane[i] ?? Infinity;
      const l = lotus[i] ?? Infinity;
      if (c < l) {
        winningHouse = "CRANE";
        break;
      }
      if (l < c) {
        winningHouse = "LOTUS";
        break;
      }
    }
    // Matched at every position: neither House wins this round.
    if (winningHouse === null) tie = true;
  }

  return { winningHouse, roninSurvives, tie };
}

// ─────────────────────────────────────────────────────────────────────────────
// Honor tokens
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Build the shuffled Honor token bag (35 tokens worth 2, 3, or 4 points).
 * VERIFY: the exact value distribution is not published; adjust here if needed.
 */
export function buildHonorBag(rng: () => number): number[] {
  const bag: number[] = [];
  for (let i = 0; i < 15; i++) bag.push(2);
  for (let i = 0; i < 12; i++) bag.push(3);
  for (let i = 0; i < 8; i++) bag.push(4);
  return shuffle(bag, rng);
}

// ─────────────────────────────────────────────────────────────────────────────
// Win condition
// ─────────────────────────────────────────────────────────────────────────────

/** Highest honor total wins; ties are shared. Returns the winning seat(s). */
export function determineWinner(totals: Record<number, number>): number[] {
  const entries = Object.entries(totals).map(([seat, pts]) => ({
    seat: Number(seat),
    pts,
  }));
  const qualifying = entries.filter((e) => e.pts >= RULES.HONOR_TO_WIN);
  if (qualifying.length === 0) return [];
  const best = Math.max(...qualifying.map((e) => e.pts));
  return qualifying.filter((e) => e.pts === best).map((e) => e.seat);
}
