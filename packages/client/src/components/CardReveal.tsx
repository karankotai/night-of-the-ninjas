import { useEffect, useState } from "react";
import type { PlayedCard } from "@notn/shared";
import { NinjaCard } from "./NinjaCard";

/**
 * A full-card "pack reveal" shown to everyone the moment a card is played.
 * Fades a backdrop in, pops the card open with a foil shine, then dismisses
 * itself (or on click).
 */
export function CardReveal({
  card,
  seq,
  nameOf,
}: {
  card: PlayedCard | null;
  /** Bumped on every new play so replaying the same card re-triggers the reveal. */
  seq: number;
  nameOf: (seat: number) => string;
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!card) return;
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 2600);
    return () => clearTimeout(t);
  }, [card, seq]);

  if (!card || !visible) return null;

  const targets = [card.targetSeat, card.targetSeat2].filter(
    (s): s is number => s !== null && s !== undefined,
  );

  return (
    <div
      role="presentation"
      onClick={() => setVisible(false)}
      className="animate-reveal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-night-950/75 p-6 backdrop-blur-sm"
    >
      <div className="animate-pack-open flex flex-col items-center gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-ink-dim">
          {nameOf(card.seat)} plays
        </p>
        <div className="relative w-56 overflow-hidden rounded-[14px] shadow-[0_30px_60px_-20px_rgba(0,0,0,0.95)] ring-1 ring-white/15">
          <NinjaCard cardId={card.cardId} />
          <span className="animate-pack-shine pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/70 to-transparent" />
        </div>
        {targets.length > 0 ? (
          <p className="text-sm text-ink-dim">→ {targets.map(nameOf).join(" & ")}</p>
        ) : null}
      </div>
    </div>
  );
}
