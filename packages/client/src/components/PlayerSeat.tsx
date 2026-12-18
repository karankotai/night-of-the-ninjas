import type { PublicPlayer } from "@notn/shared";
import { Bot, Check, Crown, Crosshair, Skull, WifiOff } from "lucide-react";
import { avatarUrl } from "@/lib/theme";
import { cx } from "@/lib/cx";
import { HouseCrest } from "./HouseCrest";
import { HonorToken } from "./HonorToken";

/** Parse the rank out of a House card id like `crane-3` (or 0 for `ronin`). */
function rankFromHouseId(id: string | null): number | null {
  if (!id) return null;
  const m = /-(\d+)$/.exec(id);
  return m ? Number(m[1]) : null;
}

/**
 * One ninja at the table: a generated portrait, their name, Honor and current
 * status. Becomes a clickable target while a card is being aimed.
 */
export function PlayerSeat({
  player,
  isSelf,
  honorCount,
  isTurn = false,
  targeting = false,
  onTarget,
  size = "md",
}: {
  player: PublicPlayer;
  isSelf: boolean;
  /** This player's own Honor-token count (only known for yourself). */
  honorCount?: number;
  isTurn?: boolean;
  targeting?: boolean;
  onTarget?: () => void;
  size?: "md" | "sm";
}) {
  const interactive = targeting && Boolean(onTarget);
  const avatar = size === "sm" ? 38 : 48;

  return (
    <div
      role={interactive ? "button" : undefined}
      onClick={interactive ? onTarget : undefined}
      aria-label={interactive ? `Target ${player.name}` : undefined}
      className={cx(
        "group relative flex items-center gap-3 rounded-2xl p-2.5 ring-1 transition",
        "bg-night-900/70 ring-white/10",
        isSelf && "bg-ronin-500/[0.08] ring-ronin-500/40",
        !player.alive && "opacity-55",
        isTurn && "animate-turn ring-ronin-400/60",
        interactive && "cursor-pointer animate-target ring-crane-400/70 hover:bg-crane-500/10",
      )}
    >
      {/* Portrait */}
      <span className="relative shrink-0" style={{ width: avatar, height: avatar }}>
        <img
          src={avatarUrl(player.seat)}
          alt=""
          loading="lazy"
          draggable={false}
          className={cx(
            "h-full w-full rounded-full object-cover ring-1 ring-white/15",
            !player.alive && "grayscale",
          )}
        />
        {/* House crest, shown once the House is revealed */}
        {player.revealedHouse ? (
          <span className="absolute -bottom-1 -right-1 z-10">
            <HouseCrest
              house={player.revealedHouse}
              rank={rankFromHouseId(player.revealedHouseId)}
              size={20}
            />
          </span>
        ) : null}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate font-medium text-ink">{player.name}</span>
          {player.isHost ? <Crown size={13} className="shrink-0 text-ronin-400" /> : null}
          {player.isBot ? <Bot size={13} className="shrink-0 text-ronin-400" /> : null}
          {isSelf ? (
            <span className="shrink-0 rounded bg-white/10 px-1.5 text-[10px] font-semibold uppercase tracking-wide text-ink-dim">
              you
            </span>
          ) : null}
          {!player.connected ? <WifiOff size={13} className="shrink-0 text-crane-400" /> : null}
        </div>
        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-ink-dim">
          {isSelf ? (
            <span
              className="inline-flex items-center gap-1 font-semibold text-ronin-400"
              title="Your Honor tokens"
            >
              <HonorToken size={15} /> {honorCount ?? 0}
            </span>
          ) : (
            <span
              className={cx(
                "inline-flex items-center gap-1 font-semibold",
                player.hasHonor ? "text-ronin-400" : "text-ink-dim/50",
              )}
              title={player.hasHonor ? "Holds an Honor token" : "No Honor token"}
            >
              <HonorToken size={15} dim={!player.hasHonor} /> {player.hasHonor ? "Honor" : "none"}
            </span>
          )}
          {player.alive ? (
            isTurn ? (
              <span className="inline-flex items-center gap-1 font-semibold text-ronin-300">
                <span className="size-1.5 animate-pulse rounded-full bg-ronin-400" /> acting
              </span>
            ) : player.hasActed ? (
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
        <span
          aria-hidden
          className="inline-flex shrink-0 items-center rounded-lg bg-crane-500/20 p-1.5 text-crane-300 opacity-0 transition-opacity group-hover:opacity-100"
        >
          <Crosshair size={13} />
        </span>
      ) : null}
    </div>
  );
}
