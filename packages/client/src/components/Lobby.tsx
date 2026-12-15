import { useState } from "react";
import { Bot, Check, CheckCircle2, Copy, LogOut, Play, Users, X } from "lucide-react";
import { RULES } from "@notn/shared";
import type { GameApi } from "@/net/useGame";
import { avatarUrl } from "@/lib/theme";
import { cx } from "@/lib/cx";
import { Button, Panel, Pill, Seal } from "./ui";

const RULES_SUMMARY: Array<{ title: string; text: string }> = [
  { title: "Draft", text: "Deal 3 cards. Keep 1, pass the rest left, keep 1 more — your hand holds 2." },
  { title: "The Night", text: "Five phases resolve in order: Spy › Mystic › Trickster › Blind Assassin › Shinobi." },
  { title: "Reveal", text: "The highest-ranked survivor wins the round for their House. A surviving Ronin scores too." },
  { title: "Honor", text: "Winners draw an Honor token. First to 10+ Honor wins the game." },
];

export function Lobby({ game }: { game: GameApi }) {
  const { pub, priv } = game;
  const [copied, setCopied] = useState(false);
  if (!pub || !priv) return null;

  const self = pub.players.find((p) => p.seat === priv.seat);
  const isHost = Boolean(self?.isHost);
  const count = pub.players.length;
  const enoughPlayers = count >= RULES.MIN_PLAYERS;

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(pub.roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div className="bg-scene min-h-screen text-ink">
      <div aria-hidden className="grain" />
      <div className="mx-auto flex max-w-3xl flex-col gap-5 p-5 lg:p-8">
        <header className="flex flex-wrap items-center gap-3">
          <Seal size={34} />
          <div>
            <p className="font-display text-[11px] font-semibold uppercase tracking-[0.3em] text-ronin-400">
              Lobby
            </p>
            <h1 className="font-display text-2xl font-black text-ink">Night of the Ninja</h1>
          </div>
          <Button variant="subtle" className="ml-auto" onClick={game.leave}>
            <LogOut size={15} /> Leave
          </Button>
        </header>

        <Panel>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-dim">Room code</p>
              <p className="font-display text-4xl font-black tracking-[0.3em] text-ink">
                {pub.roomCode}
              </p>
            </div>
            <Button onClick={copyCode}>
              {copied ? <Check size={16} className="text-lotus-400" /> : <Copy size={16} />}
              {copied ? "Copied" : "Copy code"}
            </Button>
          </div>
          <p className="mt-3 text-xs text-ink-dim">
            Share the code with your friends. Everyone joins on their own device.
          </p>
        </Panel>

        <Panel
          title={`Ninjas (${count}/${pub.maxPlayers})`}
          icon={Users}
          action={
            <Pill
              className={
                enoughPlayers ? "bg-lotus-500/20 text-lotus-400" : "bg-white/10 text-ink-dim"
              }
            >
              {enoughPlayers ? "ready to start" : `need ${RULES.MIN_PLAYERS - count} more`}
            </Pill>
          }
        >
          <ul className="space-y-2">
            {pub.players.map((p) => (
              <li
                key={p.seat}
                className={cx(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 ring-1",
                  p.seat === priv.seat
                    ? "bg-ronin-500/[0.08] ring-ronin-500/40"
                    : "bg-night-800/60 ring-white/5",
                )}
              >
                <img
                  src={avatarUrl(p.seat)}
                  alt=""
                  loading="lazy"
                  draggable={false}
                  className="size-8 shrink-0 rounded-full object-cover ring-1 ring-white/15"
                />
                <span className="flex-1 truncate font-medium text-ink">
                  {p.name}
                  {p.seat === priv.seat ? (
                    <span className="ml-2 rounded bg-white/10 px-1.5 text-[10px] font-semibold uppercase tracking-wide text-ink-dim">
                      you
                    </span>
                  ) : null}
                  {p.isHost ? (
                    <span className="ml-2 rounded bg-ronin-500/20 px-1.5 text-[10px] font-semibold uppercase tracking-wide text-ronin-400">
                      host
                    </span>
                  ) : null}
                  {p.isBot ? (
                    <span className="ml-2 inline-flex items-center gap-1 rounded bg-ronin-500/20 px-1.5 text-[10px] font-semibold uppercase tracking-wide text-ronin-400">
                      <Bot size={11} /> bot
                    </span>
                  ) : null}
                </span>
                {isHost && p.isBot ? (
                  <button
                    onClick={() => game.send({ type: "removeBot", seat: p.seat })}
                    className="rounded-md p-1 text-ink-dim/60 transition hover:bg-white/10 hover:text-ink"
                    aria-label={`Remove ${p.name}`}
                  >
                    <X size={14} />
                  </button>
                ) : p.ready ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-lotus-400">
                    <CheckCircle2 size={14} /> ready
                  </span>
                ) : (
                  <span className="text-xs text-ink-dim/60">waiting</span>
                )}
              </li>
            ))}
            {Array.from({ length: Math.max(0, RULES.MIN_PLAYERS - count) }).map((_, i) => (
              <li
                key={`empty-${i}`}
                className="flex items-center gap-3 rounded-xl border border-dashed border-white/10 px-3 py-2.5 text-sm text-ink-dim/40"
              >
                <span className="flex size-8 items-center justify-center rounded-full ring-1 ring-white/10">
                  +
                </span>
                Empty seat
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs leading-relaxed text-ink-dim">
            Play with {RULES.MIN_PLAYERS}–{pub.maxPlayers} ninjas — every two players adds a House
            rank, and an odd count adds the lone Ronin. Share the code; friends can keep joining
            until all {pub.maxPlayers} seats are full.
          </p>
        </Panel>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant={self?.ready ? "ghost" : "primary"}
            onClick={() => game.send({ type: "ready", ready: !self?.ready })}
          >
            {self?.ready ? "Not ready" : "I'm ready"}
          </Button>
          {isHost ? (
            <Button
              variant="danger"
              disabled={!enoughPlayers}
              onClick={() => game.send({ type: "start" })}
            >
              <Play size={15} /> Start the game
            </Button>
          ) : (
            <span className="text-sm text-ink-dim">Waiting for the host to start…</span>
          )}
          {isHost ? (
            <Button
              variant="subtle"
              disabled={count >= pub.maxPlayers}
              onClick={() => game.send({ type: "addBot" })}
            >
              <Bot size={15} /> Add bot
            </Button>
          ) : null}
        </div>

        <Panel title="How a round works">
          <ol className="grid gap-3 sm:grid-cols-2">
            {RULES_SUMMARY.map((r, i) => (
              <li key={r.title} className="flex gap-3">
                <span
                  className={cx(
                    "flex size-6 shrink-0 items-center justify-center rounded-md text-xs font-bold",
                    "bg-ronin-500/20 text-ronin-400",
                  )}
                >
                  {i + 1}
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink">{r.title}</p>
                  <p className="text-xs leading-relaxed text-ink-dim">{r.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </div>
  );
}
