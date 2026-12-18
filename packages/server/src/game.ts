import {
  buildHonorBag,
  buildHousePool,
  dealDraftHands,
  dealHouses,
  determineWinner,
  getCard,
  makeRng,
  NIGHT_PHASES,
  planForCard,
  RULES,
  scoreRound,
  type AlivePlayer,
  type CardDef,
  type House,
  type HouseDef,
  type NightPhase,
  type PeekRecord,
  type PendingPrompt,
  type Phase,
  type PlayedCard,
  type PrivateState,
  type PublicState,
  type RoundOutcome,
} from "@notn/shared";

interface Seat {
  id: string; // client session id
  name: string;
  seat: number;
  connected: boolean;
  ready: boolean;
  isHost: boolean;
  /** A computer-controlled seat the host filled. */
  isBot: boolean;

  // persistent across rounds
  honor: number;
  tokens: number[];

  // per-round
  houseId: string | null;
  hand: string[];
  played: string[];
  committedCard: string | null;
  alive: boolean;
  peeks: PeekRecord[];

  /** Transient draft buffers (only present during the Draft step). */
  _draft?: string[];
  _draftRemaining?: string[];
}

/**
 * Authoritative, transport-agnostic game session. Holds ALL hidden state and
 * exposes only `publicState()` and `privateState(seat)` to the outside world.
 * The Colyseus room is a thin adapter over this class.
 */
export class GameSession {
  roomCode: string;
  readonly minPlayers = RULES.MIN_PLAYERS;
  readonly maxPlayers = RULES.MAX_PLAYERS;

  private seats: Seat[] = [];
  private phase: Phase = "LOBBY";
  private round = 0;
  private nightPhaseIndex = 0;
  private draftStep = 0;
  private played: PlayedCard[] = [];
  private log: string[] = [];
  private rng: () => number;
  private honorBag: number[] = [];
  private housePool: HouseDef[] = [];
  private winnerSeats: number[] = [];
  /** How the last round ended (set at the Reveal, cleared on the next round). */
  private roundResult: RoundOutcome | null = null;
  /** Ninja cards discarded to the center this round (for Grave Digger). */
  private discard: string[] = [];
  /** Seats whose House card has been publicly exposed this round. */
  private revealedSeats = new Set<number>();

  /**
   * Night call-out timing. Each phase shows an intro, then calls its cards by
   * rank (1..6) in turn; each call gets {@link RULES.NIGHT_RANK_WINDOW_MS} and
   * ends the moment its card is played. When a "you may…" clause needs a
   * decision, the walk parks on `pending` and resumes from `answerPrompt`.
   */
  private nightIntro = false;
  private calledRank: number | null = null;
  /** A call's window closed with no play; hold the timer at zero for the host. */
  private awaitingContinue = false;
  private stepEndsAt: number | null = null;
  private pending: { seat: number; prompt: PendingPrompt; resume: (value: string) => void } | null =
    null;

  private draftPicks = new Map<number, string>();

  constructor(roomCode: string, seed = Date.now()) {
    this.roomCode = roomCode;
    this.rng = makeRng(seed);
  }

  /**
   * Align the advertised room code with the id the transport actually assigned.
   * The host shares whatever this returns, so it must match what clients join by.
   */
  setRoomCode(code: string) {
    this.roomCode = code;
  }

  // ── Lobby ────────────────────────────────────────────────────────────────

  addPlayer(id: string, name: string): Seat {
    if (this.phase !== "LOBBY") throw new Error("Game already in progress");
    if (this.seats.length >= this.maxPlayers) throw new Error("Room is full");
    const seat: Seat = {
      id,
      name,
      seat: this.nextSeatNumber(),
      connected: true,
      ready: false,
      isHost: this.seats.length === 0,
      isBot: false,
      honor: 0,
      tokens: [],
      houseId: null,
      hand: [],
      played: [],
      committedCard: null,
      alive: true,
      peeks: [],
    };
    this.seats.push(seat);
    this.pushLog(`${name} joined.`);
    return seat;
  }

  removePlayer(id: string) {
    const seat = this.seats.find((s) => s.id === id);
    if (!seat) return;
    if (this.phase === "LOBBY") {
      this.seats = this.seats.filter((s) => s.id !== id);
      if (seat.isHost && this.seats[0]) this.seats[0].isHost = true;
      this.pushLog(`${seat.name} left.`);
    } else {
      seat.connected = false;
      this.pushLog(`${seat.name} disconnected.`);
    }
  }

