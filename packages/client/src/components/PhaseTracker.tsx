import { NIGHT_PHASES, ROUND_STEPS, type NightPhase, type Phase } from "@notn/shared";
import { PHASE_META, STEP_LABEL } from "@/lib/theme";
import { cx } from "@/lib/cx";

/** Renders a phase as an explainer sentence for the table. */
function phaseHint(phase: Phase, nightPhase: NightPhase | null): string {
  if (phase === "DRAFT") return "Pick 1 of your 3 cards to keep, then pass the rest left.";
  if (phase === "NIGHT") {
    return nightPhase
      ? `${PHASE_META[nightPhase].label} cards resolve by rank — ${PHASE_META[nightPhase].blurb}.`
      : "Cards resolve in rank order.";
  }
  if (phase === "REVEAL") return "Highest-ranked surviving member wins it for their House.";
  if (phase === "END") return "Winning House members draw Honor. First to 10+ wins.";
  return "";
}

/** Top-of-table progress: round steps + the five Night phases. */
export function PhaseTracker({
  phase,
  nightPhase,
  nightPhaseIndex,
  draftStep,
}: {
  phase: Phase;
  nightPhase: NightPhase | null;
  nightPhaseIndex: number;
  draftStep: number;
}) {
  const currentStepIndex = ROUND_STEPS.indexOf(phase as (typeof ROUND_STEPS)[number]);

  return (
    <div className="flex flex-col gap-3">
      {/* Round steps */}
      <ol className="flex flex-wrap items-center gap-1.5 text-[11px]">
        {ROUND_STEPS.map((step, i) => {
          const done = currentStepIndex > i;
          const active = currentStepIndex === i || (phase === "GAME_OVER" && i === ROUND_STEPS.length - 1);
          return (
            <li key={step} className="flex items-center gap-1.5">
              <span
                className={cx(
                  "rounded-full px-2.5 py-1 font-semibold uppercase tracking-wider transition",
                  active
                    ? "bg-ronin-500/20 text-ronin-400 ring-1 ring-ronin-500/40"
                    : done
                      ? "text-ink-dim"
                      : "text-ink-dim/40",
                )}
              >
                {STEP_LABEL[step]}
              </span>
              {i < ROUND_STEPS.length - 1 ? (
                <span className="text-ink-dim/30">›</span>
              ) : null}
            </li>
          );
        })}
      </ol>

      {/* Night phases */}
      {phase === "NIGHT" ? (
        <ol className="flex flex-wrap gap-1.5">
          {NIGHT_PHASES.map((np, i) => {
            const meta = PHASE_META[np];
            const Icon = meta.icon;
            const active = i === nightPhaseIndex;
            const done = i < nightPhaseIndex;
            return (
              <li
                key={np}
                className={cx(
                  "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs transition",
                  active
                    ? "bg-white/10 ring-1 ring-white/20"
                    : done
                      ? "opacity-40"
                      : "opacity-60",
                )}
              >
                <Icon
                  size={14}
                  className={cx(active ? meta.text : "text-ink-dim")}
                  strokeWidth={active ? 2.2 : 1.6}
                />
                <span className={cx("font-medium", active ? "text-ink" : "text-ink-dim")}>
                  {meta.label}
                </span>
                <span className="text-[10px] text-ink-dim/60">{i + 1}</span>
              </li>
            );
          })}
        </ol>
      ) : null}

      <p className="text-xs text-ink-dim">
        {phase === "DRAFT" && draftStep === 1
          ? "Second pick — keep 1 of the 2 passed to you; the other is discarded."
          : phaseHint(phase, nightPhase)}
      </p>
    </div>
  );
}
