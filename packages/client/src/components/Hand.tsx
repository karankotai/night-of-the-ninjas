import { cx } from "@/lib/cx";
import { NinjaCard } from "./NinjaCard";

/**
 * The player's hand, fanned at the bottom of the table. Each card is angled and
 * dropped slightly toward the edges so it reads as a physical fan; playable
 * cards lift on hover. Scrolls horizontally on narrow screens.
 */
export function Hand({
  cards,
  playable,
  selectedId,
  onCard,
  label,
}: {
  cards: string[];
  playable: Set<string>;
  selectedId: string | null;
  onCard: (id: string) => void;
  label?: string;
}) {
  const n = cards.length;

  if (n === 0) {
    return <p className="py-6 text-center text-sm text-ink-dim">Your hand is empty.</p>;
  }

  return (
    <div className="flex flex-col items-center gap-2">
      {label ? (
        <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-ink-dim">{label}</p>
      ) : null}
      <div className="flex w-full justify-center overflow-x-auto px-6 py-6 pb-2">
        <div className="flex items-end" style={{ marginLeft: n > 1 ? 26 : 0, marginRight: n > 1 ? 26 : 0 }}>
          {cards.map((id, i) => {
            const mid = (n - 1) / 2;
            const offset = i - mid;
            const angle = n > 1 ? offset * 5 : 0;
            const drop = n > 1 ? Math.abs(offset) * 8 : 0;
            const isPlayable = playable.has(id);
            const isSelected = selectedId === id;
            return (
              <div
                key={id}
                className={cx("relative shrink-0 transition-transform duration-200", "z-0 hover:z-20")}
                style={{
                  width: n > 4 ? "clamp(88px, 13vw, 132px)" : "clamp(104px, 16vw, 148px)",
                  marginLeft: i === 0 ? 0 : "-12%",
                  transform: `translateY(${drop}px) rotate(${angle}deg)`,
                }}
              >
                <NinjaCard
                  cardId={id}
                  selected={isSelected}
                  disabled={!isPlayable}
                  onClick={() => onCard(id)}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