  reconnectPlayer(id: string, seatNumber: number): boolean {
    const seat = this.seats.find((s) => s.seat === seatNumber && !s.connected);
    if (!seat) return false;
    seat.id = id;
    seat.connected = true;
    this.pushLog(`${seat.name} reconnected.`);
    return true;
  }

  private nextSeatNumber(): number {
    for (let n = 0; n < this.maxPlayers; n++) {
      if (!this.seats.some((s) => s.seat === n)) return n;
    }
    throw new Error("No free seat");
  }

  /** Fill an empty seat with a computer-controlled opponent. Host-only, lobby-only. */
  addBot(hostId: string): Seat {
    const host = this.byId(hostId);
    if (!host?.isHost) throw new Error("Only the host can add bots");
    if (this.phase !== "LOBBY") throw new Error("Game already in progress");
    if (this.seats.length >= this.maxPlayers) throw new Error("Room is full");
    const seatNumber = this.nextSeatNumber();
    const botCount = this.seats.filter((s) => s.isBot).length + 1;
    const seat: Seat = {
      id: `bot:${seatNumber}`,
      name: `Bot ${botCount}`,
      seat: seatNumber,
      connected: true,
      ready: true,
      isHost: false,
      isBot: true,
      honor: 0,
      tokens: [],
      houseId: null,
      hand: [],
      played: [],
      committedCard: null,
      alive: true,
      peeks: [],
    };
    this.seats.push(seat);
    this.pushLog(`${seat.name} joined.`);
    return seat;
  }

  /** Remove a bot seat. Host-only, lobby-only. */
  removeBot(hostId: string, seatNumber: number) {
    const host = this.byId(hostId);
    if (!host?.isHost) throw new Error("Only the host can remove bots");
    if (this.phase !== "LOBBY") throw new Error("Game already in progress");
    const bot = this.seats.find((s) => s.seat === seatNumber && s.isBot);
    if (!bot) return;
    this.seats = this.seats.filter((s) => s !== bot);
    this.pushLog(`${bot.name} left.`);
  }

  /** Session ids of every bot seat, so the room can drive their moves. */
  botIds(): string[] {
    return this.seats.filter((s) => s.isBot).map((s) => s.id);
  }

  byId(id: string): Seat | undefined {
    return this.seats.find((s) => s.id === id);
  }

  setReady(id: string, ready: boolean) {
    const seat = this.byId(id);
    if (!seat || this.phase !== "LOBBY") return;
    seat.ready = ready;
  }

  setName(id: string, name: string) {
    const seat = this.byId(id);
    if (!seat) return;
    seat.name = (name ?? "").slice(0, 20) || seat.name;
  }

  // ── Round lifecycle ────────────────────────────────────────────────────────

  start(id: string) {
    const host = this.byId(id);
    if (!host?.isHost) throw new Error("Only the host can start");
    if (this.phase !== "LOBBY" && this.phase !== "GAME_OVER") {
      throw new Error("Game already started");
    }
    const n = this.seats.length;
    if (n < this.minPlayers || n > this.maxPlayers) {
      throw new Error(`Need ${this.minPlayers}-${this.maxPlayers} players (have ${n})`);
    }
    this.round = 0;
    for (const s of this.seats) {
      s.honor = 0;
      s.tokens = [];
    }
    this.honorBag = buildHonorBag(this.rng);
    this.startRound();
  }

  private startRound() {
    this.round += 1;
    this.played = [];
    this.draftPicks.clear();
    this.winnerSeats = [];
    this.roundResult = null;
    this.discard = [];
    this.revealedSeats.clear();
    this.nightIntro = false;
    this.calledRank = null;
    this.awaitingContinue = false;
    this.stepEndsAt = null;
    this.pending = null;

    const ordered = [...this.seats].sort((a, b) => a.seat - b.seat);
    const seatNums = ordered.map((s) => s.seat);

    this.housePool = buildHousePool(ordered.length);
    const houseAssignment = dealHouses(this.housePool, seatNums, this.rng);
    const draftHands = dealDraftHands(seatNums, this.rng);

    for (const s of ordered) {
      s.houseId = houseAssignment[s.seat];
      s.hand = [];
      s.played = [];
      s.committedCard = null;
      s.alive = true;
      s.peeks = [];
      // stash the draft hand on the seat for convenience
      s._draft = draftHands[s.seat];
    }

    this.phase = "DRAFT";
    this.draftStep = 0;
    this.pushLog(`— Round ${this.round} begins —`);
    this.pushLog("Ninja Draft: choose 1 of your 3 cards.");
  }

