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
  alive: boolean;
  /** The House side, but only once revealed (null while secret). */
  revealedHouse: House | null;
  /** The revealed House card id, once revealed. */
  revealedHouseId: string | null;
  honor: number;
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
  /** Whether the player accepted an optional ("you may…") part of the effect. */
  choice?: boolean;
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
  /** Draft sub-step: 0 = pick from 3, 1 = pick from 2. */
  draftStep: number;
  /** Cards played face-up this round, in play order. */
  played: PlayedCard[];
  /** Human-readable event feed for the table. */
  log: string[];
  /** Epoch ms when the current timed step ends, or null. */
  deadline: number | null;
  /** Seats that reached 10+ Honor at the end of a round. */
  winnerSeats: number[];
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
   * During the Draft, the card this player has locked in for the current draft
   * step (null before they pick). The hand still lists every card so the client
   * can show which one was kept.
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
}

export type ClientMessage =
  | { type: "setName"; name: string }
  | { type: "ready"; ready: boolean }
  | { type: "start" }
  | { type: "draftPick"; cardId: string }
  | { type: "nightPlay"; cardId: string; targetSeat?: number; targetSeat2?: number; choice?: boolean }
  | { type: "nightPass" }
  | { type: "nextRound" }
  | { type: "restart" };

export interface ServerMessages {
  public: PublicState;
  private: PrivateState;
  toast: { kind: "info" | "error" | "success"; text: string };
}
