import { useEffect, useRef, useState } from "react";
import { Eye, ScrollText, UserRound } from "lucide-react";
import { getCard, planForCard } from "@notn/shared";
import type { PeekRecord, PlayedCard } from "@notn/shared";
import type { GameApi } from "@/net/useGame";
import { HOUSE_META } from "@/lib/theme";
import { cx } from "@/lib/cx";
import { sfx } from "@/lib/sound";
import { Button, Panel, Pill } from "./ui";
import { Hud } from "./Hud";
import { Hand } from "./Hand";
import { CenterTable } from "./CenterTable";
import { ActionPrompt, type TargetState } from "./ActionPrompt";
import { CardReveal } from "./CardReveal";
import { RoundResultOverlay } from "./RoundResultOverlay";
import { HouseCard } from "./HouseCard";
import { HonorToken } from "./HonorToken";
import { PlayerSeat } from "./PlayerSeat";
import { PhaseTracker } from "./PhaseTracker";
import { EventLog } from "./EventLog";

/** Lay a seat out on the upper arc of the round table (percentages of the box). */
function arcPos(i: number, n: number) {
  const t = (i + 1) / (n + 1);
  const deg = 180 * (1 - t);
  const rad = (deg * Math.PI) / 180;
  return {
    x: 50 + 40 * Math.cos(rad),
    y: 8 + 30 * (1 - Math.sin(rad)),
    rot: (90 - deg) * 0.06,
  };
}