  // ── Draft ──────────────────────────────────────────────────────────────────

  draftPick(id: string, cardId: string) {
    if (this.phase !== "DRAFT") throw new Error("Not drafting");
    const seat = this.requireSeat(id);
    const hand = this.draftHand(seat);
    if (!hand.includes(cardId)) throw new Error("Card not in your draft hand");
    if (this.draftPicks.has(seat.seat)) throw new Error("Already picked this step");

    // record the kept card
    seat.hand.push(cardId);
    const remaining = hand.filter((c) => c !== cardId);
    this.draftPicks.set(seat.seat, cardId);
    // move the rest into a buffer to be passed after everyone picks
    seat._draftRemaining = remaining;

    if (this.draftPicks.size < this.seats.length) return;

    if (this.draftStep === 0) {
      // pass remaining 2 to the neighbour on the left
      const ordered = this.ordered();
      for (let i = 0; i < ordered.length; i++) {
        const from = ordered[i];
        const to = ordered[(i + 1) % ordered.length];
        to._draft = from._draftRemaining ?? [];
      }
      this.draftPicks.clear();
      this.draftStep = 1;
      this.pushLog("Cards passed. Choose 1 of your 2 cards; the other is discarded.");
      return;
    }

    // draftStep === 1 -> draft complete; unmatched cards go to the center discard.
    for (const s of this.seats) {
      for (const c of s._draftRemaining ?? []) this.discard.push(c);
    }
    this.finishDraft();
  }

  private draftHand(seat: Seat): string[] {
    return seat._draft ?? [];
  }

  private finishDraft() {
    for (const s of this.seats) {
      delete s._draft;
      delete s._draftRemaining;
    }
    this.phase = "NIGHT";
    this.nightPhaseIndex = 0;
    this.pushLog("The Night falls.");
    this.beginNightPhase();
  }

  // ── The Night ────────────────────────────────────────────────────────────

  private resetNightPhaseState() {
    for (const s of this.seats) s.committedCard = null;
  }

  get currentNightPhase(): NightPhase {
    return NIGHT_PHASES[this.nightPhaseIndex];
  }

  /**
   * Start a Night phase: show its intro card for a beat, then begin calling
   * ranks. {@link tick} moves the intro and each call along on the clock.
   */
  private beginNightPhase() {
    this.resetNightPhaseState();
    this.nightIntro = true;
    this.calledRank = null;
    this.awaitingContinue = false;
    this.stepEndsAt = Date.now() + RULES.NIGHT_PHASE_INTRO_MS;
    this.pushLog(`Phase ${this.nightPhaseIndex + 1}: ${this.currentNightPhase}.`);
  }

  /**
   * Drive the Night's timed call-outs. The room calls this on a short clock;
   * it returns true when the visible state changed so the room rebroadcasts.
   */
  tick(now = Date.now()): boolean {
    if (this.phase !== "NIGHT" || this.pending || this.awaitingContinue) return false;
    if (this.stepEndsAt === null || now < this.stepEndsAt) return false;
    if (this.nightIntro) {
      this.nightIntro = false;
      this.openRank(RULES.MIN_RANK);
      return true;
    }
    // A call's window closed with nobody playing: leave the countdown at zero
    // and hold here until the host waves the table on.
    this.awaitingContinue = true;
    return true;
  }

  /** Open the call for a single rank; once ranks run out, the phase ends. */
  private openRank(rank: number) {
    this.awaitingContinue = false;
    if (rank > RULES.NIGHT_MAX_RANK) {
      this.calledRank = null;
      this.stepEndsAt = null;
      this.advancePhase();
      return;
    }
    this.calledRank = rank;
    this.stepEndsAt = Date.now() + RULES.NIGHT_RANK_WINDOW_MS;
  }

