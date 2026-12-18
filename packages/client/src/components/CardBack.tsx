import { cx } from "@/lib/cx";

/**
 * The back of a Ninja card — an indigo panel stamped with a lacquered moon and
 * the game's vermilion seal. Used for face-down hands around the table and for
 * the instant a played card turns face-up. Sized entirely by its container.
 */
export function CardBack({ className }: { className?: string }) {
  return (
    <div
      style={{ containerType: "inline-size" }}
      className={cx(
        "relative aspect-[5/7] w-full select-none overflow-hidden rounded-[9%]",
        "bg-gradient-to-br from-night-700 via-night-800 to-night-900 ring-1 ring-black/60",
        "shadow-[0_14px_34px_-16px_rgba(0,0,0,0.95)]",
        className,
      )}
    >
      {/* Woven indigo border + inner hairline */}
      <span aria-hidden className="absolute inset-[5%] rounded-[6%] ring-1 ring-ronin-400/25" />
      <span aria-hidden className="absolute inset-[9%] rounded-[5%] ring-1 ring-white/10" />

      {/* A small moon low on the panel, with the seal hanging in its light. */}
      <span
        aria-hidden
        className="absolute left-1/2 top-[26%] h-[34cqw] w-[34cqw] -translate-x-1/2 rounded-full bg-moon/12 blur-[0.5px]"
      />
      <span
        aria-hidden
        className="absolute inset-0 flex items-center justify-center font-script font-black text-ronin-300/90"
        style={{ fontSize: "40cqw" }}
      >
        忍
      </span>

      {/* Corner ticks for a printed feel */}
      <span aria-hidden className="absolute inset-x-[18%] bottom-[10%] h-px bg-ronin-400/20" />
    </div>
  );
}
