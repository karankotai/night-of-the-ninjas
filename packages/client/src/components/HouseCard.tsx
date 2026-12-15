import type { House } from "@notn/shared";
import { HOUSE_BAND, HOUSE_CARD, HOUSE_META } from "@/lib/theme";
import { cx } from "@/lib/cx";

/** Height of the illustration area, as a share of the card. */
const ART_HEIGHT = "74%";

/**
 * A House identity card, cut from coloured paper: a layered papercraft pagoda
 * (generated art) over a paper band carrying the script House name. The rank
 * disc straddles the two, mirroring the physical card.
 *
 * Like `NinjaCard`, all inner dimensions use `cqw` so the card scales cleanly
 * at any rendered size.
 */
export function HouseCard({
  house,
  rank,
  className,
}: {
  house: House;
  rank?: number | null;
  className?: string;
}) {
  const meta = HOUSE_META[house];
  return (
    <div
      style={{ containerType: "inline-size" }}
      className={cx(
        "relative flex aspect-[5/7] w-full select-none flex-col overflow-hidden rounded-[8%] bg-paper-100",
        "shadow-[0_18px_40px_-18px_rgba(0,0,0,0.95)] ring-1 ring-black/50",
        className,
      )}
      title={meta.label}
    >
      {/* Illustration */}
      <div className="relative w-full overflow-hidden bg-night-900" style={{ height: ART_HEIGHT }}>
        <img
          src={HOUSE_CARD[house]}
          alt=""
          draggable={false}
          className="h-full w-full object-cover object-top"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/25" />
      </div>

      {/* Paper band with the script House name */}
      <div className="relative flex flex-1 flex-col items-center justify-center px-[8cqw] text-center">
        <p className={cx("font-script text-[17cqw] font-semibold leading-none", HOUSE_BAND[house])}>
          {meta.short}
        </p>
        {house !== "RONIN" ? (
          <p className="mt-[2cqw] text-[5.4cqw] font-bold uppercase tracking-[0.42em] text-[#6b6250]">
            House
          </p>
        ) : null}
      </div>

      {/* Rank disc straddling the band */}
      {rank ? (
        <span
          className={cx(
            "absolute left-1/2 z-30 flex size-[30cqw] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full",
            "bg-night-950/90 font-display text-[15cqw] font-bold shadow-md ring-2",
            meta.ring,
            meta.text,
          )}
          style={{ top: ART_HEIGHT }}
        >
          {rank}
        </span>
      ) : null}
    </div>
  );
}
