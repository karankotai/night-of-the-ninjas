import { Hourglass, Play, RotateCcw, Trophy } from "lucide-react";
import {
  getCard,
  type ClientMessage,
  type PrivateState,
  type PublicPlayer,
  type PublicState,
} from "@notn/shared";
import { HOUSE_META } from "@/lib/theme";
import { cx } from "@/lib/cx";
import { Button, Pill } from "./ui";
import { HouseCrest } from "./HouseCrest";
import { NinjaCard } from "./NinjaCard";

function rankFromHouseId(id: string | null): number | null {
  if (!id) return null;
  const m = /-(\d+)$/.exec(id);
  return m ? Number(m[1]) : null;
}

/** The bottom panel: draft picks, Night plays, and round/game results. */
export function ActionArea({
  pub,
  priv,
  isHost,
  nameOf,
  pendingCardId,
  onPlayCard,
  send,
}: {
  pub: PublicState;
  priv: PrivateState;
  isHost: boolean;
  nameOf: (seat: number) => string;
  pendingCardId: string | null;
  onPlayCard: (cardId: string) => void;
  send: (msg: ClientMessage) => void;
}) {
  const phase = pub.phase;

  if (phase === "DRAFT") {
    const picked = priv.draftPick;
    return (
      <>
        <div className="mb-3 flex flex-wrap gap-3">
          {priv.hand.map((id) => (
            <div key={id} className="w-40 sm:w-44">
              <NinjaCard
                cardId={id}
                disabled={picked !== null}
                selected={picked === id}
                onClick={() => send({ type: "draftPick", cardId: id })}
              />
            </div>
          ))}
        </div>
        <p className="text-xs text-ink-dim">
          {picked
            ? `You kept ${getCard(picked).name} — waiting for the table…`
            : pub.draftStep === 0
              ? "Keep 1 card. The remaining 2 pass to the player on your left."
              : "Keep 1 card. The other is discarded."}
        </p>
      </>
    );
  }

  if (phase === "NIGHT") {
    const playable = new Set(priv.legalCards);
    const waiting = !priv.mustAct;

    return (
      <>
        <div className="mb-3 flex flex-wrap gap-3">
          {priv.hand.length === 0 ? (
            <p className="text-sm text-ink-dim">Your hand is empty.</p>
          ) : (
            priv.hand.map((id) => (
              <div key={id} className="w-40 sm:w-44">
                <NinjaCard
                  cardId={id}
                  disabled={!playable.has(id) || waiting}
                  selected={pendingCardId === id}
                  onClick={() => onPlayCard(id)}
                />
              </div>
            ))
          )}
        </div>

        {priv.mustAct ? (
          <Button variant="ghost" onClick={() => send({ type: "nightPass" })}>
            Pass this phase
          </Button>
        ) : (
          <span className="inline-flex items-center gap-2 text-sm text-ink-dim">
            <Hourglass size={15} />
            {priv.committedCard
              ? `You played ${getCard(priv.committedCard).name} — waiting for the table…`
              : "You have no card for this phase — waiting…"}
          </span>
        )}
      </>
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
    <>
      <Standings players={pub.players} winnerSeats={pub.winnerSeats} selfSeat={priv.seat} />
      {phase === "GAME_OVER" ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-ronin-500/10 px-4 py-3 ring-1 ring-ronin-500/30">
          <Trophy size={18} className="text-ronin-400" />
          <span className="font-display font-bold text-ink">
            {pub.winnerSeats.map((s) => nameOf(s)).join(" & ")} win the night!
          </span>
          {isHost ? (
            <Button
              variant="primary"
              className="ml-auto"
              onClick={() => send({ type: "restart" })}
            >
              <RotateCcw size={15} /> Play again
            </Button>
          ) : null}
        </div>
      ) : isHost ? (
        <div className="mt-4">
          <Button variant="primary" onClick={() => send({ type: "nextRound" })}>
            <Play size={15} /> Next round
          </Button>
        </div>
      ) : (
        <p className="mt-4 text-sm text-ink-dim">Waiting for the host to deal the next round…</p>
      )}
    </>
  );
}

/** Final (or end-of-round) standings, sorted by Honor. */
function Standings({
  players,
  winnerSeats,
  selfSeat,
}: {
  players: PublicPlayer[];
  winnerSeats: number[];
  selfSeat: number;
}) {
  const sorted = [...players].sort((a, b) => b.honor - a.honor || a.seat - b.seat);
  return (
    <ul className="space-y-2">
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
              <HouseCrest
                house={p.revealedHouse}
                rank={rankFromHouseId(p.revealedHouseId)}
                size={38}
              />
            ) : (
              <span className="size-[38px] rounded-full bg-night-800 ring-1 ring-white/10" />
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
            <span className="font-display font-bold text-ronin-400">◆ {p.honor}</span>
          </li>
        );
      })}
    </ul>
  );
}
