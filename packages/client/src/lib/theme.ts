import { Eye, Skull, Sparkles, Swords, Wand2, type LucideIcon } from "lucide-react";
import type { CardCategory, House, NightPhase, Phase } from "@notn/shared";

/** Visual metadata for each Night phase. */
export const PHASE_META: Record<
  NightPhase,
  { label: string; blurb: string; icon: LucideIcon; text: string }
> = {
  SPY: { label: "Spy", blurb: "Gather information", icon: Eye, text: "text-amber-300" },
  MYSTIC: { label: "Mystic", blurb: "Deeper insight", icon: Sparkles, text: "text-violet-300" },
  TRICKSTER: { label: "Trickster", blurb: "Sow confusion", icon: Wand2, text: "text-red-300" },
  BLIND_ASSASSIN: {
    label: "Blind Assassin",
    blurb: "Strike unseen",
    icon: Skull,
    text: "text-slate-300",
  },
  SHINOBI: { label: "Shinobi", blurb: "Reveal, then strike", icon: Swords, text: "text-blue-300" },
};

/** Visual metadata for each House side. The crest itself lives in `HouseCrest`. */
export const HOUSE_META: Record<
  House,
  { label: string; short: string; text: string; ring: string }
> = {
  CRANE: {
    label: "House Crane",
    short: "Crane",
    text: "text-crane-400",
    ring: "ring-crane-500/50",
  },
  LOTUS: {
    label: "House Lotus",
    short: "Lotus",
    text: "text-lotus-400",
    ring: "ring-lotus-500/50",
  },
  RONIN: {
    label: "Ronin",
    short: "Ronin",
    text: "text-ronin-400",
    ring: "ring-ronin-500/50",
  },
};

/** Original generated family-crest ("kamon") emblems, one per House. */
export const HOUSE_LOGO: Record<House, string> = {
  CRANE: "/art/logo-crane.jpg",
  LOTUS: "/art/logo-lotus.jpg",
  RONIN: "/art/logo-ronin.jpg",
};

/** Original generated papercraft House identity cards, one per House side. */
export const HOUSE_CARD: Record<House, string> = {
  CRANE: "/art/house-crane.jpg",
  LOTUS: "/art/house-lotus.jpg",
  RONIN: "/art/house-ronin.jpg",
};

/** Ink colour for a House name printed on the card's paper band. */
export const HOUSE_BAND: Record<House, string> = {
  CRANE: "text-crane-600",
  LOTUS: "text-lotus-600",
  RONIN: "text-ronin-600",
};

/** Ink colour for the value stamped on an Honor token (2/3/4). */
export const TOKEN_INK: Record<number, string> = {
  2: "text-[#2f4fbf]",
  3: "text-[#7b2fbf]",
  4: "text-[#c0202f]",
};

export const STEP_LABEL: Record<Phase, string> = {
  LOBBY: "Lobby",
  START: "The Start",
  DRAFT: "Ninja Draft",
  NIGHT: "The Night",
  REVEAL: "House Reveal",
  END: "The End",
  GAME_OVER: "Game Over",
};

/**
 * Original artwork shipped with the client (generated, no copyrighted imagery).
 * Vite copies `public/` verbatim, and the server serves it from the same origin,
 * so plain root-relative paths work in dev and in a single-service deploy.
 */
export const HERO_ART = "/art/hero.jpg";

/** Portrait for a seat — stable across reconnects and rounds. */
const AVATAR_COUNT = 11;
export function avatarUrl(seat: number): string {
  const i = ((seat % AVATAR_COUNT) + AVATAR_COUNT) % AVATAR_COUNT;
  return `/art/avatar-${i}.jpg`;
}

/** Face design metadata for a Ninja card, keyed by category. */
export interface CardFace {
  /** Original generated artwork for the category. */
  art: string;
  /** Solid colours for the rank badge that straddles the torn edge. */
  badge: string;
  /** Category label colour printed on the paper. */
  label: string;
}

/** Category -> asset slug for the generated card art. */
const CARD_ART_SLUG: Record<CardCategory, string> = {
  SPY: "spy",
  MYSTIC: "mystic",
  TRICKSTER: "trickster",
  BLIND_ASSASSIN: "blind-assassin",
  SHINOBI: "shinobi",
  SPECIAL: "special",
};

export const CARD_FACE: Record<CardCategory, CardFace> = {
  SPY: {
    art: `/art/card-${CARD_ART_SLUG.SPY}.jpg`,
    badge: "bg-amber-400 text-night-950",
    label: "text-amber-700",
  },
  MYSTIC: {
    art: `/art/card-${CARD_ART_SLUG.MYSTIC}.jpg`,
    badge: "bg-violet-500 text-white",
    label: "text-violet-700",
  },
  TRICKSTER: {
    art: `/art/card-${CARD_ART_SLUG.TRICKSTER}.jpg`,
    badge: "bg-red-600 text-white",
    label: "text-red-700",
  },
  BLIND_ASSASSIN: {
    art: `/art/card-${CARD_ART_SLUG.BLIND_ASSASSIN}.jpg`,
    badge: "bg-slate-800 text-white",
    label: "text-slate-700",
  },
  SHINOBI: {
    art: `/art/card-${CARD_ART_SLUG.SHINOBI}.jpg`,
    badge: "bg-blue-600 text-white",
    label: "text-blue-700",
  },
  SPECIAL: {
    art: `/art/card-${CARD_ART_SLUG.SPECIAL}.jpg`,
    badge: "bg-stone-600 text-white",
    label: "text-stone-600",
  },
};
