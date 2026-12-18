import { Fragment, useEffect, useRef, useState } from "react";
import { Eye, HelpCircle, ScrollText, UserRound, X } from "lucide-react";
import { getCard, NINJA_CARDS, planForCard, RULES } from "@notn/shared";
import type {
  CardCategory,
  NightPhase,
  PeekRecord,
  PlayedCard,
  PublicState,
} from "@notn/shared";
import type { GameApi } from "@/net/useGame";
import { HOUSE_META, PHASE_META } from "@/lib/theme";
import { cx } from "@/lib/cx";
import { sfx } from "@/lib/sound";
import { Button, Panel, Pill } from "./ui";
import { Hud } from "./Hud";
import { Hand } from "./Hand";
import { CardBack } from "./CardBack";
import { NinjaCard } from "./NinjaCard";
import { CenterTable } from "./CenterTable";
import { ActionPrompt, type TargetState } from "./ActionPrompt";
import { CardReveal } from "./CardReveal";
import { RoundResultOverlay } from "./RoundResultOverlay";
import { HouseCard } from "./HouseCard";
import { HonorToken } from "./HonorToken";
import { PlayerSeat } from "./PlayerSeat";
import { PhaseTracker } from "./PhaseTracker";
import { EventLog } from "./EventLog";

/** Keep a value inside a range. */
function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

/**
 * Where a seat sits around the oval felt, as percentages of the table box.
 * Seats are laid out evenly from `index` 0 (which is always you, at the bottom)
 * clockwise around the ring. The radius and clamps are tuned so a seat chip
 * never runs off the felt or under the side column on the right.
 */
function ringPos(index: number, total: number) {
  const a = ((90 + (360 * index) / total) * Math.PI) / 180;
  return { x: clamp(50 + 40 * Math.cos(a), 16, 84), y: clamp(50 + 40 * Math.sin(a), 12, 90) };
}

/** The face-down hand laid on the felt just inside a seat's rim. */
function handPos(index: number, total: number) {
  const a = ((90 + (360 * index) / total) * Math.PI) / 180;
  return { x: 50 + 26 * Math.cos(a), y: 50 + 24 * Math.sin(a) };
}

