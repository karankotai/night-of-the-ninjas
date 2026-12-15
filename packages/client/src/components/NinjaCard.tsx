import { Sparkles } from "lucide-react";
import { getCard } from "@notn/shared";
import { CARD_FACE } from "@/lib/theme";
import { cx } from "@/lib/cx";

/** Height of the illustration area, as a share of the card. */
const ART_HEIGHT = "58%";

/**
 * A Ninja card, printed like a small woodblock: full-bleed ink silhouette,
 * a ragged washi paper edge, the name in a brush script, its category and rules.
 * Renders as a button when `onClick` is provided.
 */
export function NinjaCard({
  cardId,
  selected = false,
  disabled = false,
  onClick,
  className,
}: {
  cardId: string;
  selected?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
}) {
  const card = getCard(cardId);
  const face = CARD_FACE[card.category];
  const interactive = Boolean(onClick) && !disabled;
  const Tag = onClick ? "button" : "div";
  const isSpecial = card.rank === 0;

  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={interactive ? onClick : undefined}
      disabled={onClick ? disabled || !interactive : undefined}
      className={cx(
        "washi group relative flex aspect-[5/7] w-full select-none flex-col overflow-hidden rounded-[13px] text-left",
        "shadow-[0_14px_34px_-16px_rgba(0,0,0,0.95)] ring-1 ring-black/55 transition duration-200",
        "before:pointer-events-none before:absolute before:inset-[5px] before:z-20 before:rounded-[9px] before:ring-1 before:ring-black/10",
        interactive &&
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ronin-400 hover:-translate-y-1.5 hover:shadow-[0_26px_46px_-18px_rgba(0,0,0,0.98)]",
        selected && "-translate-y-1.5 ring-2 ring-ronin-400",
        disabled && "opacity-45 saturate-[0.35]",
        className,
      )}
    >
      {/* Illustration */}
      <div className="relative w-full overflow-hidden bg-night-900" style={{ height: ART_HEIGHT }}>
        <img
          src={face.art}
          alt=""
          loading="lazy"
          draggable={false}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/35" />
        <TornEdge />
      </div>

      {/* Paper */}
      <div className="relative flex flex-1 flex-col px-3 pb-2.5 pt-1.5">
        <h3 className="font-script text-[21px] leading-[1.05] text-[#221b30]">{card.name}</h3>
        <span className={cx("mt-0.5 text-[9px] font-bold uppercase tracking-[0.22em]", face.label)}>
          {card.category.replace("_", " ")}
        </span>
        <p className="mt-1.5 text-[10.5px] leading-snug text-[#453c58]">{card.text}</p>
        {card.kills || card.reaction ? (
          <div className="mt-auto flex flex-wrap items-center gap-1 pt-1.5">
            {card.kills ? (
              <span className="rounded-full bg-crane-500/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-crane-600">
                Kill
              </span>
            ) : null}
            {card.reaction ? (
              <span className="rounded-full bg-lotus-500/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-lotus-600">
                Reaction
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Rank badge straddling the torn edge */}
      <span
        className={cx(
          "absolute right-2.5 z-30 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full",
          "font-display text-base font-bold shadow-md ring-2 ring-paper-50",
          face.badge,
        )}
        style={{ top: ART_HEIGHT }}
      >
        {isSpecial ? <Sparkles size={16} /> : card.rank}
      </span>
    </Tag>
  );
}

/** The ragged washi edge separating the print from the text area. */
function TornEdge() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 8"
      preserveAspectRatio="none"
      className="absolute inset-x-0 bottom-0 h-3 w-full"
    >
      <path
        fill="#f3e9d4"
        d="M0,8 L0,3 L4,5.2 L9,1.4 L14,4.6 L20,2 L26,5 L32,1.1 L38,4 L44,2.4 L50,5.2 L56,1.3 L62,4.2 L68,2 L74,5 L80,1.4 L86,4.1 L92,2.6 L96,4.6 L100,2 L100,8 Z"
      />
    </svg>
  );
}