  nightPlay(id: string, cardId: string, targetSeat?: number, targetSeat2?: number) {
    if (this.phase !== "NIGHT") throw new Error("Not the Night");
    if (this.nightIntro || this.calledRank === null) {
      throw new Error("Wait for a card to be called");
    }
    const seat = this.requireSeat(id);
    if (!seat.alive) throw new Error("Fallen ninjas cannot act");
    if (!seat.hand.includes(cardId)) throw new Error("Card not in hand");
    const card = getCard(cardId);
    if (phaseForCard(cardId) !== this.currentNightPhase) {
      throw new Error(`${card.name} cannot be played in the ${this.currentNightPhase} phase`);
    }
    if (card.rank !== this.calledRank) {
      throw new Error(`Only ${this.currentNightPhase} ${this.calledRank} is being called right now`);
    }

    const plan = planForCard(cardId);
    if (plan.targets >= 1) {
      if (targetSeat === undefined) throw new Error(`${card.name} needs a target`);
      if (!this.seatBy(targetSeat)) throw new Error("Invalid target");
    }
    if (plan.targets >= 2) {
      if (targetSeat2 === undefined) throw new Error(`${card.name} needs a second target`);
      if (targetSeat2 === targetSeat) throw new Error("Choose two different players");
      if (!this.seatBy(targetSeat2)) throw new Error("Invalid second target");
    }

    seat.hand = seat.hand.filter((c) => c !== cardId);
    seat.played.push(cardId);
    seat.committedCard = cardId;
    const played: PlayedCard = {
      seat: seat.seat,
      cardId,
      cardName: card.name,
      targetSeat: targetSeat ?? null,
      targetSeat2: targetSeat2 ?? null,
    };
    this.played.push(played);
    this.pushLog(
      `${seat.name} plays ${card.name}${targetSeat !== undefined ? ` on ${this.seatName(targetSeat)}` : ""}.`,
    );

    // Resolve this card at once, then move straight on to the next rank.
    this.applyEffect(seat, card, played);
    if (this.pending) return; // a decision parks the walk; the rank opens on answer
    this.openRank(this.calledRank + 1);
  }

  private advancePhase() {
    this.nightPhaseIndex += 1;
    if (this.nightPhaseIndex < NIGHT_PHASES.length) {
      this.beginNightPhase();
    } else {
      this.beginReveal();
    }
  }

  /**
   * The host waves the table past a call whose window closed with no play. The
   * countdown sits at zero until this arrives.
   */
  nightContinue(id: string) {
    if (this.phase !== "NIGHT") throw new Error("Not the Night");
    if (!this.awaitingContinue || this.calledRank === null) {
      throw new Error("Nothing to continue");
    }
    const seat = this.requireSeat(id);
    if (!seat.isHost) throw new Error("Only the host can move on");
    this.openRank(this.calledRank + 1);
  }

  /** Answer the decision the given seat is currently parked on. */
  answerPrompt(id: string, value: string) {
    const seat = this.requireSeat(id);
    const pending = this.pending;
    if (!pending || pending.seat !== seat.seat) throw new Error("Nothing to decide right now");
    this.pending = null;
    const resume = pending.resume;
    resume(value);
    if (this.pending) return; // a follow-up decision is required
    // A resolved play is what raised this prompt: finish the call and move on.
    if (this.phase === "NIGHT" && !this.nightIntro && this.calledRank !== null) {
      this.openRank(this.calledRank + 1);
    }
  }

  /** Park the walk on a decision for one seat. */
  private ask(seat: Seat, prompt: PendingPrompt, resume: (value: string) => void) {
    this.pending = { seat: seat.seat, prompt, resume };
  }

  /** Ask a simple yes/no and run `onYes` when the player accepts. */
  private confirm(
    seat: Seat,
    promptId: string,
    title: string,
    detail: string,
    yes: string,
    no: string,
    onYes: () => void,
  ) {
    this.ask(
      seat,
      {
        id: promptId,
        title,
        detail,
        options: [
          { value: "yes", label: yes },
          { value: "no", label: no },
        ],
      },
      (value) => {
        if (value === "yes") onYes();
      },
    );
  }

