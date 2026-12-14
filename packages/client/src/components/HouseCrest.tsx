import type { House } from "@notn/shared";
import { HOUSE_META } from "@/lib/theme";
import { cx } from "@/lib/cx";

/** A circular family-crest badge for a House side. */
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
  const Icon = meta.icon;
  return (
    <span
      className={cx(
        "relative inline-flex shrink-0 items-center justify-center rounded-full ring-1",
        meta.chip,
        meta.ring,
        dim && "opacity-40 grayscale",
        className,
      )}
      style={{ width: size, height: size }}
      title={meta.label}
      aria-label={meta.label}
    >
      <Icon className={meta.text} size={size * 0.54} strokeWidth={1.75} />
      {rank ? (
        <span className="absolute -bottom-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-night-950 px-1 text-[10px] font-bold text-ink ring-1 ring-white/15">
          {rank}
        </span>
      ) : null}
    </span>
  );
}