export function GameTable({ game }: { game: GameApi }) {
  const { pub, priv } = game;
  const [pendingCardId, setPendingCardId] = useState<string | null>(null);
  const [pickedTargets, setPickedTargets] = useState<number[]>([]);
  const [copied, setCopied] = useState(false);
  const [reveal, setReveal] = useState<{ card: PlayedCard; seq: number } | null>(null);
  /** Round whose end-of-round result screen the player has dismissed. */
  const [resultDismissed, setResultDismissed] = useState<number | null>(null);
  const seen = useRef({ round: 0, len: 0, dead: "", phase: "" });
  /** Private info discovered this game, surfaced to the player as it arrives. */
  const [peekQueue, setPeekQueue] = useState<PeekRecord[]>([]);
  const peekSeen = useRef<number | null>(null);

  // Clear any pending target selection whenever the step advances.
  const stepKey = pub ? `${pub.phase}:${pub.draftStep}:${pub.nightPhaseIndex}:${pub.round}` : "";
  useEffect(() => {
    setPendingCardId(null);
    setPickedTargets([]);
  }, [stepKey]);

  // Reveal newly played cards and fire the matching sound cues.
  useEffect(() => {
    if (!pub) return;
    const p = seen.current;
    const len = pub.played.length;
    const sameRound = pub.round === p.round;

    if (!sameRound) sfx.gong();

    if (sameRound && len > p.len) {
      const card = pub.played[len - 1];
      if (card) setReveal((r) => ({ card, seq: (r?.seq ?? 0) + 1 }));
      sfx.play();
    }

    const dead = pub.players
      .filter((pl) => !pl.alive)
      .map((pl) => pl.seat)
      .sort()
      .join(",");
    if (sameRound && dead.length > p.dead.length) sfx.slash();

    if (sameRound && pub.phase !== p.phase) {
      if (pub.phase === "END") sfx.honor();
      if (pub.phase === "GAME_OVER") sfx.victory();
    }

    seen.current = { round: pub.round, len, dead, phase: pub.phase };
  }, [pub]);

  // Surface private reveals (Spy, Mystic, Spirit Merchant, …) to the player the
  // moment they arrive — not just quietly in the Intel panel.
  useEffect(() => {
    if (!priv) return;
    const total = priv.peeks.length;
    if (peekSeen.current === null) {
      // First view (fresh mount / reconnect): don't replay anything already known.
      peekSeen.current = total;
      return;
    }
    if (total > peekSeen.current) {
      const fresh = priv.peeks.slice(peekSeen.current);
      setPeekQueue((q) => [...q, ...fresh]);
    } else if (total < peekSeen.current) {
      // Peeks reset at the start of each round.
      setPeekQueue([]);
    }
    peekSeen.current = total;
  }, [priv]);

  if (!pub || !priv) return null;

  const self = pub.players.find((p) => p.seat === priv.seat);
  const isHost = Boolean(self?.isHost);
  const phase = pub.phase;
  const plan = pendingCardId ? planForCard(pendingCardId) : null;
  const targeting = pendingCardId !== null;
  const allTargetsPicked = plan ? pickedTargets.length >= plan.targets : false;

  const nameOf = (seat: number) =>
    pub.players.find((p) => p.seat === seat)?.name ?? `Seat ${seat + 1}`;

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(pub.roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  };

  const clearPending = () => {
    setPendingCardId(null);
    setPickedTargets([]);
  };

  const sendPlay = (cardId: string, targets: number[]) => {
    game.send({
      type: "nightPlay",
      cardId,
      targetSeat: targets[0],
      targetSeat2: targets[1],
    });
    clearPending();
  };

  const onPlayCard = (cardId: string) => {
    const cardPlan = planForCard(cardId);
    if (cardPlan.targets === 0) {
      game.send({ type: "nightPlay", cardId });
      return;
    }
    if (pendingCardId === cardId) {
      clearPending();
      return;
    }
    setPendingCardId(cardId);
    setPickedTargets([]);
  };

  const chooseTarget = (seat: number) => {
    if (!pendingCardId || !plan) return;
    if (pickedTargets.includes(seat)) return;
    const next = [...pickedTargets, seat];
    if (next.length < plan.targets) {
      setPickedTargets(next);
      return;
    }
    // Enough targets chosen — the play goes out (decisions happen server-side).
    sendPlay(pendingCardId, next);
  };

  // ── Hand wiring ────────────────────────────────────────────────────────
  const draftLocked = priv.draftPick !== null;
  const handCards = priv.hand;
  const handPlayable =
    phase === "DRAFT"
      ? new Set(draftLocked ? [priv.draftPick as string] : priv.hand)
      : priv.mustAct
        ? new Set(priv.legalCards)
        : new Set<string>();
  const handSelected = phase === "DRAFT" ? priv.draftPick : pendingCardId;
  const onHandCard = (id: string) => {
    if (phase === "DRAFT") {
      if (!draftLocked) {
        sfx.flip();
        game.send({ type: "draftPick", cardId: id });
      }
      return;
    }
    onPlayCard(id);
  };

  const targetState: TargetState | null =
    pendingCardId && plan
      ? {
          cardName: getCard(pendingCardId).name,
          needed: plan.targets,
          picked: pickedTargets,
        }
      : null;

  const opponents = pub.players
    .filter((p) => p.seat !== priv.seat)
    .sort((a, b) => a.seat - b.seat);
  const nOpp = opponents.length;
  const selfIsTurn = phase === "NIGHT" && priv.mustAct;

  const seatProps = (p: (typeof pub.players)[number], size: "md" | "sm") => ({
    player: p,
    isSelf: false,
    isTurn: false,
    size,
    targeting:
      targeting && !allTargetsPicked && p.alive && !pickedTargets.includes(p.seat),
    onTarget: () => chooseTarget(p.seat),
  });

  return (
    <div className="bg-scene min-h-screen text-ink">
      <div aria-hidden className="grain" />
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-3 p-3 lg:p-5">
        <Hud pub={pub} copied={copied} onCopy={copyCode} onLeave={game.leave} />

        <Panel>
          <PhaseTracker
            phase={phase}
            nightPhase={pub.nightPhase}
            nightPhaseIndex={pub.nightPhaseIndex}
            draftStep={pub.draftStep}
          />
        </Panel>

        <div className="grid gap-3 lg:grid-cols-[1fr_19rem]">
          {/* ── The table ──────────────────────────────────────────── */}
          <main className="flex flex-col gap-3">
            {/* Opponents on the upper arc (desktop) */}
            <div className="relative mx-auto hidden h-[280px] w-full lg:block">
              {opponents.map((p, i) => {
                const { x, y, rot } = arcPos(i, nOpp);
                return (
                  <div
                    key={p.seat}
                    className="animate-deal absolute"
                    style={{
                      left: `${x}%`,
                      top: `${y}%`,
                      width: "clamp(134px, 13vw, 172px)",
                      transform: `translate(-50%, -50%) rotate(${rot}deg)`,
                      animationDelay: `${i * 45}ms`,
                    }}
                  >
                    <PlayerSeat {...seatProps(p, "md")} />
                  </div>
                );
              })}
            </div>

            {/* Opponents, compact (mobile / tablet) */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:hidden">
              {opponents.map((p, i) => (
                <div key={p.seat} className="animate-deal" style={{ animationDelay: `${i * 35}ms` }}>
                  <PlayerSeat {...seatProps(p, "sm")} />
                </div>
              ))}
            </div>

            {/* The center of the table */}
            <CenterTable
              played={pub.played}
              nameOf={nameOf}
              onShowCard={(c) => setReveal((r) => ({ card: c, seq: (r?.seq ?? 0) + 1 }))}
            />

            {/* You, seated at the bottom */}
            {self ? (
              <div className="flex justify-center pt-1">
                <div className="w-full max-w-xs">
                  <PlayerSeat
                    player={self}
                    isSelf
                    honorCount={priv.tokens.length}
                    isTurn={selfIsTurn}
                  />
                </div>
              </div>
            ) : null}

            {/* What to do right now */}
            <Panel>
              <ActionPrompt
                pub={pub}
                priv={priv}
                isHost={isHost}
                nameOf={nameOf}
                target={targetState}
                onCancelTargeting={clearPending}
                send={game.send}
              />
            </Panel>

            {/* Your hand */}
            {phase === "DRAFT" || phase === "NIGHT" ? (
              <Hand
                cards={handCards}
                playable={handPlayable}
                selectedId={handSelected}
                onCard={onHandCard}
                label={phase === "DRAFT" ? "Draft — keep one" : "Your hand"}
              />
            ) : null}
          </main>

          {/* ── Side column ────────────────────────────────────────── */}
          <aside className="flex flex-col gap-3">
            <Panel title="Your identity" icon={UserRound}>
              <div className="flex items-center gap-4">
                <div className="w-[104px] shrink-0">
                  {priv.house ? (
                    <HouseCard house={priv.house} rank={priv.houseRank} />
                  ) : (
                    <span className="flex aspect-[5/7] w-full items-center justify-center rounded-2xl bg-night-800 text-2xl text-ink-dim ring-1 ring-white/10">
                      ?
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p
                    className={cx(
                      "font-display text-lg font-bold",
                      priv.house ? HOUSE_META[priv.house].text : "text-ink",
                    )}
                  >
                    {priv.house ? HOUSE_META[priv.house].label : "Unknown"}
                    {priv.house && priv.houseRank ? (
                      <span className="text-ink-dim"> #{priv.houseRank}</span>
                    ) : null}
                  </p>
                  <p className="mt-1 text-xs text-ink-dim">
                    {priv.house === "RONIN"
                      ? "Survive alone to earn Honor."
                      : "Win the round with your House to earn Honor."}
                  </p>
                  <div className="mt-3 text-sm">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-ronin-300">
                      <HonorToken size={20} /> {priv.totalHonor} Honor
                    </span>
                  </div>
                </div>
              </div>
              {priv.tokens.length ? (
                <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/5 pt-3">
                  {priv.tokens.map((v, i) => (
                    <HonorToken key={i} value={v} size={26} />
                  ))}
                </div>
              ) : null}
            </Panel>

            <Panel title="Intel" icon={Eye}>
              {priv.peeks.length === 0 ? (
                <p className="text-xs text-ink-dim">Nothing learned yet.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {priv.peeks.map((pk, i) => (
                    <li key={i} className="rounded-lg bg-night-800/60 px-3 py-2 ring-1 ring-white/5">
                      <div className="flex items-center gap-2">
                        <Pill className="bg-white/10 text-ink-dim">{pk.source}</Pill>
                        <span className="text-ink">{nameOf(pk.targetSeat)}</span>
                      </div>
                      <p className="mt-1 text-xs text-ink-dim">{peekDetail(pk)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="Event log" icon={ScrollText}>
              <EventLog log={pub.log} />
            </Panel>
          </aside>
        </div>
      </div>

      <CardReveal card={reveal?.card ?? null} seq={reveal?.seq ?? 0} nameOf={nameOf} />
      <PeekOverlay
        peek={peekQueue[0] ?? null}
        nameOf={nameOf}
        onDismiss={() => setPeekQueue((q) => q.slice(1))}
      />
      {pub.roundResult && (phase === "END" || phase === "GAME_OVER") && resultDismissed !== pub.round ? (
        <RoundResultOverlay
          pub={pub}
          result={pub.roundResult}
          nameOf={nameOf}
          isHost={isHost}
          onClose={() => setResultDismissed(pub.round)}
          onNextRound={() => game.send({ type: "nextRound" })}
          onRestart={() => game.send({ type: "restart" })}
        />
      ) : null}
    </div>
  );
}

/** Human-readable description of what a peek revealed. */
function peekDetail(pk: PeekRecord) {
  if (pk.house) {
    return (
      <>
        is{" "}
        <span className={cx("font-semibold", HOUSE_META[pk.house].text)}>
          {HOUSE_META[pk.house].label}
          {pk.houseRank ? ` #${pk.houseRank}` : ""}
        </span>
        {pk.cardName ? <> and holds <span className="font-semibold text-ink">{pk.cardName}</span></> : null}
      </>
    );
  }
  if (pk.tokenValue != null) {
    return (
      <>
        holds a{" "}
        <span className="inline-flex items-center gap-1 align-middle font-semibold text-ronin-400">
          <HonorToken value={pk.tokenValue} size={16} /> {pk.tokenValue}
        </span>{" "}
        Honor token
      </>
    );
  }
  if (pk.cardName) {
    return <>holds <span className="font-semibold text-ink">{pk.cardName}</span></>;
  }
  return <>—</>;
}

/** A modal that reveals freshly-learned private info (Spy, Mystic, …) right away. */
function PeekOverlay({
  peek,
  nameOf,
  onDismiss,
}: {
  peek: PeekRecord | null;
  nameOf: (seat: number) => string;
  onDismiss: () => void;
}) {
  if (!peek) return null;
  return (
    <div className="animate-reveal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-night-950/75 p-6 backdrop-blur-sm">
      <div className="animate-pack-open w-full max-w-sm rounded-2xl bg-night-800 p-5 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.95)] ring-1 ring-white/15">
        <div className="flex items-center gap-2">
          <Eye size={16} className="text-crane-300" />
          <Pill className="bg-white/10 text-ink-dim">{peek.source}</Pill>
        </div>
        <p className="mt-3 text-sm text-ink-dim">You learned that</p>
        <p className="font-display text-xl font-bold text-ink">{nameOf(peek.targetSeat)}</p>
        <p className="mt-1 text-sm text-ink-dim">{peekDetail(peek)}</p>
        <Button variant="primary" className="mt-4 w-full" onClick={onDismiss}>
          Got it
        </Button>
      </div>
    </div>
  );
}
