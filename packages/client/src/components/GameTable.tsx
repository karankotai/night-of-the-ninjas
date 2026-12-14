import { useEffect, useRef, useState } from "react";
import { Check, Copy, Crosshair, Eye, LogOut, ScrollText, Users, X } from "lucide-react";
import { getCard, planForCard } from "@notn/shared";
import type { PlayedCard } from "@notn/shared";
import type { GameApi } from "@/net/useGame";
import { HOUSE_META, STEP_LABEL } from "@/lib/theme";
import { cx } from "@/lib/cx";
import { Button, Panel, Pill } from "./ui";
import { ActionArea } from "./ActionArea";
import { CardReveal } from "./CardReveal";
import { HouseCrest } from "./HouseCrest";
import { PlayerSeat } from "./PlayerSeat";
import { PhaseTracker } from "./PhaseTracker";
import { EventLog } from "./EventLog";

export function GameTable({ game }: { game: GameApi }) {
  const { pub, priv } = game;
  const [pendingCardId, setPendingCardId] = useState<string | null>(null);
  const [pickedTargets, setPickedTargets] = useState<number[]>([]);
  const [copied, setCopied] = useState(false);
  const [reveal, setReveal] = useState<{ card: PlayedCard; seq: number } | null>(null);
  const seenPlays = useRef({ round: 0, len: 0 });

  // Clear any pending target selection whenever the step advances.
  const stepKey = pub ? `${pub.phase}:${pub.draftStep}:${pub.nightPhaseIndex}:${pub.round}` : "";
  useEffect(() => {
    setPendingCardId(null);
    setPickedTargets([]);
  }, [stepKey]);

  // Reveal each newly played card, face-up, to the whole table.
  useEffect(() => {
    if (!pub) return;
    const len = pub.played.length;
    const prev = seenPlays.current;
    if (pub.round !== prev.round || len < prev.len) {
      seenPlays.current = { round: pub.round, len };
      return;
    }
    if (len > prev.len) {
      const card = pub.played[len - 1];
      if (card) setReveal((r) => ({ card, seq: (r?.seq ?? 0) + 1 }));
      seenPlays.current = { round: pub.round, len };
    }
  }, [pub]);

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

  const sendPlay = (cardId: string, targets: number[], choice?: boolean) => {
    game.send({
      type: "nightPlay",
      cardId,
      targetSeat: targets[0],
      targetSeat2: targets[1],
      choice,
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
    // Enough targets chosen.
    if (plan.optional) {
      setPickedTargets(next); // wait for the yes/no decision below
      return;
    }
    sendPlay(pendingCardId, next);
  };

  return (
    <div className="min-h-screen bg-table pb-10">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 p-4 lg:p-6">
        {/* ── Top bar ───────────────────────────────────────────────── */}
        <header className="flex flex-wrap items-center gap-3">
          <span className="font-display text-lg font-black text-ink">Night of the Ninja</span>
          <Pill className="bg-white/10 text-ink-dim">Round {pub.round || "–"}</Pill>
          <button
            type="button"
            onClick={copyCode}
            className="inline-flex items-center gap-1.5 rounded-lg bg-night-800/80 px-2.5 py-1.5 text-xs font-semibold text-ink-dim ring-1 ring-white/10 transition hover:text-ink"
            title="Copy room code"
          >
            {copied ? <Check size={13} className="text-lotus-400" /> : <Copy size={13} />}
            {pub.roomCode}
          </button>
          <Button variant="subtle" className="ml-auto" onClick={game.leave}>
            <LogOut size={15} /> Leave
          </Button>
        </header>

        <Panel>
          <PhaseTracker
            phase={phase}
            nightPhase={pub.nightPhase}
            nightPhaseIndex={pub.nightPhaseIndex}
            draftStep={pub.draftStep}
          />
        </Panel>

        <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
          {/* ── Main column ────────────────────────────────────────── */}
          <main className="flex flex-col gap-4">
            {pub.played.length > 0 ? (
              <Panel title="On the table" icon={ScrollText}>
                <ul className="flex flex-wrap gap-2">
                  {pub.played.map((p, i) => (
                    <li key={`${p.seat}-${p.cardId}-${i}`}>
                      <button
                        type="button"
                        title="Show the card"
                        onClick={() => setReveal((r) => ({ card: p, seq: (r?.seq ?? 0) + 1 }))}
                        className="flex items-center gap-1.5 rounded-lg bg-night-800/70 px-2.5 py-1.5 text-xs ring-1 ring-white/5 transition hover:bg-night-700/70"
                      >
                        <span className="font-medium text-ink">{nameOf(p.seat)}</span>
                        <span className="text-ink-dim">played</span>
                        <span className="font-semibold text-ronin-400">{p.cardName}</span>
                        {p.targetSeat !== null ? (
                          <span className="text-ink-dim">
                            on <span className="text-ink">{nameOf(p.targetSeat)}</span>
                          </span>
                        ) : null}
                      </button>
                    </li>
                  ))}
                </ul>
              </Panel>
            ) : null}

            <Panel title={`Ninjas (${pub.players.length})`} icon={Users}>
              {targeting && plan ? (
                <div className="mb-3 rounded-xl bg-amber-400/10 px-3 py-2 text-sm text-amber-200 ring-1 ring-amber-400/30">
                  <div className="flex items-center gap-2">
                    <Crosshair size={15} />
                    <span>
                      {allTargetsPicked ? (
                        <>
                          Chosen for{" "}
                          <span className="font-semibold">{getCard(pendingCardId!).name}</span>:{" "}
                          <span className="font-semibold">
                            {pickedTargets.map(nameOf).join(" & ")}
                          </span>
                        </>
                      ) : (
                        <>
                          Choose target {pickedTargets.length + 1} of {plan.targets} for{" "}
                          <span className="font-semibold">{getCard(pendingCardId!).name}</span>
                          {pickedTargets.length > 0 ? (
                            <span className="text-amber-200/70">
                              {" "}
                              (so far: {pickedTargets.map(nameOf).join(", ")})
                            </span>
                          ) : null}
                        </>
                      )}
                    </span>
                    <button
                      type="button"
                      className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-ink-dim hover:text-ink"
                      onClick={clearPending}
                    >
                      <X size={13} /> Cancel
                    </button>
                  </div>
                  {allTargetsPicked && plan.optional ? (
                    <div className="mt-2 flex items-center gap-2 border-t border-amber-400/20 pt-2">
                      <span className="text-amber-100/90">{plan.optional}?</span>
                      <Button
                        variant="primary"
                        className="ml-auto"
                        onClick={() => sendPlay(pendingCardId!, pickedTargets, true)}
                      >
                        Yes
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => sendPlay(pendingCardId!, pickedTargets, false)}
                      >
                        Skip
                      </Button>
                    </div>
                  ) : null}
                </div>
              ) : null}
              <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                {pub.players.map((p) => (
                  <PlayerSeat
                    key={p.seat}
                    player={p}
                    isSelf={p.seat === priv.seat}
                    targeting={
                      targeting &&
                      !allTargetsPicked &&
                      p.seat !== priv.seat &&
                      p.alive &&
                      !pickedTargets.includes(p.seat)
                    }
                    onTarget={() => chooseTarget(p.seat)}
                  />
                ))}
              </div>
            </Panel>

            <Panel
              title={
                phase === "DRAFT"
                  ? "Draft your hand"
                  : phase === "NIGHT"
                    ? "Play a card"
                    : STEP_LABEL[phase]
              }
              icon={phase === "NIGHT" ? Eye : undefined}
            >
              <ActionArea
                pub={pub}
                priv={priv}
                isHost={isHost}
                nameOf={nameOf}
                pendingCardId={pendingCardId}
                onPlayCard={onPlayCard}
                send={game.send}
              />
            </Panel>
          </main>

          {/* ── Side column ────────────────────────────────────────── */}
          <aside className="flex flex-col gap-4">
            <Panel title="Your identity">
              <div className="flex items-center gap-3">
                {priv.house ? (
                  <HouseCrest house={priv.house} rank={priv.houseRank} size={52} />
                ) : (
                  <span className="flex size-[52px] items-center justify-center rounded-full bg-night-800 text-ink-dim ring-1 ring-white/10">
                    ?
                  </span>
                )}
                <div>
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
                  <p className="text-xs text-ink-dim">
                    {priv.house === "RONIN"
                      ? "Survive alone to earn Honor."
                      : "Win the round with your House to earn Honor."}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-4 border-t border-white/5 pt-3 text-sm">
                <span className="font-semibold text-ronin-400">◆ {priv.totalHonor} Honor</span>
                <span className="text-xs text-ink-dim">
                  tokens: {priv.tokens.length ? priv.tokens.join(", ") : "–"}
                </span>
              </div>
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
                      <p className="mt-1 text-xs text-ink-dim">
                        is{" "}
                        <span
                          className={cx(
                            "font-semibold",
                            pk.house ? HOUSE_META[pk.house].text : "text-ink",
                          )}
                        >
                          {pk.house ? HOUSE_META[pk.house].label : "unknown"}
                          {pk.house && pk.houseRank ? ` #${pk.houseRank}` : ""}
                        </span>
                        {pk.cardName ? ` · holds ${pk.cardName}` : ""}
                      </p>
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
    </div>
  );
}
