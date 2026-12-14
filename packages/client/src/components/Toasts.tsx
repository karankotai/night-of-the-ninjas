import { CheckCircle2, Info, XCircle } from "lucide-react";
import type { Toast } from "@/net/useGame";
import { cx } from "@/lib/cx";

const ICONS = { info: Info, error: XCircle, success: CheckCircle2 } as const;
const TONES = {
  info: "bg-night-800 ring-white/10 text-ink",
  error: "bg-crane-600/95 ring-crane-400/40 text-white",
  success: "bg-lotus-600/95 ring-lotus-400/40 text-white",
} as const;

export function Toasts({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex flex-col items-center gap-2 px-4">
      {toasts.map((t) => {
        const Icon = ICONS[t.kind];
        return (
          <div
            key={t.id}
            className={cx(
              "animate-rise flex max-w-md items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium shadow-xl ring-1",
              TONES[t.kind],
            )}
          >
            <Icon size={16} className="shrink-0" />
            <span>{t.text}</span>
          </div>
        );
      })}
    </div>
  );
}
