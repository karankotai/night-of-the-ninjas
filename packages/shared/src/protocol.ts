import type { House, NightPhase, RoundStep } from "./types";

/**
 * Wire protocol shared by the authoritative server and the React client.
 *
 * The server never syncs internal state directly. Instead it sends each client:
 *  - a `PublicState` (same for everyone: seats, phases, face-up plays, log), and
 *  - a `PrivateState` (only that player's secret: house card, hand, tokens, info).
 * This keeps all hidden information server-side.
 */

export type Phase = "LOBBY" | RoundStep | "GAME_OVER";

export interface PublicPlayer {
  seat: number;
  name: string;
  connected: boolean;
  ready: boolean;
  isHost: boolean;
  /** True for a computer-controlled seat the host filled. */
  isBot: boolean;
  alive: boolean;
  /** The House side, but only once revealed (null while secret). */
  revealedHouse: House | null;
  /** The revealed House card id, once revealed. */
  revealedHouseId: string | null;
  /**
   * Honor total, kept secret during play — `null` until the game is over.
   * (A player always knows their own total via `PrivateState.totalHonor`.)
   */
  honor: number | null;
  /**
   * Whether this player currently holds at least one Honor token. Others only
   * ever learn this boolean — token count and values stay private.
   */
  hasHonor: boolean;
  /** Has this player committed their action for the current step/phase. */
  hasActed: boolean;
}

export interface PlayedCard {
  seat: number;
  cardId: string;
  cardName: string;
  /** Chosen target seat, if any. */
  targetSeat: number | null;
  /** Second target seat (Shapeshifter), if any. */
  targetSeat2?: number | null;
}

/** How a round ended, published at the House Reveal so the table can celebrate. */
export interface RoundOutcome {
  /** The House that took the round, or null if none did. */
  winningHouse: House | null;
  /** True when the Houses deadlocked and every survivor drew a token. */
  tie: boolean;
  /** True when a lone Ronin survived the round. */
  roninSurvives: boolean;
  /** Seats that earned an Honor token this round. */
  honoredSeats: number[];
}

export interface PublicState {
  roomCode: string;
  phase: Phase;
  round: number;
  hostSeat: number | null;
  players: PublicPlayer[];
  minPlayers: number;
  maxPlayers: number;
  /** Current Night sub-phase, if `phase === "NIGHT"`. */
  nightPhase: NightPhase | null;
  nightPhaseIndex: number;
  nightPhaseCount: number;
  /** True while the big "{Phase} Phase" intro card is showing, before any call. */
  nightIntro: boolean;
  /**
   * The rank (1..6) currently being called in this Night phase, or null during
   * the phase intro. Only the card at this rank may be played right now.
   */
  calledRank: number | null;
  /**
   * True once a call's window has elapsed with nobody playing its card: the
   * countdown sits at zero until the host sends `nightContinue`.
   */
  nightAwaitingContinue: boolean;
  /** Draft sub-step: 0 = pick from 3, 1 = pick from 2. */
  draftStep: number;
  /** Cards played face-up this round, in play order. */
  played: PlayedCard[];
  /** Human-readable event feed for the table. */
  log: string[];
  /** Epoch ms when the current timed step ends (Night intro or a rank call), or null. */
  deadline: number | null;
  /** Seats that reached 10+ Honor at the end of a round. */
  winnerSeats: number[];
  /** How the round just ended, or null while a round is still in progress. */
  roundResult: RoundOutcome | null;
}

/** Information a player learned privately (from a Spy/Mystic, etc.). */
export interface PeekRecord {
  round: number;
  source: string;
  targetSeat: number;
  house: House | null;
  /** Rank printed on the target's House card (1..5; 0 for the Ronin). */
  houseRank: number | null;
  cardName?: string;
  /** Value of an Honor token the peek looked at (Spirit Merchant), if any. */
  tokenValue?: number | null;
}

/** One button on a pending decision the server is waiting on. */
export interface PromptOption {
  value: string;
  label: string;
  /** A Ninja card to preview as part of the decision (Grave Digger), if any. */
  cardId?: string;
}

/**
 * A decision the server is blocked on (a "you may…" clause). Resolution stays
 * paused until the owning player answers with a `promptAnswer` message.
 */
export interface PendingPrompt {
  id: string;
  title: string;
  detail?: string;
  options: PromptOption[];
}

export interface PrivateState {
  seat: number;
  /** The player's secret House card id and side. */
  houseId: string | null;
  house: House | null;
  /** Rank printed on the player's own House card (1..5; 0 for the Ronin). */
  houseRank: number | null;
  /** Card ids in hand (drafted, not yet played). */
  hand: string[];
  /**
   * During the Draft, the cards still on offer this step (the ones this player
   * may still choose). Empty outside the Draft. Already-kept cards live in
   * `hand`, so the client can show a picked card landing in the hand.
   */
  draftHand: string[];
  /**
   * During the Draft, the card this player has locked in for the current draft
   * step (null before they pick).
   */
  draftPick: string | null;
  /** Cards this player has already committed to the current phase. */
  committedCard: string | null;
  /** Honor token values collected across all rounds. */
  tokens: number[];
  totalHonor: number;
  /** Private knowledge gathered this game. */
  peeks: PeekRecord[];
  /** Cards the player is allowed to play right now (card ids). */
  legalCards: string[];
  /** Whether the current step needs a target selection. */
  needsTarget: boolean;
  /** Whether this player still has to act this step. */
  mustAct: boolean;
  /** A decision the server is waiting on from this player, if any. */
  pending: PendingPrompt | null;
}

export type ClientMessage =
  | { type: "setName"; name: string }
  | { type: "ready"; ready: boolean }
  | { type: "start" }
  | { type: "draftPick"; cardId: string }
  | { type: "nightPlay"; cardId: string; targetSeat?: number; targetSeat2?: number }
  | { type: "nightContinue" }
  | { type: "promptAnswer"; value: string }
  | { type: "nextRound" }
  | { type: "restart" }
  | { type: "addBot" }
  | { type: "removeBot"; seat: number };

export interface ServerMessages {
  public: PublicState;
  private: PrivateState;
  toast: { kind: "info" | "error" | "success"; text: string };
}