  private applyEffect(actor: Seat, card: CardDef, play: PlayedCard) {
    const target = this.seatBy(play.targetSeat ?? undefined);
    const target2 = this.seatBy(play.targetSeat2 ?? undefined);
    switch (card.category) {
      case "SPY":
        if (target) actor.peeks.push(this.makePeek(actor, target, card.name, target.houseId!));
        break;
      case "MYSTIC":
        if (target) {
          // The target chooses which Ninja card in their hand to show the
          // Mystic; the reveal lands once they answer.
          const hand = [...target.hand];
          if (hand.length === 0) {
            actor.peeks.push(this.makePeek(actor, target, card.name, target.houseId!));
          } else {
            this.ask(
              target,
              {
                id: `mystic:${this.round}:${actor.seat}:${target.seat}`,
                title: `${actor.name}'s Mystic studies you`,
                detail: "Choose a Ninja card in your hand to reveal to them.",
                options: hand.map((cardId) => ({
                  value: cardId,
                  label: getCard(cardId).name,
                  cardId,
                })),
              },
              (value) => {
                const shown = target.hand.includes(value) ? value : hand[0];
                actor.peeks.push(this.makePeek(actor, target, card.name, target.houseId!, shown));
              },
            );
          }
        }
        break;
      case "BLIND_ASSASSIN":
        if (target) this.kill(target, actor);
        break;
      case "SHINOBI": {
        // Look at the target's House, then choose whether to kill them.
        if (!target) break;
        actor.peeks.push(this.makePeek(actor, target, card.name, target.houseId!));
        this.confirm(
          actor,
          `shinobi:${this.round}:${actor.seat}`,
          `Shinobi — kill ${target.name}?`,
          `${target.name} is ${this.describeHouse(target)}. You may choose to kill them.`,
          `Kill ${target.name}`,
          "Spare them",
          () => this.kill(target, actor),
        );
        break;
      }
      case "TRICKSTER":
        this.applyTrickster(actor, card, target, target2);
        break;
      default:
        break;
    }
  }

  /** Resolve one of the six Tricksters by its printed rank (1 first). */
  private applyTrickster(actor: Seat, card: CardDef, target?: Seat, target2?: Seat) {
    switch (card.rank) {
      case 1: {
        // Shapeshifter — look at two Houses, may secretly swap them.
        if (!target || !target2 || target.seat === target2.seat) {
          this.pushLog(`${actor.name}'s Shapeshifter fizzles.`);
          return;
        }
        actor.peeks.push(this.makePeek(actor, target, card.name, target.houseId!));
        actor.peeks.push(this.makePeek(actor, target2, card.name, target2.houseId!));
        this.pushLog(`${actor.name} studies the Houses of ${target.name} and ${target2.name}.`);
        this.confirm(
          actor,
          `shapeshifter:${this.round}:${actor.seat}`,
          "Shapeshifter — swap these Houses?",
          `${target.name} is ${this.describeHouse(target)}, ${target2.name} is ${this.describeHouse(target2)}.`,
          "Swap them",
          "Leave them",
          () => {
            const tmp = target.houseId;
            target.houseId = target2.houseId;
            target2.houseId = tmp;
            this.pushLog(`${actor.name} secretly swaps their House cards.`);
          },
        );
        return;
      }
      case 2: {
        // Grave Digger — look at two discarded cards and keep one.
        if (this.discard.length === 0) {
          this.pushLog(`${actor.name}'s Grave Digger finds the graveyard empty.`);
          return;
        }
        const options = [...this.discard]
          .sort(() => this.rng() - 0.5)
          .slice(0, 2)
          .map((id) => ({ value: id, label: getCard(id).name, cardId: id }));
        this.ask(
          actor,
          {
            id: `gravedigger:${this.round}:${actor.seat}`,
            title: "Grave Digger — recover a discarded card",
            detail: "Look at two buried cards and pick one to add to your hand.",
            options,
          },
          (value) => {
            if (!this.discard.includes(value)) return;
            this.discard = this.discard.filter((c) => c !== value);
            actor.hand.push(value);
            this.pushLog(`${actor.name} digs up ${getCard(value).name} from the dead pile.`);
          },
        );
        return;
      }
      case 3: {
        // Troublemaker — look at a House, may expose it.
        if (!target) return;
        actor.peeks.push(this.makePeek(actor, target, card.name, target.houseId!));
        this.pushLog(`${actor.name} studies ${target.name}.`);
        this.confirm(
          actor,
          `troublemaker:${this.round}:${actor.seat}`,
          `Troublemaker — reveal ${target.name}'s House?`,
          `${target.name} is ${this.describeHouse(target)}.`,
          "Reveal it",
          "Keep it secret",
          () => {
            this.revealedSeats.add(target.seat);
            this.pushLog(`${actor.name} exposes ${target.name}'s House!`);
          },
        );
        return;
      }
      case 4: {
        // Spirit Merchant — look at a House or a token, then may steal Honor.
        if (!target) return;
        this.pushLog(`${actor.name} weighs ${target.name}'s fortunes.`);
        this.ask(
          actor,
          {
            id: `spiritmerchant:${this.round}:${actor.seat}`,
            title: "Spirit Merchant — what do you look at?",
            detail: `Choose what to inspect on ${target.name}.`,
            options: [
              { value: "house", label: "Their House card" },
              { value: "token", label: "One of their Honor tokens" },
            ],
          },
          (value) => {
            if (value === "token") {
              const token = target.tokens.length ? target.tokens[target.tokens.length - 1] : null;
              actor.peeks.push(this.makeTokenPeek(actor, target, card.name, token));
            } else {
              actor.peeks.push(this.makePeek(actor, target, card.name, target.houseId!));
            }
            this.confirm(
              actor,
              `spiritmerchant-take:${this.round}:${actor.seat}`,
              `Spirit Merchant — take 1 Honor from ${target.name}?`,
              "This only works if they hold more Honor than you.",
              "Take one",
              "Take nothing",
              () => this.takeHonor(actor, target),
            );
          },
        );
        return;
      }
      case 5: {
        // Thief — reveal your House, may steal Honor from a richer player.
        this.revealedSeats.add(actor.seat);
        this.pushLog(`${actor.name} reveals their House and plays the Thief.`);
        if (!target) return;
        this.confirm(
          actor,
          `thief:${this.round}:${actor.seat}`,
          `Thief — take 1 Honor from ${target.name}?`,
          "This only works if they hold more Honor than you.",
          "Take one",
          "Take nothing",
          () => this.takeHonor(actor, target),
        );
        return;
      }
      case 6: {
        // Judge — reveal your House, then kill (reactions cannot save the target).
        this.revealedSeats.add(actor.seat);
        this.pushLog(`${actor.name} reveals their House and passes judgment.`);
        if (target) this.kill(target, actor, true);
        return;
      }
      default:
        return;
    }
  }

