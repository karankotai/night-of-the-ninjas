import type { PublicPlayer } from "@notn/shared";
import { Check, Crosshair, Crown, EyeOff, Skull, WifiOff } from "lucide-react";
import { cx } from "@/lib/cx";
import { HouseCrest } from "./HouseCrest";

/** Parse the rank out of a House card id like `crane-3` (or 0 for `ronin`). */
function rankFromHouseId(id: string | null): number | null {
  if (!id) return null;
  const m = /-(\d+)$/.exec(id);
  return m ? Number(m[1]) : null;
}

export function PlayerSeat({
  player,
  isSelf,
  targeting = false,
  onTarget,
}: {
  player: PublicPlayer;
  isSelf: boolean;
  targeting?: boolean;
  onTarget?: () => void;
}) {
  const interactive = targeting && Boolean(onTarget);

  return (
    <div
      role={interactive ? "button" : undefined}
      onClick={interactive ? onTarget : undefined}
      className={cx(
        "relative flex items-center gap-3 rounded-2xl p-3 ring-1 transition",
        isSelf ? "bg-ronin-500/[0.07] ring-ronin-500/40" : "bg-night-900/70 ring-white/10",
        !player.alive && "opacity-55",
        interactive && "cursor-pointer animate-target ring-amber-400/70 hover:bg-amber-400/10",
      )}
    >
      {player.revealedHouse ? (
        <HouseCrest house={player.revealedHouse} rank={rankFromHouseId(player.revealedHouseId)} size={42} />
      ) : (
        <span className="flex size-[42px] shrink-0 items-center justify-center rounded-full bg-night-800 ring-1 ring-white/10">
          <EyeOff size={18} className="text-ink-dim" strokeWidth={1.75} />
        </span>
      )}

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate font-medium text-ink">{player.name}</span>
          {player.isHost ? <Crown size={13} className="shrink-0 text-ronin-400" /> : null}
          {isSelf ? (
            <span className="shrink-0 rounded bg-white/10 px-1.5 text-[10px] font-semibold uppercase tracking-wide text-ink-dim">
              you
            </span>
          ) : null}
          {!player.connected ? <WifiOff size={13} className="shrink-0 text-crane-400" /> : null}
        </div>
        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-ink-dim">
          <span className="font-semibold text-ronin-400">◆ {player.honor}</span>
          {player.alive ? (
            player.hasActed ? (
              <span className="inline-flex items-center gap-1 text-lotus-400">
                <Check size={12} /> acted
              </span>
            ) : null
          ) : (
            <span className="inline-flex items-center gap-1 text-crane-400">
              <Skull size={12} /> fallen
            </span>
          )}
        </div>
      </div>

      {interactive ? (
        <span className="inline-flex items-center gap-1 rounded-lg bg-amber-400/20 px-2 py-1 text-[11px] font-semibold text-amber-200">
          <Crosshair size={12} /> target
        </span>
      ) : null}
    </div>
  );
}
