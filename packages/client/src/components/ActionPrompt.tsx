import { Crosshair, Hourglass, Play, RotateCcw, Sparkles, Trophy, X } from "lucide-react";
import {
  getCard,
  type ClientMessage,
  type PrivateState,
  type PublicPlayer,
  type PublicState,
} from "@notn/shared";
import { cx } from "@/lib/cx";
import { PHASE_META } from "@/lib/theme";
import { Button, Pill } from "./ui";
import { HouseCrest } from "./HouseCrest";

function rankFromHouseId(id: string | null): number | null {
  if (!id) return null;
  const m = /-(\d+)$/.exec(id);
  return m ? Number(m[1]) : null;
}

export interface TargetState {
  cardName: string;
  needed: number;
  picked: number[];
}

/**
 * The instruction bar under the hand: tells you exactly what to do right now,
 * hosts any decision the server is waiting on, shows the target picker while
 * aiming, and presents the round/game results.
 */
export function ActionPrompt({
  pub,
  priv,
  isHost,
  nameOf,
  target,
  onCancelTargeting,
  send,
}: {
  pub: PublicState;
  priv: PrivateState;
  isHost: boolean;
  nameOf: (seat: number) => string;
  target: TargetState | null;
  onCancelTargeting: () => void;
  send: (msg: ClientMessage) => void;
}) {
  const phase = pub.phase;

  // A decision the server is blocked on always takes priority.
  if (priv.pending) {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-ronin-300">
          <Sparkles size={15} className="text-ronin-400" />
          {priv.pending.title}
        </div>
        {priv.pending.detail ? (
          <p className="text-sm text-crane-100/90">{priv.pending.detail}</p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          {priv.pending.options.map((o) => (
            <Button
              key={o.value}
              variant="primary"
              onClick={() => send({ type: "promptAnswer", value: o.value })}
            >
              {o.cardId ? getCard(o.cardId).name : o.label}
            </Button>
          ))}
        </div>
      </div>
    );
  }

  if (target) {
    const complete = target.picked.length >= target.needed;
    return (
      <div className="rounded-xl bg-crane-500/10 px-3 py-2.5 text-sm text-crane-100 ring-1 ring-crane-500/30">
        <div className="flex flex-wrap items-center gap-2">
          <Crosshair size={15} className="text-crane-300" />
          {complete ? (
            <span>
              Chosen for <span className="font-semibold">{target.cardName}</span>:{" "}
              <span className="font-semibold">{target.picked.map(nameOf).join(" & ")}</span>
            </span>
          ) : (
            <span>
              Choose target {target.picked.length + 1} of {target.needed} for{" "}
              <span className="font-semibold">{target.cardName}</span>
              {target.picked.length > 0 ? (
                <span className="text-crane-200/70"> (so far: {target.picked.map(nameOf).join(", ")})</span>
              ) : null}
            </span>
          )}
          <button
            type="button"
            className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-ink-dim hover:text-ink"
            onClick={onCancelTargeting}
          >
            <X size={13} /> Cancel
          </button>
        </div>
      </div>
    );
  }

  if (phase === "DRAFT") {
    return (
      <p className="text-sm text-ink-dim">
        {priv.draftPick
          ? `You kept ${getCard(priv.draftPick).name} — waiting for the table…`
          : pub.draftStep === 0
            ? "Keep 1 card. The remaining 2 pass to the player on your left."
            : "Keep 1 card. The other is discarded."}
      </p>
    );
  }

  if (phase === "NIGHT") {
    const meta = pub.nightPhase ? PHASE_META[pub.nightPhase] : null;
    if (pub.nightIntro) {
      return (
        <span className="inline-flex items-center gap-2 text-sm text-ink-dim">
          <Hourglass size={15} /> {meta?.label} Phase begins…
        </span>
      );
    }
    if (priv.mustAct) {
      return (
        <span className="text-sm font-semibold text-ronin-300">
          {meta?.label} {pub.calledRank} is called — play it now
          {pub.nightAwaitingContinue ? ", or the host will move on." : ", or let it pass."}
        </span>
      );
    }
    if (pub.nightAwaitingContinue) {
      return (
        <span className="inline-flex items-center gap-2 text-sm text-ink-dim">
          <Hourglass size={15} />
          {isHost
            ? `Time's up on ${meta?.label} ${pub.calledRank} — press Continue to move on.`
            : `Time's up on ${meta?.label} ${pub.calledRank} — anyone holding it can still play.`}
        </span>
      );
    }
    const holdsPhase = pub.nightPhase
      ? priv.hand.some((c) => getCard(c).category === pub.nightPhase)
      : false;
    return (
      <span className="inline-flex items-center gap-2 text-sm text-ink-dim">
        <Hourglass size={15} />
        {holdsPhase
          ? `Hold tight — your ${meta?.label} card hasn't been called yet.`
          : `Watching the ${meta?.label} call-out…`}
      </span>
    );
  }

  if (phase === "REVEAL") {
    return (
      <div className="flex items-center gap-2 text-sm text-ink-dim">
        <Hourglass size={15} /> Revealing the Houses…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Standings players={pub.players} winnerSeats={pub.winnerSeats} selfSeat={priv.seat} />
      {phase === "GAME_OVER" ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-ronin-500/10 px-4 py-3 ring-1 ring-ronin-500/30">
          <Trophy size={18} className="text-ronin-400" />
          <span className="font-display font-bold text-ink">
            {pub.winnerSeats.map((s) => nameOf(s)).join(" & ")} win the night!
          </span>
          {isHost ? (
            <Button variant="primary" className="ml-auto" onClick={() => send({ type: "restart" })}>
              <RotateCcw size={15} /> Play again
            </Button>
          ) : null}
        </div>
      ) : isHost ? (
        <div>
          <Button variant="primary" onClick={() => send({ type: "nextRound" })}>
            <Play size={15} /> Next round
          </Button>
        </div>
      ) : (
        <p className="text-sm text-ink-dim">Waiting for the host to deal the next round…</p>
      )}
    </div>
  );
}

/** End-of-round / final standings, sorted by Honor. */
function Standings({
  players,
  winnerSeats,
  selfSeat,
}: {
  players: PublicPlayer[];
  winnerSeats: number[];
  selfSeat: number;
}) {
  const sorted = [...players].sort(
    (a, b) => (b.honor ?? -1) - (a.honor ?? -1) || a.seat - b.seat,
  );
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {sorted.map((p) => {
        const isWinner = winnerSeats.includes(p.seat);
        return (
          <li
            key={p.seat}
            className={cx(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 ring-1",
              isWinner ? "bg-ronin-500/10 ring-ronin-500/30" : "bg-night-800/60 ring-white/5",
              !p.alive && "opacity-60",
            )}
          >
            {p.revealedHouse ? (
              <HouseCrest house={p.revealedHouse} rank={rankFromHouseId(p.revealedHouseId)} size={36} />
            ) : (
              <span className="size-[36px] rounded-full bg-night-800 ring-1 ring-white/10" />
            )}
            <span className="flex-1 truncate font-medium text-ink">
              {p.name}
              {p.seat === selfSeat ? (
                <span className="ml-2 rounded bg-white/10 px-1.5 text-[10px] font-semibold uppercase tracking-wide text-ink-dim">
                  you
                </span>
              ) : null}
            </span>
            {!p.alive ? <Pill className="bg-crane-500/20 text-crane-400">fallen</Pill> : null}
            {isWinner ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-ronin-400">
                <Trophy size={13} /> winner
              </span>
            ) : null}
            <span className="font-display font-bold text-ronin-400">
              ◆ {p.honor === null ? "?" : p.honor}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
