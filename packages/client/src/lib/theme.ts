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

/**
 * Generated ninja-portrait avatars — one archetype per seat, so a seat always
 * keeps the same face. Ukiyo-e ink silhouettes to match the card art.
 */
const AVATAR_PROMPTS: string[] = [
  "ukiyo-e woodblock portrait of a hooded ninja, ink-black silhouette, vermilion accent, plain paper background, no text",
  "ukiyo-e woodblock portrait of a masked shinobi with a katana over the shoulder, indigo ink, waxing moon behind, no text",
  "ukiyo-e woodblock portrait of a female kunoichi with a hairpin dagger, ink wash, pale gold background, no text",
  "ukiyo-e woodblock portrait of a crouching ninja reading a scroll, charcoal ink, falling blossom, no text",
  "ukiyo-e woodblock portrait of a stern samurai mask, deep indigo, crimson sun disc, no text",
  "ukiyo-e woodblock portrait of a ninja with a straw hat and lantern, sepia ink, mist, no text",
  "ukiyo-e woodblock portrait of a ninja mid-leap with twin blades, ink silhouette, moonlit blue, no text",
  "ukiyo-e woodblock portrait of a hooded spy peering over a fan, ink lines, lotus pink accent, no text",
  "ukiyo-e woodblock portrait of an old master ninja with a staff, ink wash, minimal, no text",
  "ukiyo-e woodblock portrait of a masked ninja among reeds, ink silhouette, dusk orange, no text",
  "ukiyo-e woodblock portrait of a ninja holding a smoking incense pot, ink, violet haze, no text",
];

/** Portrait for a seat — stable across reconnects and rounds. */
export function avatarUrl(seat: number): string {
  const i = ((seat % AVATAR_PROMPTS.length) + AVATAR_PROMPTS.length) % AVATAR_PROMPTS.length;
  return artUrl(AVATAR_PROMPTS[i], "square");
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
    badge: "bg-amber-400 text-night-950",
    label: "text-amber-700",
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
    badge: "bg-red-600 text-white",
    label: "text-red-700",
  },
  BLIND_ASSASSIN: {
    art: artUrl(
      `${SILHOUETTE}, a hooded assassin raising a katana under a dark eclipse, deep charcoal and ash-grey palette`,
      "landscape_4_3",
    ),
    badge: "bg-slate-800 text-white",
    label: "text-slate-700",
  },
  SHINOBI: {
    art: artUrl(
      `${SILHOUETTE}, a shinobi standing before a great torii gate under a huge moon, deep blue night, pine branches`,
      "landscape_4_3",
    ),
    badge: "bg-blue-600 text-white",
    label: "text-blue-700",
  },
  SPECIAL: {
    art: artUrl(
      `${SILHOUETTE}, an enigmatic robed figure holding a paper lantern in the dark, pale gold and slate palette`,
      "landscape_4_3",
    ),
    badge: "bg-stone-600 text-white",
    label: "text-stone-600",
  },
};
