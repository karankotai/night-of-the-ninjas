import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cx } from "@/lib/cx";

type Variant = "primary" | "ghost" | "danger" | "subtle";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-gradient-to-b from-ronin-400 to-ronin-500 text-night-950 shadow-lg shadow-ronin-500/25 hover:brightness-110",
  ghost: "bg-white/5 text-ink ring-1 ring-white/10 hover:bg-white/10",
  danger: "bg-crane-500 text-white shadow-lg shadow-crane-500/25 hover:bg-crane-400",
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
        "rounded-2xl bg-night-900/70 ring-1 ring-white/10 backdrop-blur",
        className,
      )}
    >
      {title ? (
        <header className="flex items-center gap-2 border-b border-white/5 px-4 py-3">
          {Icon ? <Icon size={16} className="text-ink-dim" /> : null}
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
