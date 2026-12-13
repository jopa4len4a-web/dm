// Standalone, non-monetary Durak engine.
// This module is intentionally isolated from the main app's balance/payment code.

export const SUITS = ["♠", "♥", "♦", "♣"];
export const RANKS = ["6", "7", "8", "9", "10", "J", "Q", "K", "A"];
const RANK_VALUE = Object.fromEntries(RANKS.map((r, i) => [r, i]));

const clone = (value) => structuredClone(value);
const cardKey = (card) => card.id;

export function createDeck() {
  return SUITS.flatMap((suit) =>
    RANKS.map((rank, index) => ({
      id: `${suit}-${rank}`,
      suit,
      rank,
      value: index,
      isTrump: false,
    }))
  );
}

function shuffle(items, random = Math.random) {
  const deck = [...items];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function nextSeat(seat, count) {
  return (seat + 1) % count;
}

function activeSeats(game) {
  return game.players
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => !p.out)
    .map(({ i }) => i);
}

function nextActiveSeat(game, from) {
  let seat = from;
  for (let i = 0; i < game.players.length; i++) {
    seat = nextSeat(seat, game.players.length);
    if (!game.players[seat].out) return seat;
  }
  return from;
}

function sortHand(hand, trumpSuit) {
  const suitOrder = [...SUITS.filter((s) => s !== trumpSuit), trumpSuit];
  return hand.sort((a, b) =>
    suitOrder.indexOf(a.suit) - suitOrder.indexOf(b.suit) ||
    a.value - b.value
  );
}

function canBeat(attack, defense, trumpSuit) {
  if (attack.suit === defense.suit) return defense.value > attack.value;
  return defense.suit === trumpSuit && attack.suit !== trumpSuit;
}

function tableRanks(table) {
  const ranks = new Set();
  for (const pair of table) {
    ranks.add(pair.attack.rank);
    if (pair.defense) ranks.add(pair.defense.rank);
  }
  return ranks;
}

function finishIfNeeded(game) {
  if (game.deck.length === 0) {
    for (const player of game.players) {
      if (!player.out && player.hand.length === 0) player.out = true;
    }
  }
  const remaining = activeSeats(game);
  if (game.deck.length === 0 && remaining.length <= 1) {
    game.status = "finished";
    game.loser = remaining.length ? remaining[0] : null;
    game.winner = remaining.length ? null : game.lastSuccessfulDefender;
  }
}

function refillHands(game, attacker) {
  // Draw order starts with the attacker and proceeds clockwise, defender last.
  const order = [];
  let seat = attacker;
  for (let i = 0; i < game.players.length; i++) {
    if (!game.players[seat].out) order.push(seat);
    seat = nextSeat(seat, game.players.length);
  }
  for (const i of order) {
    while (game.players[i].hand.length < 6 && game.deck.length) {
      game.players[i].hand.push(game.deck.pop());
    }
    sortHand(game.players[i].hand, game.trumpSuit);
  }
}

function startNextBout(game, nextAttacker) {
  game.table = [];
  game.passed = [];
  game.attacker = nextAttacker;
  game.defender = nextActiveSeat(game, nextAttacker);
  game.turn = nextAttacker;
  game.phase = "attack";
  game.transferCount = 0;
  finishIfNeeded(game);
}

export function createGame({ names = ["Игрок 1", "Игрок 2"], mode = "throw-in", random = Math.random } = {}) {
  if (names.length < 2 || names.length > 6) {
    throw new Error("В игре должно быть от 2 до 6 игроков.");
  }
  if (!["throw-in", "transfer"].includes(mode)) {
    throw new Error("Неизвестный режим игры.");
  }

  const deck = shuffle(createDeck(), random);
  const trumpCard = deck[deck.length - 1];
  const trumpSuit = trumpCard.suit;
  const players = names.map((name) => ({
    name,
    hand: [],
    out: false,
  }));

  for (let round = 0; round < 6; round++) {
    for (const player of players) player.hand.push(deck.pop());
  }
  for (const player of players) sortHand(player.hand, trumpSuit);

  const lowestTrump = players
    .map((p, i) => ({
      seat: i,
      card: p.hand.filter((c) => c.suit === trumpSuit).sort((a, b) => a.value - b.value)[0],
    }))
    .filter((x) => x.card)
    .sort((a, b) => a.card.value - b.card.value)[0];

  const firstAttacker = lowestTrump?.seat ?? 0;
  const game = {
    status: "playing",
    mode,
    players,
    deck,
    trumpSuit,
    trumpCard,
    attacker: firstAttacker,
    defender: nextSeat(firstAttacker, players.length),
    turn: firstAttacker,
    phase: "attack",
    table: [],
    passed: [],
    transferCount: 0,
    lastSuccessfulDefender: null,
    winner: null,
    loser: null,
    message: "Ход атакующего",
  };
  return game;
}

function requireTurn(game, seat) {
  if (game.status !== "playing") throw new Error("Игра уже завершена.");
  if (game.turn !== seat) throw new Error("Сейчас ход другого игрока.");
  if (game.players[seat]?.out) throw new Error("Игрок уже вышел из игры.");
}

export function attack(gameState, seat, cardId) {
  const game = clone(gameState);
  requireTurn(game, seat);
  if (game.phase !== "attack" || seat === game.defender) {
    throw new Error("Сейчас нельзя атаковать.");
  }
  const hand = game.players[seat].hand;
  const index = hand.findIndex((c) => cardKey(c) === cardId);
  if (index < 0) throw new Error("Этой карты нет в руке.");

  const card = hand[index];
  if (game.table.length) {
    if (!tableRanks(game.table).has(card.rank)) {
      throw new Error("Можно подкидывать только карты уже имеющихся на столе достоинств.");
    }
    const defenderStartCount = game.defenderStartCount ?? game.players[game.defender].hand.length;
    if (game.table.length >= 6 || game.table.length >= defenderStartCount) {
      throw new Error("Больше карт подкинуть нельзя.");
    }
  } else {
    game.defenderStartCount = game.players[game.defender].hand.length;
  }

  hand.splice(index, 1);
  game.table.push({ attack: card, defense: null, attacker: seat });
  game.phase = "defend";
  game.turn = game.defender;
  game.passed = [];
  game.message = "Защищайтесь или берите карты";
  return game;
}

