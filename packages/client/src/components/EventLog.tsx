import { useEffect, useRef } from "react";

/** Scrolling feed of table events (newest at the bottom). */
export function EventLog({ log }: { log: string[] }) {
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [log.length]);

  return (
    <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1 text-sm">
      {log.length === 0 ? (
        <p className="text-xs text-ink-dim">The night is quiet…</p>
      ) : (
        log.map((line, i) => (
          <p
            key={i}
            className={
              line.startsWith("—") || line.startsWith("🏆")
                ? "font-display text-xs font-semibold uppercase tracking-wide text-ronin-400"
                : "text-ink-dim"
            }
          >
            {line}
          </p>
        ))
      )}
      <div ref={endRef} />
    </div>
  );
}
