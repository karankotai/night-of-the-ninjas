import { Room, type Client } from "@colyseus/core";
import { planForCard, type ClientMessage } from "@notn/shared";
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

    // Drive the bots: on a short beat, let every bot take its legal action.
    this.clock.setInterval(() => this.runBots(), 700);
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
          );
          break;
        case "nightPass":
          this.session.nightPass(client.sessionId);
          break;
        case "promptAnswer":
          this.session.answerPrompt(client.sessionId, msg.value);
          break;
        case "nextRound":
          this.session.nextRound(client.sessionId);
          break;
        case "restart":
          this.session.start(client.sessionId);
          break;
        case "addBot":
          this.session.addBot(client.sessionId);
          break;
        case "removeBot":
          this.session.removeBot(client.sessionId, msg.seat);
          break;
      }
      this.pushState();
    } catch (err) {
      client.send("toast", { kind: "error", text: (err as Error).message });
    }
  }

  /**
   * Let every bot seat take one legal action for the current step. Bots reuse
   * the same public/private views a real client sees, so they only ever act on
   * information they are allowed to have.
   */
  private runBots() {
    const ids = this.session.botIds();
    if (ids.length === 0) return;
    let acted = false;
    for (const id of ids) {
      try {
        acted = this.botAct(id) || acted;
      } catch {
        // Illegal/duplicate actions are simply skipped on the next beat.
      }
    }
    if (acted) this.pushState();
  }

  /** Decide and submit one move for a single bot. Returns true if it acted. */
  private botAct(id: string): boolean {
    const pub = this.session.publicState();
    const priv = this.session.privateStateOf(id);

    // A pending decision parks resolution — answer it before anything else.
    if (priv.pending) {
      const opts = priv.pending.options;
      if (opts.length === 0) return false;
      const pick = opts[Math.floor(Math.random() * opts.length)];
      this.session.answerPrompt(id, pick.value);
      return true;
    }

    if (pub.phase === "DRAFT" && priv.legalCards.length > 0) {
      this.session.draftPick(id, priv.legalCards[0]);
      return true;
    }

    if (pub.phase === "NIGHT" && priv.mustAct) {
      const cardId = priv.legalCards[0];
      if (!cardId) return false;
      const plan = planForCard(cardId);
      const others = pub.players
        .filter((p) => p.seat !== priv.seat && p.alive)
        .map((p) => p.seat)
        .sort(() => Math.random() - 0.5);
      if (plan.targets > others.length) {
        this.session.nightPass(id);
        return true;
      }
      this.session.nightPlay(
        id,
        cardId,
        plan.targets >= 1 ? others[0] : undefined,
        plan.targets >= 2 ? others[1] : undefined,
      );
      return true;
    }

    return false;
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
