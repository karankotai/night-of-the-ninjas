import type { PlayedCard } from "@notn/shared";
import { getCard } from "@notn/shared";
import { NinjaCard } from "./NinjaCard";

/**
 * The center of the table: a felt surface where every card played this round
 * lands, fanned face-up. Click a card to see it large again.
 */
export function CenterTable({
  played,
  nameOf,
  onShowCard,
}: {
  played: PlayedCard[];
  nameOf: (seat: number) => string;
  onShowCard: (card: PlayedCard) => void;
}) {
  return (
    <div className="table-felt relative overflow-hidden rounded-[26px] p-4 ring-1 ring-white/10">
      {/* Distant moon + ridge line */}
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-70">
        <div className="absolute left-1/2 top-4 h-24 w-24 -translate-x-1/2 rounded-full bg-moon/10 blur-[2px]" />
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/50 to-transparent" />
      </div>

      <div className="relative flex min-h-[11rem] flex-col items-center justify-center gap-3">
        {played.length === 0 ? (
          <p className="font-display text-sm text-ink-dim/70">The table is clear — cards land here.</p>
        ) : (
          <ul className="flex flex-wrap items-end justify-center gap-3">
            {played.map((p, i) => {
              const card = getCard(p.cardId);
              return (
                <li key={`${p.seat}-${p.cardId}-${i}`} className="flex flex-col items-center gap-1.5">
                  <div className="animate-slam w-[clamp(84px,11vw,118px)]">
                    <NinjaCard cardId={p.cardId} onClick={() => onShowCard(p)} />
                  </div>
                  <span className="max-w-[9rem] truncate text-center text-[11px] text-ink-dim">
                    <span className="text-ink">{nameOf(p.seat)}</span>
                    {p.targetSeat !== null && p.targetSeat !== undefined ? (
                      <span> → {nameOf(p.targetSeat)}</span>
                    ) : null}
                    {p.targetSeat2 !== null && p.targetSeat2 !== undefined ? (
                      <span> & {nameOf(p.targetSeat2)}</span>
                    ) : null}
                    <span className="sr-only">{card.name}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
