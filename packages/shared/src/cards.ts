import type { CardDef } from "./types";

/**
 * The Ninja deck (33 cards in the retail game).
 *
 * DATA PROVENANCE
 * Card names and rules text transcribed from the official
 * "Night of the Ninja — Core Rulebook" (Brotherwise Games, 1st Printing 2020),
 * supplied by the player. Deck composition (33 cards): Spy / Mystic /
 * Trickster / Blind Assassin / Shinobi at ranks 1-6, plus 3 special cards
 * (Mirror Monk, Martyr, Mastermind).
 */

function ranked(
  category: CardDef["category"],
  name: string,
  text: string,
  opts: Partial<Pick<CardDef, "kills" | "reaction">> = {},
): CardDef[] {
  return Array.from({ length: 6 }, (_, i) => {
    const rank = i + 1;
    return {
      id: `${category.toLowerCase()}-${rank}`,
      name,
      category,
      rank,
      text,
      ...opts,
    } satisfies CardDef;
  });
}

export const NINJA_CARDS: CardDef[] = [
  // ── Spy (ranks 1-6) — gather information ──────────────────────────────
  ...ranked("SPY", "Spy", "Look at another player's HOUSE card."),

  // ── Mystic (ranks 1-6) — deeper information ───────────────────────────
  ...ranked(
    "MYSTIC",
    "Mystic",
    "Look at another player's HOUSE card and one of their NINJA cards.",
  ),

  // ── Trickster (6 unique, ranks 1-6) — disruption ──────────────────────
  {
    id: "trickster-1",
    name: "Shapeshifter",
    category: "TRICKSTER",
    rank: 1,
    text: "Look at the HOUSE cards of two players. You may secretly swap them. They may not look at their new HOUSES.",
  },
  {
    id: "trickster-2",
    name: "Grave Digger",
    category: "TRICKSTER",
    rank: 2,
    text: "Look at two discarded cards and pick one. You may use it immediately or keep it for use later.",
  },
  {
    id: "trickster-3",
    name: "Troublemaker",
    category: "TRICKSTER",
    rank: 3,
    text: "Look at another player's HOUSE card. You may reveal it.",
  },
  {
    id: "trickster-4",
    name: "Spirit Merchant",
    category: "TRICKSTER",
    rank: 4,
    text: "Look at another player's HOUSE card or one of their HONOR tokens. You may take one HONOR token from a player who has more than you.",
  },
  {
    id: "trickster-5",
    name: "Thief",
    category: "TRICKSTER",
    rank: 5,
    text: "Reveal your HOUSE card. You may take one HONOR token from a player who has more than you.",
  },
  {
    id: "trickster-6",
    name: "Judge",
    category: "TRICKSTER",
    rank: 6,
    text: "Reveal your HOUSE card. Choose a player and KILL them. Mirror Monks and Martyrs do not work on the Judge.",
    kills: true,
  },

  // ── Blind Assassin (ranks 1-6) — kill without seeing the target ───────
  ...ranked(
    "BLIND_ASSASSIN",
    "Blind Assassin",
    "Choose a player and KILL them.",
    { kills: true },
  ),

  // ── Shinobi (ranks 1-6) — kill, but learn the target first ────────────
  ...ranked(
    "SHINOBI",
    "Shinobi",
    "Choose a player. Look at their HOUSE card. You may choose to KILL them.",
    { kills: true },
  ),

  // ── Special cards (3) ─────────────────────────────────────────────────
  // Mirror Monk and Martyr are reactions that answer an attempt on your
  // life; Mastermind is revealed automatically at the House Reveal.
  {
    id: "special-mirror-monk",
    name: "Mirror Monk",
    category: "SPECIAL",
    rank: 0,
    reaction: true,
    text: "Reveal this if a Shinobi or Blind Assassin chooses to KILL you. KILL them instead.",
  },
  {
    id: "special-martyr",
    name: "Martyr",
    category: "SPECIAL",
    rank: 0,
    reaction: true,
    text: "Reveal this if a Shinobi or Blind Assassin chooses to KILL you. Gain an HONOR token.",
  },
  {
    id: "special-mastermind",
    name: "Mastermind",
    category: "SPECIAL",
    rank: 0,
    text: "If you are still alive during the Reveal Phase, your HOUSE wins the round. (If you are the Ronin, no HOUSES win this round.)",
  },
];

/** Map card id -> definition for O(1) lookups. */
export const CARD_BY_ID: ReadonlyMap<string, CardDef> = new Map(
  NINJA_CARDS.map((c) => [c.id, c]),
);

export function getCard(id: string): CardDef {
  const card = CARD_BY_ID.get(id);
  if (!card) throw new Error(`Unknown card id: ${id}`);
  return card;
}

/** How a card must be played: how many targets, and any optional follow-up. */
export interface PlayPlan {
  /** Number of other players that must be selected as targets. */
  targets: 0 | 1 | 2;
  /** Label of the optional ("you may…") part of the effect, if any. */
  optional?: string;
}

/** The play requirements for a card id, used by both server validation and UI. */
export function planForCard(cardId: string): PlayPlan {
  switch (cardId) {
    case "trickster-1":
      return { targets: 2, optional: "Swap their Houses" };
    case "trickster-2":
      return { targets: 0 };
    case "trickster-3":
      return { targets: 1, optional: "Reveal their House" };
    case "trickster-4":
      return { targets: 1, optional: "Take 1 Honor" };
    case "trickster-5":
      return { targets: 1 };
    case "trickster-6":
      return { targets: 1 };
    case "special-mirror-monk":
    case "special-martyr":
    case "special-mastermind":
      return { targets: 0 };
    default:
      // Spy / Mystic / Blind Assassin / Shinobi.
      return { targets: 1 };
  }
}
