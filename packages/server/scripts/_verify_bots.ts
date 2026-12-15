/**
 * Throwaway verification: one host + bots added via the wire protocol.
 * The host plays like the smoke test; the server drives the bots on its clock.
 * We assert that the game advances past the Night and honors get awarded.
 */
import { Client, type Room } from "@colyseus/sdk";
import {
  planForCard,
  type ClientMessage,
  type PrivateState,
  type PublicState,
} from "@notn/shared";

const URL = process.env.SERVER_URL ?? "ws://localhost:2567";
const BOTS = Number(process.env.BOTS ?? 3);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const client = new Client(URL);
  const room: Room = await client.create("ninja", { name: "Host" });
  console.log(`Room created: ${room.roomId}`);

  let pub: PublicState | null = null;
  let priv: PrivateState | null = null;
  room.onMessage("public", (m: PublicState) => (pub = m));
  room.onMessage("private", (m: PrivateState) => (priv = m));
  room.onMessage("toast", (m: { kind: string; text: string }) =>
    console.log(`  toast ${m.kind}: ${m.text}`),
  );

  await sleep(300);
  for (let i = 0; i < BOTS; i++) {
    room.send("action", { type: "addBot" } as ClientMessage);
    await sleep(200);
  }
  await sleep(400);
  if (!pub) throw new Error("no public state");
  const seats = pub.players.length;
  console.log(`seats=${seats} (expect ${BOTS + 1})`);
  if (seats !== BOTS + 1) throw new Error("bots were not seated");
  if (!pub.players.some((p) => p.isBot)) throw new Error("no bot flagged in public state");

  room.send("action", { type: "start" } as ClientMessage);

  const acted = new Set<string>();
  let nightsSeen = 0;
  let lastPhase = "";
  const deadline = Date.now() + 40_000;
  let reachedEnd = false;

  while (Date.now() < deadline && !reachedEnd) {
    await sleep(120);
    const p = pub as PublicState | null;
    const v = priv as PrivateState | null;
    if (!p || !v) continue;

    if (p.phase !== lastPhase) {
      console.log(`  phase -> ${p.phase} (round ${p.round})`);
      if (p.phase === "NIGHT") nightsSeen++;
      lastPhase = p.phase;
    }

    // Answer any decision the server is waiting on from the host.
    if (v.pending) {
      if (!acted.has(v.pending.id)) {
        acted.add(v.pending.id);
        const opts = v.pending.options;
        const opt = opts[Math.floor(Math.random() * opts.length)];
        if (opt) room.send("action", { type: "promptAnswer", value: opt.value } as ClientMessage);
      }
      continue;
    }

    if (p.phase === "DRAFT") {
      const key = `${p.round}:${v.seat}:draft:${p.draftStep}`;
      if (!acted.has(key) && v.legalCards.length > 0) {
        acted.add(key);
        room.send("action", { type: "draftPick", cardId: v.legalCards[0] } as ClientMessage);
      }
    } else if (p.phase === "NIGHT") {
      const key = `${p.round}:${v.seat}:night:${p.nightPhaseIndex}`;
      if (!acted.has(key) && v.mustAct) {
        acted.add(key);
        const others = p.players
          .filter((pl) => pl.seat !== v.seat && pl.alive)
          .map((pl) => pl.seat);
        const cardId = v.legalCards[0];
        const plan = cardId ? planForCard(cardId) : null;
        if (cardId && plan && plan.targets <= others.length) {
          const t1 = plan.targets >= 1 ? others.splice(Math.floor(Math.random() * others.length), 1)[0] : undefined;
          const t2 = plan.targets >= 2 ? others.splice(Math.floor(Math.random() * others.length), 1)[0] : undefined;
          room.send("action", {
            type: "nightPlay",
            cardId,
            targetSeat: t1,
            targetSeat2: t2,
          } as ClientMessage);
        } else {
          room.send("action", { type: "nightPass" } as ClientMessage);
        }
      }
    } else if (p.phase === "END") {
      reachedEnd = true;
    } else if (p.phase === "GAME_OVER") {
      reachedEnd = true;
    }
  }

  const log = pub?.log.join("\n") ?? "";
  const scored = /Round over|Victory/.test(log);
  console.log(`nightsSeen=${nightsSeen} finalPhase=${lastPhase} scored=${scored}`);
  if (nightsSeen === 0) throw new Error("never reached the Night");
  if (!reachedEnd) throw new Error("game did not advance to END/GAME_OVER");
  if (!scored) throw new Error("scoring never produced an end-of-round state");
  console.log("OK: bots acted and the round resolved end-to-end.");
  process.exit(0);
}

main().catch((e) => {
  console.error("FAILED:", e.message);
  process.exit(1);
});