  /** Public-safe description of a seat's House, for private prompt text. */
  private describeHouse(seat: Seat): string {
    const def = seat.houseId ? this.houseDef(seat.houseId) : undefined;
    if (!def) return "an unknown House";
    return def.house === "RONIN" ? "the Ronin" : `${def.house} ${def.rank}`;
  }

  private makeTokenPeek(
    actor: Seat,
    target: Seat,
    source: string,
    token: number | null,
  ): PeekRecord {
    void actor;
    return {
      round: this.round,
      source,
      targetSeat: target.seat,
      house: null,
      houseRank: null,
      tokenValue: token,
    };
  }

  /** Take one Honor token from a player who has more Honor than the actor. */
  private takeHonor(actor: Seat, target: Seat) {
    if (target.seat === actor.seat) return;
    if (target.honor <= actor.honor) {
      this.pushLog(`${target.name} has no more Honor than ${actor.name}; nothing is taken.`);
      return;
    }
    const token = target.tokens.pop();
    if (token === undefined) return;
    target.honor -= token;
    actor.tokens.push(token);
    actor.honor += token;
    this.pushLog(`${actor.name} takes an Honor token from ${target.name}.`);
  }

  private makePeek(
    actor: Seat,
    target: Seat,
    source: string,
    houseId: string,
    cardId?: string,
  ): PeekRecord {
    const houseDef = this.houseDef(houseId);
    return {
      round: this.round,
      source,
      targetSeat: target.seat,
      house: houseDef?.house ?? null,
      houseRank: houseDef?.rank ?? null,
      cardName: cardId ? getCard(cardId).name : undefined,
    };
  }

  private kill(target: Seat, by: Seat, ignoreReactions = false) {
    if (!target.alive) return;
    if (!ignoreReactions) {
      // Mirror Monk reflects the strike back onto a still-living attacker.
      if (
        target.hand.includes("special-mirror-monk") &&
        by.alive &&
        by.seat !== target.seat
      ) {
        target.hand = target.hand.filter((c) => c !== "special-mirror-monk");
        this.pushLog(`${target.name} reveals the Mirror Monk — the strike rebounds!`);
        by.alive = false;
        this.pushLog(`${by.name} is struck down by their own blade.`);
        return;
      }
      // Martyr still dies, but claims an Honor token.
      if (target.hand.includes("special-martyr")) {
        target.hand = target.hand.filter((c) => c !== "special-martyr");
        const token = this.honorBag.pop() ?? 2;
        target.tokens.push(token);
        target.honor += token;
        this.pushLog(`${target.name} reveals the Martyr and claims an Honor token.`);
      }
    }
    target.alive = false;
    this.pushLog(`${target.name} was struck down by ${by.name}.`);
  }

