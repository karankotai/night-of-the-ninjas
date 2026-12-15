import { useId } from "react";
import { TOKEN_INK } from "@/lib/theme";
import { cx } from "@/lib/cx";

/** A four-point throwing star, drawn as a blade-edged kamon. */
const STAR = "M50 3 Q57.5 42.5 97 50 Q57.5 57.5 50 97 Q42.5 57.5 3 50 Q42.5 42.5 50 3 Z";

/**
 * An Honor token — a brushed-steel four-point throwing star with its value
 * (2, 3 or 4) stamped in the middle. Drawn as vector art so it stays crisp at
 * any size and sits on any background.
 */
export function HonorToken({
  value,
  size = 22,
  dim = false,
  className,
}: {
  value?: number | null;
  size?: number;
  dim?: boolean;
  className?: string;
}) {
  const uid = useId();
  const face = `honor-face-${uid}`;

  return (
    <span
      className={cx("relative inline-flex shrink-0 items-center justify-center align-middle", className)}
      style={{ width: size, height: size }}
      title={value ? `Honor token (${value})` : "Honor token"}
    >
      <svg
        viewBox="0 0 100 100"
        aria-hidden
        className={cx("h-full w-full drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]", dim && "opacity-40 grayscale")}
      >
        <defs>
          <linearGradient id={face} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f7f8fa" />
            <stop offset="42%" stopColor="#c4c9d2" />
            <stop offset="58%" stopColor="#e8ebf0" />
            <stop offset="100%" stopColor="#959ba7" />
          </linearGradient>
        </defs>
        <path d={STAR} fill={`url(#${face})`} stroke="#5c616b" strokeWidth="2.5" strokeLinejoin="round" />
        <path
          d={STAR}
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.5"
          strokeWidth="1.1"
          transform="translate(50 50) scale(0.7) translate(-50 -50)"
        />
      </svg>
      {value ? (
        <span
          className={cx(
            "absolute inset-0 z-10 flex items-center justify-center font-display font-bold",
            TOKEN_INK[value] ?? "text-night-800",
          )}
          style={{ fontSize: Math.round(size * 0.42) }}
        >
          {value}
        </span>
      ) : null}
    </span>
  );
}
