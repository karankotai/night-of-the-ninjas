import { Room, type Client } from "@colyseus/core";
import type { ClientMessage } from "@notn/shared";
import { GameSession } from "./game";

/** Generate a short, human-friendly room code (no ambiguous characters). */
function makeRoomCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 4; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

/**
 * Thin Colyseus adapter over {@link GameSession}.
 *
 * We deliberately do NOT sync Colyseus schema state: a hidden-information game
 * needs a different view per player, so instead we broadcast a public snapshot
 * to everyone and a private snapshot to each client. Colyseus provides the
 * room lifecycle, matchmaking, and transport.
 */
export class NinjaRoom extends Room {
  private session!: GameSession;

  onCreate(_options: { name?: string } = {}) {
    this.session = new GameSession(makeRoomCode());
    try {
      this.roomId = this.session.roomCode;
    } catch {
      // Some Colyseus versions disallow reassigning roomId here; if so we keep
      // the transport's own id.
    }
    // Whatever id this room really has is the code the host must share, so make
    // the session advertise it rather than a code that nobody can join with.
    this.session.setRoomCode(this.roomId);
    this.maxClients = this.session.maxPlayers;
    this.autoDispose = true;

    this.onMessage("action", (client: Client, message: ClientMessage) => {
      this.handleAction(client, message);
    });
  }

  onJoin(client: Client, options: { name?: string } = {}) {
    try {
      this.session.addPlayer(client.sessionId, options.name?.slice(0, 20) || "Ninja");
    } catch (err) {
      client.send("toast", { kind: "error", text: (err as Error).message });
      return;
    }
    this.pushState();
  }

  onLeave(client: Client) {
    this.session.removePlayer(client.sessionId);
    this.pushState();
  }

  onDispose() {
    // Reserved for future cleanup (timers, persistence).
  }

  private handleAction(client: Client, msg: ClientMessage) {
    try {
      switch (msg.type) {
        case "setName":
          this.session.setName(client.sessionId, msg.name);
          break;
        case "ready":
          this.session.setReady(client.sessionId, msg.ready);
          break;
        case "start":
          this.session.start(client.sessionId);
          break;
        case "draftPick":
          this.session.draftPick(client.sessionId, msg.cardId);
          break;
        case "nightPlay":
          this.session.nightPlay(
            client.sessionId,
            msg.cardId,
            msg.targetSeat,
            msg.targetSeat2,
            msg.choice,
          );
          break;
        case "nightPass":
          this.session.nightPass(client.sessionId);
          break;
        case "nextRound":
          this.session.nextRound(client.sessionId);
          break;
        case "restart":
          this.session.start(client.sessionId);
          break;
      }
      this.pushState();
    } catch (err) {
      client.send("toast", { kind: "error", text: (err as Error).message });
    }
  }

  /** Broadcast the public view to all, and each client's private view to them. */
  private pushState() {
    const pub = this.session.publicState();
    for (const client of this.clients) {
      try {
        client.send("public", pub);
      } catch {
        // ignore transient send failures
      }
      const seat = this.session.byId(client.sessionId);
      if (seat) {
        try {
          client.send("private", this.session.privateStateOf(client.sessionId));
        } catch {
          // ignore
        }
      }
    }
  }
}
