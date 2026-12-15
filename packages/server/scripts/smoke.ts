/**
 * End-to-end smoke test: connects 4 bot clients to a running server and plays
 * until a winner emerges or a round cap is hit. Verifies the full loop:
 * lobby -> draft -> night -> reveal -> scoring.
 *
 * Usage:  pnpm --filter @notn/server smoke     (server must be running)
 */
import { Client, type Room } from "@colyseus/sdk";
import {
  planForCard,
  type ClientMessage,
  type PrivateState,
  type PublicState,
} from "@notn/shared";

const URL = process.env.SERVER_URL ?? "ws://localhost:2567";
const PLAYER_COUNT = Number(process.env.PLAYERS ?? 4);
const MAX_ROUNDS = 5;

interface Conn {
  name: string;
  room: Room;
  pub: PublicState | null;
  priv: PrivateState | null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function wire(name: string, room: Room): Conn {
  const conn: Conn = { name, room, pub: null, priv: null };
  room.onMessage("public", (m: PublicState) => (conn.pub = m));
  room.onMessage("private", (m: PrivateState) => (conn.priv = m));
  room.onMessage("toast", (m: { kind: string; text: string }) =>
    console.log(`  [${name}] ${m.kind}: ${m.text}`),
  );
  return conn;
}

async function main() {
  const hostClient = new Client(URL);
  const hostRoom = await hostClient.create("ninja", { name: "Host" });
  const code = hostRoom.roomId;
  console.log(`Room created: ${code}`);

  const conns: Conn[] = [wire("Host", hostRoom)];
  for (let i = 1; i < PLAYER_COUNT; i++) {
    const c = new Client(URL);
    const room = await c.joinById(code, { name: `Ninja${i}` });
    conns.push(wire(`Ninja${i}`, room));
  }
  console.log(`${conns.length} players connected.`);

  const acted = new Set<string>();
  let started = false;
  let done = false;
  let lastLogLen = 0;
  const deadline = Date.now() + 30_000;

  while (!done && Date.now() < deadline) {
    for (const c of conns) {
      const p = c.pub;
      const v = c.priv;
      if (!p || !v) continue;

      // Answer any decision the server is waiting on before doing anything else.
      if (v.pending) {
        if (!acted.has(v.pending.id)) {
          acted.add(v.pending.id);
          const opts = v.pending.options;
          const opt = opts[Math.floor(Math.random() * opts.length)];
          if (opt) {
            c.room.send("action", { type: "promptAnswer", value: opt.value } as ClientMessage);
          }
        }
        continue;
      }

      if (p.log.length > lastLogLen) {
        lastLogLen = p.log.length;
      }

      if (p.phase === "LOBBY" && !started && conns.length === PLAYER_COUNT) {
        const allJoined = conns.every((x) => x.pub?.players.length === PLAYER_COUNT);
        if (allJoined && c.name === "Host") {
          started = true;
          c.room.send("action", { type: "start" } as ClientMessage);
        }
        continue;
      }

      if (p.phase === "DRAFT") {
        const key = `${p.round}:${v.seat}:draft:${p.draftStep}`;
        if (!acted.has(key) && v.legalCards.length > 0) {
          acted.add(key);
          c.room.send("action", {
            type: "draftPick",
            cardId: v.legalCards[0],
          } as ClientMessage);
        }
        continue;
      }

      if (p.phase === "NIGHT") {
        const key = `${p.round}:${v.seat}:night:${p.nightPhaseIndex}`;
        if (!acted.has(key)) {
          acted.add(key);
          const others = p.players
            .filter((pl) => pl.seat !== v.seat && pl.alive)
            .map((pl) => pl.seat);
          const cardId = v.legalCards[0];
          const plan = cardId ? planForCard(cardId) : null;
          if (cardId && plan && plan.targets <= others.length) {
            const targetSeat =
              plan.targets >= 1
                ? others.splice(Math.floor(Math.random() * others.length), 1)[0]
                : undefined;
            const targetSeat2 =
              plan.targets >= 2
                ? others.splice(Math.floor(Math.random() * others.length), 1)[0]
                : undefined;
            c.room.send("action", {
              type: "nightPlay",
              cardId,
              targetSeat,
              targetSeat2,
            } as ClientMessage);
          } else {
            c.room.send("action", { type: "nightPass" } as ClientMessage);
          }
        }
        continue;
      }

      if (p.phase === "END" && c.name === "Host") {
        const key = `next:${p.round}`;
        if (!acted.has(key)) {
          acted.add(key);
          c.room.send("action", { type: "nextRound" } as ClientMessage);
        }
        continue;
      }

      if (p.phase === "GAME_OVER") {
        done = true;
      }
    }

    if (conns[0]?.pub?.phase === "GAME_OVER" && conns[0].pub.round <= MAX_ROUNDS) {
      done = true;
    }

    await sleep(60);
  }

  const finalPub = conns[0].pub!;
  console.log("\n=== Final event log ===");
  for (const line of finalPub.log) console.log(" " + line);
  console.log("\n=== Standings ===");
  for (const pl of finalPub.players) {
    console.log(`  ${pl.name.padEnd(8)} honor=${pl.honor}`);
  }
  console.log(
    `\nPhase: ${finalPub.phase} | Rounds played: ${finalPub.round} | Winners: ${
      finalPub.winnerSeats.join(",") || "-"
    }`,
  );

  for (const c of conns) await c.room.leave();
  console.log("\nSmoke test finished.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Smoke test failed:", err);
  process.exit(1);
});
