import { useEffect, useState } from "react";
import { Check, Copy, HelpCircle, LogOut, Volume2, VolumeX } from "lucide-react";
import type { PublicState } from "@notn/shared";
import { isMuted, onMutedChange, setMuted, sfx } from "@/lib/sound";
import { Button, Pill, Seal } from "./ui";

/** Icon-sized action button used across the top bar. */
const ICON_BUTTON =
  "inline-flex size-8 items-center justify-center rounded-lg bg-white/5 text-ink-dim ring-1 ring-white/10 transition hover:text-ink";

/** Global sound on/off toggle — clicking it also unlocks the AudioContext. */
export function SoundToggle() {
  const [muted, setM] = useState(isMuted());
  useEffect(() => onMutedChange(setM), []);
  return (
    <button
      type="button"
      title={muted ? "Unmute" : "Mute"}
      aria-label={muted ? "Unmute" : "Mute"}
      onClick={() => {
        const next = !muted;
        setMuted(next);
        if (!next) sfx.flip();
      }}
      className={ICON_BUTTON}
    >
      {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
    </button>
  );
}

/** The table's top bar: title, round, room code, card reference, sound and leave. */
export function Hud({
  pub,
  copied,
  onCopy,
  onHelp,
  onLeave,
}: {
  pub: PublicState;
  copied: boolean;
  onCopy: () => void;
  /** Open the reference of every Ninja card in the deck. */
  onHelp: () => void;
  onLeave: () => void;
}) {
  return (
    <header className="flex flex-wrap items-center gap-3">
      <Seal size={30} />
      <span className="font-display text-lg font-black text-ink">Night of the Ninja</span>
      <Pill className="bg-white/10 text-ink-dim">Round {pub.round || "–"}</Pill>
      <div className="ml-auto flex items-center gap-2">
        <button
          type="button"
          onClick={onCopy}
          title="Copy room code"
          className="inline-flex items-center gap-1.5 rounded-lg bg-night-800/80 px-2.5 py-1.5 text-xs font-semibold text-ink-dim ring-1 ring-white/10 transition hover:text-ink"
        >
          {copied ? <Check size={13} className="text-lotus-400" /> : <Copy size={13} />}
          {pub.roomCode}
        </button>
        <button
          type="button"
          onClick={onHelp}
          title="Card reference — every Ninja card"
          aria-label="Card reference"
          className={ICON_BUTTON}
        >
          <HelpCircle size={15} />
        </button>
        <SoundToggle />
        <Button variant="subtle" onClick={onLeave}>
          <LogOut size={15} /> Leave
        </Button>
      </div>
    </header>
  );
}
