/**
 * Core domain types for Night of the Ninja.
 *
 * These types are shared by the rules engine, the authoritative server, and
 * the client. All game-rule behaviour lives in `engine.ts` so it can be unit
 * tested independently of networking and UI.
 */

/** The three "sides" a player can belong to in a round. Ronin is a lone wolf. */
export type House = "CRANE" | "LOTUS" | "RONIN";

/** The five Ninja card categories. Each maps to one phase of the Night. */
export type NightPhase =
  | "SPY"
  | "MYSTIC"
  | "TRICKSTER"
  | "BLIND_ASSASSIN"
  | "SHINOBI";

/** Special / reaction cards that do not belong to a Night phase. */
export type SpecialCategory = "SPECIAL";

export type CardCategory = NightPhase | SpecialCategory;

/** Canonical resolution order of the Night's phases. */
export const NIGHT_PHASES: readonly NightPhase[] = [
  "SPY",
  "MYSTIC",
  "TRICKSTER",
  "BLIND_ASSASSIN",
  "SHINOBI",
] as const;

/** High-level parts of a single round, in order. */
export type RoundStep =
  | "START"
  | "DRAFT"
  | "NIGHT"
  | "REVEAL"
  | "END";

export const ROUND_STEPS: readonly RoundStep[] = [
  "START",
  "DRAFT",
  "NIGHT",
  "REVEAL",
  "END",
] as const;

/** A single Ninja card definition (the immutable "card catalogue"). */
export interface CardDef {
  /** Stable unique id, e.g. `spy-1`. */
  id: string;
  /** Display name, e.g. "Shinobi". */
  name: string;
  category: CardCategory;
  /**
   * Resolution rank within the card's phase (1 resolves before 2).
   * `0` means the card has no ranked phase (special / reaction cards).
   */
  rank: number;
  /** Rules text shown on the card. */
  text: string;
  /** True if this card can eliminate a player. */
  kills?: boolean;
  /** True if this is a reaction card playable outside the normal phase order. */
  reaction?: boolean;
  /** Optional asset path for the card's art. */
  art?: string;
}

/** A single House card in play (secret identity for the round). */
export interface HouseDef {
  id: string;
  house: House;
  /** 1..5 for Crane/Lotus; 0 for the Ronin. Lower rank = "leader". */
  rank: number;
}

/** Configuration knobs for a game, kept in one place. */
export const RULES = {
  MIN_PLAYERS: 4,
  MAX_PLAYERS: 11,
  CARDS_PER_PLAYER: 2,
  DRAFT_HAND_SIZE: 3,
  HONOR_TO_WIN: 10,
  MIN_RANK: 1,
  MAX_HOUSE_RANK: 5,
  /** Ninja cards are numbered 1..6 within each phase; ranks are called in order. */
  NIGHT_MAX_RANK: 6,
  /** How long the big "X Phase" intro card is shown before ranks start being called. */
  NIGHT_PHASE_INTRO_MS: 2000,
  /** How long each called rank waits for its card to be played before moving on. */
  NIGHT_RANK_WINDOW_MS: 10000,
} as const;