  private beginReveal() {
    this.phase = "REVEAL";
    this.pushLog("— The House Reveal —");
    for (const s of this.seats) {
      const def = s.houseId ? this.houseDef(s.houseId) : undefined;
      this.pushLog(`${s.name} was ${def ? def.house : "?"}${def ? ` ${def.rank}` : ""}.`);
    }
    this.score();
  }

  private score() {
    const alive: AlivePlayer[] = this.seats
      .filter((s) => s.alive)
      .map((s) => {
        const def = this.houseDef(s.houseId!);
        return { seat: s.seat, house: (def?.house ?? "RONIN") as House, rank: def?.rank ?? 0 };
      });

    const result = scoreRound(alive);
    let winningHouse = result.winningHouse;
    let tie = result.tie;

    // A living Mastermind overrides the Reveal: its House wins the round.
    const mastermind = this.seats.find(
      (s) => s.alive && s.hand.includes("special-mastermind"),
    );
    if (mastermind) {
      const def = mastermind.houseId ? this.houseDef(mastermind.houseId) : undefined;
      mastermind.hand = mastermind.hand.filter((c) => c !== "special-mastermind");
      tie = false;
      if (def?.house === "RONIN" || !def) {
        winningHouse = null;
        this.pushLog(`${mastermind.name} reveals the Mastermind — no House wins this round.`);
      } else {
        winningHouse = def.house;
        this.pushLog(`${mastermind.name} reveals the Mastermind — House ${def.house} takes the round!`);
      }
    }

    const awarded = new Set<number>();
    if (winningHouse !== null) {
      for (const s of this.seats) {
        if (this.houseDef(s.houseId!)?.house === winningHouse) {
          this.awardHonor(s);
          awarded.add(s.seat);
        }
      }
    } else if (tie) {
      this.pushLog("The Houses are deadlocked — every survivor draws one Honor token.");
      for (const s of this.seats) {
        if (s.alive) {
          this.awardHonor(s);
          awarded.add(s.seat);
        }
      }
    }

    // The Ronin earns for surviving, independent of any House win.
    if (result.roninSurvives) {
      for (const s of this.seats) {
        const def = this.houseDef(s.houseId!);
        if (def?.house === "RONIN" && s.alive && !awarded.has(s.seat)) {
          this.awardHonor(s);
          awarded.add(s.seat);
        }
      }
    }

    this.roundResult = {
      winningHouse,
      tie,
      roninSurvives: result.roninSurvives,
      honoredSeats: [...awarded],
    };

    const totals = Object.fromEntries(this.seats.map((s) => [s.seat, s.honor]));
    this.winnerSeats = determineWinner(totals);

    if (this.winnerSeats.length > 0) {
      this.phase = "GAME_OVER";
      const names = this.winnerSeats
        .map((seat) => this.seatName(seat))
        .join(" & ");
      this.pushLog(`🏆 Victory! ${names} reached ${RULES.HONOR_TO_WIN}+ Honor.`);
    } else {
      this.phase = "END";
      this.pushLog("Round over. Ready the next round.");
    }
  }

  nextRound(id: string) {
    const host = this.byId(id);
    if (!host?.isHost) throw new Error("Only the host can continue");
    if (this.phase !== "END") return;
    this.startRound();
  }

