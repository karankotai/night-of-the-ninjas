import { useState } from "react";
import { Loader2, LogIn, Plus } from "lucide-react";
import type { GameApi } from "@/net/useGame";
import { artUrl } from "@/lib/theme";
import { Button, Seal } from "./ui";

const HERO = artUrl(
  "moody japanese night, lone ninja silhouetted on a tiled rooftop beneath a huge full moon, drifting cherry blossom petals, distant pagoda, ink-wash style meets cinematic concept art, deep indigo violet and crimson palette, volumetric mist, highly detailed",
  "landscape_16_9",
);

const inputClass =
  "w-full rounded-lg bg-night-950/70 px-3.5 py-2.5 text-sm text-ink ring-1 ring-white/10 outline-none transition placeholder:text-ink-dim/50 focus:ring-ronin-500/50";

export function JoinScreen({ game }: { game: GameApi }) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const busy = game.status === "connecting";
  const ready = name.trim().length > 0 && !busy;

  return (
    <div className="bg-scene relative min-h-screen w-full overflow-hidden">
      <img src={HERO} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" />
      <div className="absolute inset-0 bg-gradient-to-b from-night-950/70 via-night-950/88 to-night-950" />
      <div aria-hidden className="grain" />

      <div className="relative z-10 flex min-h-screen items-center justify-center p-5">
        <div className="w-full max-w-md">
          {/* Title card */}
          <div className="flex flex-col items-center text-center">
            <Seal size={46} />
            <p className="mt-5 font-display text-[11px] font-semibold uppercase tracking-[0.35em] text-ronin-400">
              A game of hidden houses
            </p>
            <h1 className="mt-2 font-script text-[2.75rem] leading-none font-bold text-ink drop-shadow-[0_3px_18px_rgba(0,0,0,0.7)]">
              Night of the Ninja
            </h1>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-dim">
              Gather 4–11 ninjas. Draft your hand, unmask the enemy House — or die trying.
            </p>
          </div>

          <div className="mt-7 rounded-3xl bg-night-900/80 p-6 ring-1 ring-white/10 shadow-[0_40px_90px_-40px_rgba(0,0,0,0.95)] backdrop-blur-xl">
            <div className="space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-dim">
                  Your name
                </span>
                <input
                  className={inputClass}
                  value={name}
                  maxLength={20}
                  placeholder="Silent Blade"
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && ready && code.trim()) void game.joinRoom(code, name);
                  }}
                />
              </label>

              <Button
                variant="primary"
                className="w-full py-2.5"
                disabled={!ready}
                onClick={() => void game.createRoom(name)}
              >
                {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                Create a room
              </Button>

              <div className="flex items-center gap-3 text-[11px] uppercase tracking-widest text-ink-dim/60">
                <span className="h-px flex-1 bg-white/10" /> or join <span className="h-px flex-1 bg-white/10" />
              </div>

              <div className="flex gap-2">
                <input
                  className={`${inputClass} font-display text-center text-lg font-bold uppercase tracking-[0.35em]`}
                  value={code}
                  maxLength={4}
                  placeholder="CODE"
                  onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && ready && code.trim()) void game.joinRoom(code, name);
                  }}
                />
                <Button
                  className="shrink-0 px-5"
                  disabled={!ready || code.trim().length < 4}
                  onClick={() => void game.joinRoom(code, name)}
                >
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <LogIn size={16} />}
                  Join
                </Button>
              </div>

              {game.error ? (
                <p className="rounded-lg bg-crane-500/10 px-3 py-2 text-xs text-crane-400 ring-1 ring-crane-500/30">
                  {game.error}
                </p>
              ) : null}
            </div>

            <p className="mt-6 text-center text-[11px] leading-relaxed text-ink-dim/70">
              Use Discord or Zoom for voice — this app handles the board only.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
