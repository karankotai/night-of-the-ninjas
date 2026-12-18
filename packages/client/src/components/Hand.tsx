import { cx } from "@/lib/cx";
import { NinjaCard } from "./NinjaCard";

/**
 * The player's hand, fanned like a physical grip of cards. Playable cards lift
 * on hover; cards already kept during the Draft stay pinned with a gold rim so
 * a picked card visibly lands in the hand.
 *
 * `compact` shrinks the fan so it can rest on the table itself, in front of the
 * player's seat; the roomier default is used in the mobile stack.
 */
export function Hand({
  cards,
  playable,
  kept,
  selectedId,
  onCard,
  label,
  compact = false,
}: {
  cards: string[];
  playable: Set<string>;
  /** Card ids already locked in (kept during the Draft) — shown pinned. */
  kept?: Set<string>;
  selectedId: string | null;
  onCard: (id: string) => void;
  label?: string;
  compact?: boolean;
}) {
  const n = cards.length;

  if (n === 0) {
    return (
      <p className={cx("text-center text-sm text-ink-dim", compact ? "py-2" : "py-6")}>
        Your hand is empty.
      </p>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1.5">
      {label ? (
        <p
          className={cx(
            "font-semibold uppercase text-ink-dim",
            compact ? "text-[10px] tracking-[0.24em]" : "text-[11px] tracking-[0.3em]",
          )}
        >
          {label}
        </p>
      ) : null}
      <div
        className={cx(
          "flex w-full justify-center",
          compact ? "px-1" : "overflow-x-auto px-6 py-6 pb-2",
        )}
      >
        <div
          className="flex items-end"
          style={{
            marginLeft: n > 1 ? (compact ? 14 : 26) : 0,
            marginRight: n > 1 ? (compact ? 14 : 26) : 0,
          }}
        >
          {cards.map((id, i) => {
            const mid = (n - 1) / 2;
            const offset = i - mid;
            const angle = n > 1 ? offset * (compact ? 3.5 : 5) : 0;
            const drop = n > 1 ? Math.abs(offset) * (compact ? 5 : 8) : 0;
            const isKept = kept?.has(id) ?? false;
            const isPlayable = playable.has(id);
            const isSelected = selectedId === id;
            const width = compact
              ? n > 4
                ? "clamp(56px, 8vw, 92px)"
                : "clamp(66px, 9.5vw, 106px)"
              : n > 4
                ? "clamp(88px, 13vw, 132px)"
                : "clamp(104px, 16vw, 148px)";
            return (
              <div
                key={`${id}-${i}`}
                className={cx("relative shrink-0 transition-transform duration-200", "z-0 hover:z-20")}
                style={{
                  width,
                  marginLeft: i === 0 ? 0 : "-12%",
                  transform: `translateY(${drop}px) rotate(${angle}deg)`,
                }}
              >
                <NinjaCard
                  cardId={id}
                  selected={isKept || isSelected}
                  disabled={!isKept && !isPlayable}
                  onClick={isPlayable ? () => onCard(id) : undefined}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
