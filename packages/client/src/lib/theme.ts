import {
  Bird,
  Eye,
  Flower2,
  Skull,
  Sparkles,
  Swords,
  Wand2,
  type LucideIcon,
} from "lucide-react";
import type { CardCategory, House, NightPhase, Phase } from "@notn/shared";

/** Visual metadata for each Night phase. */
export const PHASE_META: Record<
  NightPhase,
  { label: string; blurb: string; icon: LucideIcon; text: string }
> = {
  SPY: { label: "Spy", blurb: "Gather information", icon: Eye, text: "text-sky-300" },
  MYSTIC: { label: "Mystic", blurb: "Deeper insight", icon: Sparkles, text: "text-violet-300" },
  TRICKSTER: { label: "Trickster", blurb: "Sow confusion", icon: Wand2, text: "text-fuchsia-300" },
  BLIND_ASSASSIN: {
    label: "Blind Assassin",
    blurb: "Strike unseen",
    icon: Skull,
    text: "text-rose-300",
  },
  SHINOBI: { label: "Shinobi", blurb: "Reveal, then strike", icon: Swords, text: "text-amber-300" },
};

/** Visual metadata for each House side. */
export const HOUSE_META: Record<
  House,
  { label: string; short: string; icon: LucideIcon; text: string; chip: string; ring: string }
> = {
  CRANE: {
    label: "House Crane",
    short: "Crane",
    icon: Bird,
    text: "text-crane-400",
    chip: "bg-crane-500/15",
    ring: "ring-crane-500/40",
  },
  LOTUS: {
    label: "House Lotus",
    short: "Lotus",
    icon: Flower2,
    text: "text-lotus-400",
    chip: "bg-lotus-500/15",
    ring: "ring-lotus-500/40",
  },
  RONIN: {
    label: "Ronin",
    short: "Ronin",
    icon: Swords,
    text: "text-ronin-400",
    chip: "bg-ronin-500/15",
    ring: "ring-ronin-500/40",
  },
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
 * Build a URL for a generated, original illustration (thematic night art).
 * Used for hero/table/card art so we never ship copyrighted manual imagery.
 */
export function artUrl(prompt: string, size: string): string {
  return `https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=${encodeURIComponent(
    prompt,
  )}&image_size=${size}`;
}

/** Face design metadata for a Ninja card, keyed by category. */
export interface CardFace {
  /** Generated, original silhouette artwork for the category. */
  art: string;
  /** Solid colours for the rank badge that straddles the torn edge. */
  badge: string;
  /** Category label colour printed on the paper. */
  label: string;
}

const SILHOUETTE = "Japanese ukiyo-e style silhouette illustration, ink-black figures, no text, no lettering";

export const CARD_FACE: Record<CardCategory, CardFace> = {
  SPY: {
    art: artUrl(
      `${SILHOUETTE}, a cloaked spy crouched on a blossoming branch overlooking a moonlit temple garden, warm amber and gold sunset sky`,
      "landscape_4_3",
    ),
    badge: "bg-sky-500 text-white",
    label: "text-sky-700",
  },
  MYSTIC: {
    art: artUrl(
      `${SILHOUETTE}, a mystic meditating before a glowing orb beneath a giant full moon, drifting mist, violet and indigo palette`,
      "landscape_4_3",
    ),
    badge: "bg-violet-500 text-white",
    label: "text-violet-700",
  },
  TRICKSTER: {
    art: artUrl(
      `${SILHOUETTE}, a masked trickster perched atop a lantern-lit shrine gate with crows scattering, crimson and magenta sky`,
      "landscape_4_3",
    ),
    badge: "bg-fuchsia-600 text-white",
    label: "text-fuchsia-700",
  },
  BLIND_ASSASSIN: {
    art: artUrl(
      `${SILHOUETTE}, a hooded assassin raising a katana beneath a blood-red moon behind bamboo, deep rose and crimson palette`,
      "landscape_4_3",
    ),
    badge: "bg-rose-600 text-white",
    label: "text-rose-700",
  },
  SHINOBI: {
    art: artUrl(
      `${SILHOUETTE}, a shinobi standing before a great torii gate under a huge moon, deep blue night, pine branches`,
      "landscape_4_3",
    ),
    badge: "bg-amber-500 text-night-950",
    label: "text-amber-700",
  },
  SPECIAL: {
    art: artUrl(
      `${SILHOUETTE}, an enigmatic robed figure holding a paper lantern in the dark, pale gold and slate palette`,
      "landscape_4_3",
    ),
    badge: "bg-slate-600 text-white",
    label: "text-slate-600",
  },
};
