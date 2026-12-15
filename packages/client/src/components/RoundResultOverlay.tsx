import { Crown, Play, RotateCcw, ScrollText, Triangle, Trophy } from "lucide-react";
import type { PublicState, RoundOutcome } from "@notn/shared";
import { HOUSE_META } from "@/lib/theme";
import { cx } from "@/lib/cx";
import { Button } from "./ui";
import { HouseCard } from "./HouseCard";

/**
 * The screen shown when a round ends: who took the round, who drew Honor, and
 * how the next round (or the winner of the night) is reached.
 */
export function RoundResultOverlay({
  pub,
  result,
  nameOf,
  isHost,
  onClose,
  onNextRound,
  onRestart,
}: {
  pub: PublicState;
  result: RoundOutcome;
  nameOf: (seat: number) => string;
  isHost: boolean;
  onClose: () => void;
  onNextRound: () => void;
  onRestart: () => void;
}) {
  const gameOver = pub.phase === "GAME_OVER";
  const honored = result.honoredSeats.filter((s) => s !== undefined);

  return (
    <div className="animate-reveal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-night-950/80 p-6 backdrop-blur-sm">
      <div className="animate-pack-open w-full max-w-md overflow-hidden rounded-3xl bg-night-900 ring-1 ring-white/12 shadow-[0_40px_90px_-40px_rgba(0,0,0,0.95)]">
        <div className="relative flex flex-col items-center gap-4 px-6 pt-7 pb-6 text-center">
          {/* Crests */}
          <div className="flex items-end justify-center gap-4">
            {gameOver ? (
              <span className="flex size-24 items-center justify-center rounded-full bg-ronin-500/15 ring-1 ring-ronin-500/40">
                <Trophy size={44} className="text-ronin-400" />
              </span>
            ) : result.winningHouse ? (
              <div className="w-32">
                <HouseCard house={result.winningHouse} />
              </div>
            ) : result.tie ? (
              <>
                <div className="w-24">
                  <HouseCard house="CRANE" />
                </div>
                <div className="w-24">
                  <HouseCard house="LOTUS" />
                </div>
              </>
            ) : (
              <span className="flex size-24 items-center justify-center rounded-full bg-night-800 text-ink-dim ring-1 ring-white/10">
                <Triangle size={40} />
              </span>
            )}
          </div>

          <p className="text-[11px] font-semibold uppercase tracking-[0.32em] text-ink-dim">
            {gameOver ? "The night is decided" : `Round ${pub.round} — House Reveal`}
          </p>

          {/* Headline */}
          {gameOver ? (
            <h2 className="font-display text-2xl font-bold leading-tight text-ink">
              {pub.winnerSeats.map((s) => nameOf(s)).join(" & ")} win the night
            </h2>
          ) : result.winningHouse ? (
            <h2 className={cx("font-display text-2xl font-bold leading-tight", HOUSE_META[result.winningHouse].text)}>
              {HOUSE_META[result.winningHouse].label} takes the round
            </h2>
          ) : result.tie ? (
            <h2 className="font-display text-2xl font-bold leading-tight text-ink">
              The Houses deadlock
            </h2>
          ) : (
            <h2 className="font-display text-2xl font-bold leading-tight text-ink">
              No House claims the round
            </h2>
          )}

          {/* Details */}
          <ul className="w-full space-y-1.5 text-sm text-ink-dim">
            {result.tie ? <li>Both Houses matched rank for rank — every survivor draws an Honor token.</li> : null}
            {result.roninSurvives ? <li>The lone Ronin survived and draws an Honor token.</li> : null}
            {!result.tie && !result.winningHouse && !result.roninSurvives ? (
              <li>No House qualified for Honor this round.</li>
            ) : null}
          </ul>

          {/* Who drew Honor */}
          <div className="w-full rounded-2xl bg-night-800/70 px-4 py-3 ring-1 ring-white/5">
            <p className="mb-2 flex items-center justify-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-dim">
              <ScrollText size={13} /> Honor drawn
            </p>
            {honored.length === 0 ? (
              <p className="text-sm text-ink-dim/70">No Honor tokens this round.</p>
            ) : (
              <ul className="flex flex-wrap justify-center gap-2">
                {honored.map((seat) => (
                  <li
                    key={seat}
                    className="inline-flex items-center gap-1.5 rounded-full bg-ronin-500/12 px-3 py-1 text-sm font-semibold text-ronin-300 ring-1 ring-ronin-500/25"
                  >
                    <Crown size={13} /> {nameOf(seat)}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Actions */}
          <div className="mt-1 flex w-full flex-col gap-2">
            <Button variant="ghost" className="w-full" onClick={onClose}>
              View the table
            </Button>
            {isHost ? (
              gameOver ? (
                <Button variant="primary" className="w-full" onClick={onRestart}>
                  <RotateCcw size={15} /> Play again
                </Button>
              ) : (
                <Button variant="primary" className="w-full" onClick={onNextRound}>
                  <Play size={15} /> Deal the next round
                </Button>
              )
            ) : (
              <p className="py-1.5 text-sm text-ink-dim">
                {gameOver ? "Waiting for the host to restart…" : "Waiting for the host to deal the next round…"}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