export function GameTable({ game }: { game: GameApi }) {
  const { pub, priv } = game;
  const [pendingCardId, setPendingCardId] = useState<string | null>(null);
  const [pickedTargets, setPickedTargets] = useState<number[]>([]);
  const [copied, setCopied] = useState(false);
  const [showCards, setShowCards] = useState(false);
  const [reveal, setReveal] = useState<{ card: PlayedCard; seq: number } | null>(null);
  /** Round whose end-of-round result screen the player has dismissed. */
  const [resultDismissed, setResultDismissed] = useState<number | null>(null);
  const seen = useRef({ round: 0, len: 0, dead: "", phase: "" });
  /** Private info discovered this game, surfaced to the player as it arrives. */
  const [peekQueue, setPeekQueue] = useState<PeekRecord[]>([]);
  const peekSeen = useRef<number | null>(null);

  // Clear any pending target selection whenever the step (or called rank) advances.
  const stepKey = pub
    ? `${pub.phase}:${pub.draftStep}:${pub.nightPhaseIndex}:${pub.calledRank}:${pub.round}`
    : "";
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

  // ── Cards resting on the felt ──────────────────────────────────────────
  const draftLocked = priv.draftPick !== null;
  // The Draft's offers are dealt *below* the table; whatever you keep lands on
  // the felt in front of you. At Night your whole hand rests there.
  const draftChoices = phase === "DRAFT" ? priv.draftHand : [];
  const draftPlayable = new Set(draftLocked ? [] : draftChoices);
  const keepDraftCard = (id: string) => {
    if (draftLocked) return;
    sfx.flip();
    game.send({ type: "draftPick", cardId: id });
  };
  // Your cards on the felt are playable only while your rank is being called.
  const tablePlayable =
    phase === "NIGHT" && priv.mustAct ? new Set(priv.legalCards) : new Set<string>();
  const onTableCard = (id: string) => {
    if (phase === "NIGHT") onPlayCard(id);
  };

  const targetState: TargetState | null =
    pendingCardId && plan
      ? {
          cardName: getCard(pendingCardId).name,
          needed: plan.targets,
          picked: pickedTargets,
        }
      : null;

  // Arrange everyone around the oval: you at the bottom, then the rest of the
  // table clockwise. A seat's index drives both its position and the direction
  // a card flies in from when it is played.
  const bySeat = [...pub.players].sort((a, b) => a.seat - b.seat);
  const selfIdx = bySeat.findIndex((p) => p.seat === priv.seat);
  const ring =
    selfIdx >= 0 ? [...bySeat.slice(selfIdx), ...bySeat.slice(0, selfIdx)] : bySeat;
  const total = ring.length;
  const indexOf = (seat: number) => Math.max(0, ring.findIndex((p) => p.seat === seat));

  const opponents = ring.slice(1);
  const selfIsTurn = phase === "NIGHT" && priv.mustAct;
  /** The felt stays bare during the Draft: cards only rest on it at Night. */
  const onTable = phase !== "DRAFT";

  /** Unit direction from the table centre toward a seat (for the fly-in). */
  const seatDir = (seat: number) => {
    const a = ((90 + (360 * indexOf(seat)) / total) * Math.PI) / 180;
    return { x: Math.cos(a), y: Math.sin(a) };
  };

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
        <Hud
          pub={pub}
          copied={copied}
          onCopy={copyCode}
          onHelp={() => setShowCards(true)}
          onLeave={game.leave}
        />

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
            {phase === "NIGHT" ? (
              <NightCallout
                pub={pub}
                isHost={isHost}
                onContinue={() => game.send({ type: "nightContinue" })}
              />
            ) : null}

            {/* The oval table (desktop) */}
            <div
              className="relative mx-auto hidden w-full max-w-[1120px] lg:block"
              style={{ aspectRatio: "16 / 10" }}
            >
              {/* Felt + lacquered rim */}
              <div
                aria-hidden
                className="table-felt absolute inset-x-[3%] inset-y-[9%] rounded-[50%] ring-1 ring-white/10"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-x-[3%] inset-y-[9%] rounded-[50%] shadow-[inset_0_0_70px_-14px_rgba(0,0,0,0.95)]"
              />

              {/* Opponents around the rim, each with a face-down grip on the felt */}
              {opponents.map((p) => {
                const idx = indexOf(p.seat);
                const pos = ringPos(idx, total);
                const hp = handPos(idx, total);
                return (
                  <Fragment key={p.seat}>
                    <div
                      className="animate-deal absolute"
                      style={{
                        left: `${pos.x}%`,
                        top: `${pos.y}%`,
                        width: "clamp(132px, 13vw, 172px)",
                        transform: "translate(-50%, -50%)",
                      }}
                    >
                      <PlayerSeat {...seatProps(p, "sm")} />
                    </div>
                    {/* Nobody has cards in front of them while the Draft is on. */}
                    {onTable ? (
                      <div
                        aria-hidden
                        className="pointer-events-none absolute"
                        style={{
                          left: `${hp.x}%`,
                          top: `${hp.y}%`,
                          transform: "translate(-50%, -50%)",
                        }}
                      >
                        <FaceDownPair width="clamp(42px, 4.9vw, 62px)" />
                      </div>
                    ) : null}
                  </Fragment>
                );
              })}

              {/* Cards played this round, piled up in the middle */}
              {onTable ? (
                <CenterTable
                  played={pub.played}
                  nameOf={nameOf}
                  seatDir={seatDir}
                  onShowCard={(c) => setReveal((r) => ({ card: c, seq: (r?.seq ?? 0) + 1 }))}
                />
              ) : null}

              {/* You, on the near rim of the table */}
              {self ? (
                <div
                  className="absolute"
                  style={{
                    left: "50%",
                    top: `${ringPos(0, total).y}%`,
                    width: "clamp(168px, 16.5vw, 216px)",
                    transform: "translate(-50%, -50%)",
                  }}
                >
                  <PlayerSeat
                    player={self}
                    isSelf
                    honorCount={priv.tokens.length}
                    isTurn={selfIsTurn}
                  />
                </div>
              ) : null}

              {/* Your cards, resting on the near rim in front of you */}
              {phase === "DRAFT" || phase === "NIGHT" ? (
                <div
                  className="absolute z-30"
                  style={{ left: "50%", bottom: "17%", transform: "translateX(-50%)" }}
                >
                  <SeatCards
                    cards={priv.hand}
                    playable={tablePlayable}
                    selectedId={pendingCardId}
                    onCard={onTableCard}
                    width="clamp(46px, 5.4vw, 66px)"
                  />
                </div>
              ) : null}
            </div>

            {/* Compact stack (mobile / tablet) */}
            <div className="flex flex-col gap-3 lg:hidden">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {opponents.map((p, i) => (
                  <div key={p.seat} className="animate-deal" style={{ animationDelay: `${i * 35}ms` }}>
                    <PlayerSeat {...seatProps(p, "sm")} />
                  </div>
                ))}
              </div>

              {onTable ? (
                <div className="table-felt relative flex min-h-[9rem] items-center justify-center rounded-[26px] p-4 ring-1 ring-white/10">
                  <CenterTable
                    mode="flow"
                    played={pub.played}
                    nameOf={nameOf}
                    seatDir={seatDir}
                    onShowCard={(c) => setReveal((r) => ({ card: c, seq: (r?.seq ?? 0) + 1 }))}
                  />
                </div>
              ) : null}

              {self ? (
                <div className="flex justify-center">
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

              {phase === "DRAFT" || phase === "NIGHT" ? (
                <div className="flex justify-center">
                  <SeatCards
                    cards={priv.hand}
                    playable={tablePlayable}
                    selectedId={pendingCardId}
                    onCard={onTableCard}
                    width="clamp(66px, 17vw, 96px)"
                  />
                </div>
              ) : null}
            </div>

            {/* The Draft's offers are dealt here, below the table — never on it. */}
            {phase === "DRAFT" ? (
              <Panel>
                <Hand
                  cards={draftChoices}
                  playable={draftPlayable}
                  selectedId={null}
                  onCard={keepDraftCard}
                  label="Ninja Draft — keep one"
                />
              </Panel>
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

      {phase === "NIGHT" && pub.nightIntro && pub.nightPhase ? (
        <PhaseIntroOverlay phase={pub.nightPhase} />
      ) : null}
      {showCards ? <CardReferenceOverlay onClose={() => setShowCards(false)} /> : null}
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

/**
 * The Night's call-out: announces the rank currently being called and counts the
 * window down. Only the card at this rank may be played right now. If the window
 * closes with no play, the countdown sits at zero until the host continues.
 */
function NightCallout({
  pub,
  isHost,
  onContinue,
}: {
  pub: PublicState;
  isHost: boolean;
  onContinue: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const active = pub.phase === "NIGHT" && pub.calledRank !== null;
  const expired = pub.nightAwaitingContinue;

  useEffect(() => {
    if (!active || expired) return;
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, [active, expired, pub.calledRank, pub.deadline]);

  if (!active || pub.nightPhase === null || pub.calledRank === null) return null;

  const meta = PHASE_META[pub.nightPhase];
  const Icon = meta.icon;
  const remain = pub.deadline !== null ? Math.max(0, pub.deadline - now) : RULES.NIGHT_RANK_WINDOW_MS;
  const pct = clamp((remain / RULES.NIGHT_RANK_WINDOW_MS) * 100, 0, 100);

  return (
    <div
      className={cx(
        "flex items-center gap-3 rounded-2xl bg-night-800/70 px-4 py-3 ring-1",
        expired ? "ring-ronin-500/40" : "ring-white/10",
      )}
    >
      <Icon size={24} className={meta.text} strokeWidth={2} />
      <div className="min-w-0 flex-1">
        <p className="font-display text-xl font-black leading-tight text-ink">
          {meta.label} <span className={meta.text}>#{pub.calledRank}</span>
        </p>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-ronin-400"
            style={{ width: `${pct}%`, transition: "width 200ms linear" }}
          />
        </div>
        {expired ? (
          <p className="mt-1 text-xs text-ink-dim">
            Time's up — the called card can still be played.{" "}
            {isHost ? "Press Continue to move on." : "Waiting for the host to move on."}
          </p>
        ) : null}
      </div>
      <span className="w-9 shrink-0 text-right font-display text-2xl font-black tabular-nums text-ink-dim">
        {expired ? 0 : Math.ceil(remain / 1000)}
      </span>
      {expired && isHost ? <Button variant="primary" onClick={onContinue}>Continue</Button> : null}
    </div>
  );
}

/** The big "{Phase} Phase" card shown at the start of every Night phase. */
function PhaseIntroOverlay({ phase }: { phase: NightPhase }) {
  const meta = PHASE_META[phase];
  const Icon = meta.icon;
  return (
    <div className="animate-reveal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-night-950/85 p-6 backdrop-blur-sm">
      <div className="animate-pack-open flex flex-col items-center gap-4 text-center">
        <Icon size={72} className={meta.text} strokeWidth={1.5} />
        <p className={cx("font-display text-5xl font-black uppercase tracking-[0.15em]", meta.text)}>
          {meta.label}
        </p>
        <p className="font-display text-lg uppercase tracking-[0.5em] text-ink-dim">Phase</p>
        <p className="max-w-xs text-sm text-ink-dim">{meta.blurb}</p>
      </div>
    </div>
  );
}

/**
 * A player's cards as they rest on the felt: small, straight, side by side —
 * art, name and number only, the way cards sit on a real poker table.
 */
function SeatCards({
  cards,
  playable,
  selectedId,
  onCard,
  width,
}: {
  cards: string[];
  /** Card ids this player may pick up right now; the rest sit dimmed. */
  playable: Set<string>;
  selectedId: string | null;
  onCard: (id: string) => void;
  width: string;
}) {
  return (
    <div className="flex items-end justify-center gap-1">
      {cards.map((id, i) => (
        <div key={`${id}-${i}`} className="shrink-0" style={{ width, zIndex: i }}>
          <NinjaCard
            variant="mini"
            cardId={id}
            selected={selectedId === id}
            disabled={!playable.has(id)}
            onClick={playable.has(id) ? () => onCard(id) : undefined}
          />
        </div>
      ))}
    </div>
  );
}

/** Two small face-down cards in front of a seat — straight, like a poker grip. */
function FaceDownPair({ width }: { width: string }) {
  return (
    <div className="flex items-end justify-center gap-1">
      {[0, 1].map((i) => (
        <div key={i} className="shrink-0 opacity-90" style={{ width }}>
          <CardBack />
        </div>
      ))}
    </div>
  );
}

const CATEGORY_LABEL: Record<CardCategory, string> = {
  SPY: "Spy",
  MYSTIC: "Mystic",
  TRICKSTER: "Trickster",
  BLIND_ASSASSIN: "Blind Assassin",
  SHINOBI: "Shinobi",
  SPECIAL: "Special",
};

const CATEGORY_ORDER: CardCategory[] = [
  "SPY",
  "MYSTIC",
  "TRICKSTER",
  "BLIND_ASSASSIN",
  "SHINOBI",
  "SPECIAL",
];

interface CardRefEntry {
  name: string;
  text: string;
  /** Printed ranks, empty for the specials. */
  ranks: number[];
  kills: boolean;
  reaction: boolean;
  /** A representative card id, for the thumbnail. */
  cardId: string;
}

/**
 * The whole deck, grouped by category. Cards that share a name and rules text
 * (e.g. Spy 1-6) collapse into a single entry listing their ranks.
 */
const CARD_REFERENCE = CATEGORY_ORDER.map((category) => {
  const entries: CardRefEntry[] = [];
  for (const c of NINJA_CARDS.filter((c) => c.category === category)) {
    const seen = entries.find((e) => e.name === c.name && e.text === c.text);
    if (seen) {
      if (c.rank > 0) seen.ranks.push(c.rank);
      continue;
    }
    entries.push({
      name: c.name,
      text: c.text,
      ranks: c.rank > 0 ? [c.rank] : [],
      kills: Boolean(c.kills),
      reaction: Boolean(c.reaction),
      cardId: c.id,
    });
  }
  return { category, label: CATEGORY_LABEL[category], entries };
});

/** "1–6", "3" or nothing, for an entry's printed ranks. */
function rankRange(ranks: number[]): string {
  if (ranks.length === 0) return "";
  if (ranks.length === 1) return `#${ranks[0]}`;
  return `#${ranks[0]}–${ranks[ranks.length - 1]}`;
}

/** The "?" reference: every Ninja card in the deck, with its rules text. */
function CardReferenceOverlay({ onClose }: { onClose: () => void }) {
  return (
    <div className="animate-reveal-backdrop fixed inset-0 z-50 overflow-y-auto bg-night-950/85 p-4 backdrop-blur-sm lg:p-8">
      <div className="animate-pack-open mx-auto w-full max-w-3xl rounded-2xl bg-night-900 p-5 ring-1 ring-white/15">
        <header className="flex items-center gap-2">
          <HelpCircle size={18} className="text-ronin-400" />
          <h2 className="font-display text-lg font-black text-ink">Card reference</h2>
          <Button variant="ghost" className="ml-auto" onClick={onClose}>
            <X size={15} /> Close
          </Button>
        </header>
        <p className="mt-1 text-xs text-ink-dim">
          All {NINJA_CARDS.length} Ninja cards. Cards are called by their number, 1 through 6, in
          each phase.
        </p>

        <div className="mt-4 space-y-5">
          {CARD_REFERENCE.map((group) => (
            <section key={group.category}>
              <h3 className="font-display text-xs font-bold uppercase tracking-[0.24em] text-ronin-400">
                {group.label}
              </h3>
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {group.entries.map((e) => (
                  <li
                    key={e.name}
                    className="flex gap-3 rounded-xl bg-night-800/60 p-2.5 ring-1 ring-white/5"
                  >
                    <div className="w-14 shrink-0">
                      <NinjaCard variant="mini" cardId={e.cardId} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-ink">
                        {e.name}
                        {e.ranks.length > 1 ? (
                          <span className="font-sans text-xs font-semibold text-ink-dim">
                            {" "}
                            {rankRange(e.ranks)}
                          </span>
                        ) : null}
                      </p>
                      <p className="mt-1 text-xs leading-snug text-ink-dim">{e.text}</p>
                      {e.kills || e.reaction ? (
                        <div className="mt-1.5 flex gap-1.5">
                          {e.kills ? (
                            <Pill className="bg-crane-500/20 text-crane-400">Kill</Pill>
                          ) : null}
                          {e.reaction ? (
                            <Pill className="bg-lotus-500/20 text-lotus-400">Reaction</Pill>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
