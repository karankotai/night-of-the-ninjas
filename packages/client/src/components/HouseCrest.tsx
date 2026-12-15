import type { House } from "@notn/shared";
import { HOUSE_LOGO, HOUSE_META } from "@/lib/theme";
import { cx } from "@/lib/cx";

/** A circular family-crest ("mon") badge for a House side. */
export function HouseCrest({
  house,
  rank,
  size = 44,
  dim = false,
  className,
}: {
  house: House;
  rank?: number | null;
  size?: number;
  dim?: boolean;
  className?: string;
}) {
  const meta = HOUSE_META[house];
  return (
    <span
      className={cx(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ring-1",
        "bg-night-950 shadow-[0_2px_10px_-2px_rgba(0,0,0,0.8)]",
        meta.ring,
        dim && "opacity-40 grayscale",
        className,
      )}
      style={{ width: size, height: size }}
      title={meta.label}
      aria-label={meta.label}
    >
      <img
        src={HOUSE_LOGO[house]}
        alt=""
        draggable={false}
        className="h-full w-full scale-[1.16] rounded-full object-cover"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-white/15"
      />
      {rank ? (
        <span className="absolute -bottom-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-night-950 px-1 text-[10px] font-bold text-ink ring-1 ring-white/20">
          {rank}
        </span>
      ) : null}
    </span>
  );
}