export function defend(gameState, seat, cardId, pairIndex) {
  const game = clone(gameState);
  requireTurn(game, seat);
  if (seat !== game.defender || game.phase !== "defend") {
    throw new Error("Сейчас нельзя отбиваться.");
  }
  const pair = game.table[pairIndex];
  if (!pair || pair.defense) throw new Error("Эту карту уже побили или её нет.");
  const hand = game.players[seat].hand;
  const index = hand.findIndex((c) => cardKey(c) === cardId);
  if (index < 0) throw new Error("Этой карты нет в руке.");
  const card = hand[index];
  if (!canBeat(pair.attack, card, game.trumpSuit)) {
    throw new Error("Эта карта не может побить атакующую.");
  }
  hand.splice(index, 1);
  pair.defense = card;
  game.phase = "attack";
  game.turn = game.attacker;
  game.message = "Карту побили. Можно подкинуть или завершить атаку.";
  return game;
}

export function transfer(gameState, seat, cardId) {
  const game = clone(gameState);
  requireTurn(game, seat);
  if (game.mode !== "transfer" || seat !== game.defender || game.phase !== "defend") {
    throw new Error("Перевод сейчас недоступен.");
  }
  if (game.table.some((p) => p.defense)) {
    throw new Error("Перевод возможен только до первого отбоя.");
  }
  const hand = game.players[seat].hand;
  const index = hand.findIndex((c) => c.id === cardId);
  if (index < 0) throw new Error("Этой карты нет в руке.");
  const card = hand[index];
  if (card.rank !== game.table[0].attack.rank) {
    throw new Error("Для перевода нужна карта того же достоинства.");
  }
  const nextDefender = nextActiveSeat(game, seat);
  if (nextDefender === game.attacker || game.players[nextDefender].hand.length < game.table.length + 1) {
    throw new Error("Следующему игроку не хватит карт для перевода.");
  }
  hand.splice(index, 1);
  game.table.push({ attack: card, defense: null, attacker: seat });
  game.defender = nextDefender;
  game.turn = nextDefender;
  game.transferCount++;
  game.message = "Атака переведена следующему игроку";
  return game;
}

export function take(gameState, seat) {
  const game = clone(gameState);
  requireTurn(game, seat);
  if (seat !== game.defender || game.phase !== "defend") {
    throw new Error("Сейчас нельзя брать карты.");
  }
  for (const pair of game.table) {
    game.players[seat].hand.push(pair.attack);
    if (pair.defense) game.players[seat].hand.push(pair.defense);
  }
  sortHand(game.players[seat].hand, game.trumpSuit);
  const nextAttacker = nextActiveSeat(game, seat);
  refillHands(game, game.attacker);
  game.lastSuccessfulDefender = null;
  startNextBout(game, nextAttacker);
  game.message = "Защитник забрал карты. Ход следующего игрока.";
  return game;
}

export function pass(gameState, seat) {
  const game = clone(gameState);
  requireTurn(game, seat);
  if (seat === game.defender || game.phase !== "attack") {
    throw new Error("Защитник не может пасовать во время отбоя.");
  }
  if (!game.table.length) throw new Error("Нечего пропускать.");
  if (!game.passed.includes(seat)) game.passed.push(seat);

  const attackers = activeSeats(game).filter((i) => i !== game.defender);
  const allPassed = attackers.every((i) => game.passed.includes(i));
  const allBeaten = game.table.every((p) => p.defense);

  if (allPassed && allBeaten) {
    const nextAttacker = nextActiveSeat(game, game.defender);
    game.lastSuccessfulDefender = game.defender;
    refillHands(game, game.attacker);
    startNextBout(game, nextAttacker);
    game.message = "Отбой. Защищавшийся начинает следующую атаку.";
    return game;
  }

  game.turn = nextActiveSeat(game, seat);
  while (game.turn === game.defender || game.players[game.turn].out || game.passed.includes(game.turn)) {
    game.turn = nextActiveSeat(game, game.turn);
  }
  game.message = "Игрок пропустил ход";
  return game;
}

export function getLegalActions(game, seat) {
  if (game.status !== "playing" || game.turn !== seat) return [];
  const hand = game.players[seat].hand;
  if (seat === game.defender && game.phase === "defend") {
    const pairIndex = game.table.findIndex((p) => !p.defense);
    const pair = game.table[pairIndex];
    const actions = hand.filter((c) => canBeat(pair.attack, c, game.trumpSuit))
      .map((c) => ({ type: "defend", cardId: c.id, pairIndex }));
    actions.push({ type: "take" });
    if (game.mode === "transfer" && !game.table.some((p) => p.defense)) {
      hand.filter((c) => c.rank === game.table[0].attack.rank)
        .forEach((c) => actions.push({ type: "transfer", cardId: c.id }));
    }
    return actions;
  }
  if (game.phase === "attack" && seat !== game.defender) {
    const legal = hand.filter((c) =>
      !game.table.length || tableRanks(game.table).has(c.rank)
    ).map((c) => ({ type: "attack", cardId: c.id }));
    if (game.table.length) legal.push({ type: "pass" });
    return legal;
  }
  return [];
}
