import type { CSSProperties } from "react";
import type { PlayedCard } from "@notn/shared";
import { getCard } from "@notn/shared";
import { cx } from "@/lib/cx";
import { NinjaCard } from "./NinjaCard";
import { CardBack } from "./CardBack";

/**
 * The middle of the table. Each card played this round flies in from its
 * owner's seat and turns face-up, settling into a growing, overlapping pile.
 * Click any card to see it large again.
 */
export function CenterTable({
  played,
  nameOf,
  onShowCard,
  seatDir,
  mode = "overlay",
}: {
  played: PlayedCard[];
  nameOf: (seat: number) => string;
  onShowCard: (card: PlayedCard) => void;
  /** Unit direction from the table centre toward a seat (for the fly-in). */
  seatDir: (seat: number) => { x: number; y: number };
  /** `overlay` fills its (rounded felt) parent; `flow` sits in normal layout. */
  mode?: "overlay" | "flow";
}) {
  const frame = cx(
    "pointer-events-none flex items-center justify-center",
    // In the oval layout the pile rides a little above centre, leaving the near
    // rim free for the player's own hand.
    mode === "overlay" && "absolute inset-0 pb-[22%]",
  );

  if (played.length === 0) {
    return (
      <div className={cx(frame, "px-6 text-center")}>
        <span className="rounded-full bg-black/30 px-4 py-2 font-display text-xs text-ink-dim/70 ring-1 ring-white/10">
          The table is clear — cards land here.
        </span>
      </div>
    );
  }

  const last = played.length - 1;

  return (
    <div className={frame}>
      <div
        className="relative"
        style={{ width: "clamp(76px, 10.5vw, 116px)", aspectRatio: "5 / 7" }}
      >
        {played.map((p, i) => {
          const card = getCard(p.cardId);
          const d = seatDir(p.seat);
          const targets = [p.targetSeat, p.targetSeat2].filter(
            (s): s is number => s !== null && s !== undefined,
          );
          const label = `${nameOf(p.seat)} plays ${card.name}${
            targets.length ? ` → ${targets.map(nameOf).join(" & ")}` : ""
          }`;
          const isLast = i === last;
          // Cards land squarely on top of one another: the newest sits on top
          // and hides the rest, each older card peeking out a hair behind it.
          const depth = Math.min(i, 6);
          const style = {
            zIndex: i + 1,
            transform: `translate(${depth * 2}px, ${-depth * 2}px)`,
            "--fly-x": `${Math.round(d.x * 210)}px`,
            "--fly-y": `${Math.round(d.y * 190)}px`,
            "--fly-r": `${Math.round(d.x * 18)}deg`,
            "--tilt": "0deg",
          } as CSSProperties;

          return (
            <div
              key={`${p.seat}-${p.cardId}-${i}`}
              style={style}
              title={label}
              className={cx(
                "pointer-events-auto absolute inset-0",
                isLast && "animate-card-fly",
              )}
            >
              <div className={cx("relative", isLast && "animate-card-turn")}>
                <div
                  className={cx("rounded-[9%]", isLast && "ring-2 ring-ronin-400/80")}
                  style={{ backfaceVisibility: "hidden" }}
                >
                  <NinjaCard cardId={p.cardId} onClick={() => onShowCard(p)} />
                </div>
                {/* The face-down side, shown for the first beat of the turn. */}
                <div
                  aria-hidden
                  className="absolute inset-0 rounded-[9%]"
                  style={{ transform: "rotateY(180deg)", backfaceVisibility: "hidden" }}
                >
                  <CardBack />
                </div>
              </div>
              <span className="sr-only">{label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
