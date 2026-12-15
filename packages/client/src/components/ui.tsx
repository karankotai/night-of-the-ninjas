import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cx } from "@/lib/cx";

type Variant = "primary" | "ghost" | "danger" | "subtle";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-gradient-to-b from-ronin-400 to-ronin-600 text-night-950 shadow-lg shadow-ronin-600/30 hover:brightness-110",
  ghost: "bg-white/5 text-ink ring-1 ring-white/15 hover:bg-white/10",
  danger: "bg-crane-500 text-white shadow-lg shadow-crane-600/30 hover:bg-crane-400",
  subtle: "text-ink-dim hover:text-ink",
};

export function Button({
  variant = "ghost",
  className,
  children,
  ...rest
}: { variant?: Variant } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ronin-400/70",
        "disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:brightness-100",
        VARIANTS[variant],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

/**
 * A recessed panel — dark lacquered wood with a warm inner light and a thin
 * gold hairline, so information sits *in* the table rather than floating above.
 */
export function Panel({
  title,
  icon: Icon,
  action,
  children,
  className,
}: {
  title?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cx(
        "relative overflow-hidden rounded-2xl bg-night-900/75 ring-1 ring-white/10 backdrop-blur",
        "shadow-[0_24px_60px_-36px_rgba(0,0,0,0.95)]",
        className,
      )}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-ronin-400/40 to-transparent"
      />
      {title ? (
        <header className="flex items-center gap-2 border-b border-white/5 px-4 py-3">
          {Icon ? <Icon size={16} className="text-ronin-400/80" /> : null}
          <h2 className="font-display text-sm font-semibold tracking-wide text-ink">{title}</h2>
          {action ? <div className="ml-auto">{action}</div> : null}
        </header>
      ) : null}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Pill({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** A red ink seal — the game's signature stamp (忍, "shinobi"). */
export function Seal({ size = 34, className }: { size?: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cx(
        "inline-flex items-center justify-center rounded-[6px] bg-seal/90 font-script leading-none text-paper-50 shadow-inner ring-1 ring-black/20",
        className,
      )}
      style={{ width: size, height: size, fontSize: size * 0.6 }}
    >
      忍
    </span>
  );
}