  private awardHonor(seat: Seat) {
    const token = this.honorBag.pop() ?? 2;
    seat.tokens.push(token);
    seat.honor += token;
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  private ordered(): Seat[] {
    return [...this.seats].sort((a, b) => a.seat - b.seat);
  }

  private seatBy(seat?: number): Seat | undefined {
    if (seat === undefined) return undefined;
    return this.seats.find((s) => s.seat === seat);
  }

  private requireSeat(id: string): Seat {
    const seat = this.byId(id);
    if (!seat) throw new Error("You are not in this game");
    return seat;
  }

  private houseDef(houseId: string): HouseDef | undefined {
    return this.housePool.find((h) => h.id === houseId);
  }

  private seatName(seatNumber: number | undefined): string {
    if (seatNumber === undefined) return "?";
    return this.seats.find((s) => s.seat === seatNumber)?.name ?? `Seat ${seatNumber}`;
  }

  private pushLog(text: string) {
    this.log.push(text);
    if (this.log.length > 60) this.log.shift();
  }

  // ── Views ────────────────────────────────────────────────────────────────

  publicState(): PublicState {
    const hostSeat = this.seats.find((s) => s.isHost)?.seat ?? null;
    return {
      roomCode: this.roomCode,
      phase: this.phase,
      round: this.round,
      hostSeat,
      minPlayers: this.minPlayers,
      maxPlayers: this.maxPlayers,
      players: this.ordered().map((s) => {
        const revealed =
          this.phase === "REVEAL" ||
          this.phase === "END" ||
          this.phase === "GAME_OVER" ||
          this.revealedSeats.has(s.seat);
        const def = s.houseId ? this.houseDef(s.houseId) : undefined;
        return {
          seat: s.seat,
          name: s.name,
          connected: s.connected,
          ready: s.ready,
          isHost: s.isHost,
          isBot: s.isBot,
          alive: s.alive,
          revealedHouse: revealed && def ? def.house : null,
          revealedHouseId: revealed && def ? def.id : null,
          // Honor is secret until the game ends; each player knows their own
          // total through their private view. Others only see whether a player
          // is holding any Honor token at all.
          honor: this.phase === "GAME_OVER" ? s.honor : null,
          hasHonor: s.tokens.length > 0,
          hasActed: !!s.committedCard,
        };
      }),
      nightPhase: this.phase === "NIGHT" ? this.currentNightPhase : null,
      nightPhaseIndex: this.nightPhaseIndex,
      nightPhaseCount: NIGHT_PHASES.length,
      nightIntro: this.phase === "NIGHT" && this.nightIntro,
      calledRank: this.phase === "NIGHT" ? this.calledRank : null,
      nightAwaitingContinue: this.phase === "NIGHT" && this.awaitingContinue,
      draftStep: this.draftStep,
      played: this.played,
      log: this.log,
      deadline: this.phase === "NIGHT" ? this.stepEndsAt : null,
      winnerSeats: this.winnerSeats,
      roundResult: this.roundResult,
    };
  }

  privateStateOf(id: string): PrivateState {
    const seat = this.requireSeat(id);
    const def = seat.houseId ? this.houseDef(seat.houseId) : undefined;
    // The card this player already locked in for the current draft step, if any.
    const draftPick = this.phase === "DRAFT" ? (this.draftPicks.get(seat.seat) ?? null) : null;
    const called = this.calledRank;
    // The called rank stays playable even after its window closes and the walk
    // is parked waiting for the host — time being up doesn't lock the card out.
    const rankOpen =
      this.phase === "NIGHT" && !this.nightIntro && !this.pending && called !== null;
    // Only the card at the called rank may be played this call.
    const legalCards =
      this.phase === "DRAFT"
        ? draftPick
          ? [] // already picked this step — nothing else is playable
          : this.draftHand(seat)
        : rankOpen
          ? seat.hand.filter(
              (c) => phaseForCard(c) === this.currentNightPhase && getCard(c).rank === called,
            )
          : [];

    const needsTarget = legalCards.some((c) => planForCard(c).targets > 0);

    // During the Draft, `hand` holds the cards kept so far (so a picked card
    // visibly lands in the hand); `draftHand` holds the cards still on offer.
    const draftChoices =
      this.phase === "DRAFT" ? this.draftHand(seat).filter((c) => c !== draftPick) : [];

    return {
      seat: seat.seat,
      houseId: seat.houseId,
      house: def?.house ?? null,
      houseRank: def?.rank ?? null,
      hand: seat.hand,
      draftHand: draftChoices,
      draftPick,
      committedCard: seat.committedCard,
      tokens: seat.tokens,
      totalHonor: seat.honor,
      peeks: seat.peeks,
      legalCards,
      needsTarget,
      pending: this.pending && this.pending.seat === seat.seat ? this.pending.prompt : null,
      mustAct: rankOpen && seat.alive && legalCards.length > 0,
    };
  }

  // Expose a full snapshot helper for the room to broadcast.
  snapshot() {
    return {
      public: this.publicState(),
      private: (id: string) => this.privateStateOf(id),
    };
  }
}

/** Map a card id to its Night phase (or null for special cards). */
export function phaseForCard(cardId: string): NightPhase | null {
  const card = getCard(cardId);
  return card.category === "SPECIAL" ? null : card.category;
}
