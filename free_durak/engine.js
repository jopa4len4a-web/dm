// Standalone free-play Durak rules engine. No account, balance or payment integration.
export const SUITS = ["♠", "♥", "♦", "♣"];
export const RANKS = ["6", "7", "8", "9", "10", "J", "Q", "K", "A"];
const VALUE = Object.fromEntries(RANKS.map((rank, i) => [rank, i]));
const clone = (value) => structuredClone(value);
const nextIndex = (i, n) => (i + 1) % n;

export function createDeck() {
  return SUITS.flatMap((suit) => RANKS.map((rank, value) => ({
    id: suit + "-" + rank, suit, rank, value
  })));
}
function shuffle(deck, random) {
  const out = [...deck];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
function sortHand(hand, trump) {
  const order = [...SUITS.filter(s => s !== trump), trump];
  hand.sort((a, b) => order.indexOf(a.suit) - order.indexOf(b.suit) || a.value - b.value);
}
function isActive(game, seat) {
  return Boolean(game.players[seat] && !game.players[seat].out);
}
function activeSeats(game) {
  return game.players.map((_, i) => i).filter(i => isActive(game, i));
}
function nextActive(game, from, excluded = []) {
  for (let step = 1; step <= game.players.length; step++) {
    const i = (from + step) % game.players.length;
    if (isActive(game, i) && !excluded.includes(i)) return i;
  }
  return null;
}
function ranksOnTable(table) {
  const ranks = new Set();
  for (const pair of table) {
    ranks.add(pair.attack.rank);
    if (pair.defense) ranks.add(pair.defense.rank);
  }
  return ranks;
}
function beats(attack, defense, trump) {
  if (attack.suit === defense.suit) return defense.value > attack.value;
  return defense.suit !== attack.suit && defense.suit === trump && attack.suit !== trump;
}
function assertTurn(game, seat) {
  if (game.status !== "playing") throw new Error("Партия уже завершена.");
  if (!isActive(game, seat)) throw new Error("Игрок уже вышел из партии.");
  if (game.turn !== seat) throw new Error("Сейчас ход другого игрока.");
}
function finishCheck(game) {
  if (game.deck.length) return;
  for (let i = 0; i < game.players.length; i++) {
    if (!game.players[i].hand.length) game.players[i].out = true;
  }
  const active = activeSeats(game);
  if (active.length <= 1) {
    game.status = "finished";
    game.loser = active.length ? active[0] : null;
    game.result = active.length ? "durak" : "draw";
    game.turn = null;
  }
}
function drawToSix(game, firstSeat, defenderSeat) {
  const order = [];
  let seat = firstSeat;
  for (let step = 0; step < game.players.length; step++) {
    if (seat !== defenderSeat && isActive(game, seat)) order.push(seat);
    seat = (seat + 1) % game.players.length;
  }
  if (isActive(game, defenderSeat)) order.push(defenderSeat);
  for (const i of order) {
    while (game.players[i].hand.length < 6 && game.deck.length) {
      game.players[i].hand.push(game.deck.pop());
    }
    sortHand(game.players[i].hand, game.trumpSuit);
  }
}
function finishBout(game, took) {
  const oldAttacker = game.attacker;
  const oldDefender = game.defender;
  if (took) {
    const hand = game.players[oldDefender].hand;
    for (const pair of game.table) {
      hand.push(pair.attack);
      if (pair.defense) hand.push(pair.defense);
    }
    sortHand(hand, game.trumpSuit);
  }
  if (!took) {
    game.discard.push(...game.table.flatMap(p => p.defense ? [p.attack, p.defense] : [p.attack]));
  }
  game.table = [];
  game.passed = [];
  drawToSix(game, oldAttacker, oldDefender);
  finishCheck(game);
  if (game.status === "finished") return;
  const nextAttacker = took || !isActive(game, oldDefender)
    ? nextActive(game, oldDefender)
    : oldDefender;
  if (nextAttacker === null || !isActive(game, nextAttacker)) {
    game.status = "finished";
    game.result = "draw";
    game.loser = null;
    game.turn = null;
    return;
  }
  game.attacker = nextAttacker;
  game.defender = nextActive(game, nextAttacker);
  if (game.defender === null) {
    game.status = "finished";
    game.result = "durak";
    game.loser = nextAttacker;
    game.turn = null;
    return;
  }
  game.defenderStartCount = game.players[game.defender].hand.length;
  game.boutNumber += 1;
  game.phase = "attack";
  game.turn = nextAttacker;
  game.message = took ? "Защитник взял карты. Ход следующего игрока." : "Отбой. Защищавшийся начинает.";
}
function nextThrower(game, from) {
  return nextActive(game, from, [game.defender, ...game.passed]);
}
function beginThrowIn(game, afterSeat, includeSeat = false) {
  game.phase = "throw-in";
  const next = includeSeat && isActive(game, afterSeat) &&
    afterSeat !== game.defender && !game.passed.includes(afterSeat)
    ? afterSeat
    : nextThrower(game, afterSeat);
  if (next === null) {
    if (game.table.every(p => p.defense)) finishBout(game, false);
    else {
      game.phase = "defend";
      game.turn = game.defender;
    }
  } else {
    game.turn = next;
  }
}

export function createGame({
  names = ["Игрок 1", "Игрок 2"],
  mode = "throw-in",
  random = Math.random,
  rules = {}
} = {}) {
  if (!Array.isArray(names) || names.length < 2 || names.length > 5) {
    throw new Error("Для колоды в 36 карт нужно от 2 до 5 игроков.");
  }
  if (new Set(names).size !== names.length) throw new Error("Имена игроков должны отличаться.");
  if (!["throw-in", "transfer"].includes(mode)) throw new Error("Неизвестный режим.");
  const shuffled = shuffle(createDeck(), random);
  const trumpCard = shuffled[0];
  // The face-up trump is kept at the bottom and is drawn last.
  const deck = [...shuffled.slice(1).reverse()];
  const players = names.map(name => ({ name, hand: [], out: false }));
  for (let round = 0; round < 6; round++) {
    for (const player of players) player.hand.push(deck.pop());
  }
  deck.unshift(trumpCard);
  for (const player of players) sortHand(player.hand, trumpCard.suit);
  const first = players.map((p, seat) => ({
    seat,
    lowest: Math.min(...p.hand.filter(c => c.suit === trumpCard.suit).map(c => c.value))
  })).filter(x => Number.isFinite(x.lowest)).sort((a,b) => a.lowest-b.lowest)[0]?.seat ?? 0;
  const defender = nextIndex(first, players.length);
  return {
    status: "playing", mode, players, deck, trumpSuit: trumpCard.suit,
    trumpCard, attacker: first, defender, turn: first, phase: "attack",
    table: [], discard: [], passed: [], boutNumber: 1,
    defenderStartCount: players[defender].hand.length,
    maxCards: rules.maxCards ?? 6,
    firstBoutLimit: rules.firstBoutLimit ?? 5,
    allowFirstBoutTransfer: rules.allowFirstBoutTransfer ?? false,
    winner: null, loser: null, result: null, message: "Ход атакующего"
  };
}
function attackLimit(game) {
  const firstLimit = game.boutNumber === 1 ? game.firstBoutLimit : game.maxCards;
  return Math.min(firstLimit, game.maxCards, game.defenderStartCount);
}

export function attack(state, seat, cardId) {
  const game = clone(state);
  assertTurn(game, seat);
  if (seat === game.defender || !["attack", "throw-in"].includes(game.phase)) {
    throw new Error("Сейчас нельзя атаковать.");
  }
  const hand = game.players[seat].hand;
  const index = hand.findIndex(c => c.id === cardId);
  if (index < 0) throw new Error("Этой карты нет в руке.");
  const card = hand[index];
  if (game.table.length) {
    if (!ranksOnTable(game.table).has(card.rank)) throw new Error("Подкидывать можно только достоинства, уже лежащие на столе.");
    if (game.table.length >= attackLimit(game)) throw new Error("Достигнут лимит карт на отбой.");
  } else if (game.phase !== "attack" || seat !== game.attacker) {
    throw new Error("Первую карту кладёт атакующий.");
  }
  hand.splice(index, 1);
  game.table.push({ attack: card, defense: null, by: seat });
  game.passed = [];
  if (game.table.length === 1) {
    game.phase = "defend";
    game.turn = game.defender;
    game.message = "Защититесь, переведите или возьмите карты.";
  } else {
    beginThrowIn(game, seat);
    game.message = "Подкинута карта. Ход переходит дальше.";
  }
  return game;
}
export function defend(state, seat, cardId, pairIndex) {
  const game = clone(state);
  assertTurn(game, seat);
  if (seat !== game.defender || game.phase !== "defend") throw new Error("Сейчас нельзя отбиваться.");
  const pair = game.table[pairIndex];
  if (!pair || pair.defense) throw new Error("Выберите непобитую карту.");
  const hand = game.players[seat].hand;
  const index = hand.findIndex(c => c.id === cardId);
  if (index < 0) throw new Error("Этой карты нет в руке.");
  const card = hand[index];
  if (!beats(pair.attack, card, game.trumpSuit)) throw new Error("Эта карта не бьёт выбранную.");
  hand.splice(index, 1);
  pair.defense = card;
  game.passed = [];
  beginThrowIn(game, game.attacker, true);
  game.message = "Карта отбита. Можно подкинуть или пропустить.";
  return game;
}
export function transfer(state, seat, cardId) {
  const game = clone(state);
  assertTurn(game, seat);
  if (game.mode !== "transfer" || seat !== game.defender || game.phase !== "defend") throw new Error("Перевод сейчас недоступен.");
  if (game.table.some(p => p.defense)) throw new Error("После первого отбоя перевод запрещён.");
  if (game.boutNumber === 1 && !game.allowFirstBoutTransfer) throw new Error("В первом заходе перевод отключён этим набором правил.");
  const hand = game.players[seat].hand;
  const index = hand.findIndex(c => c.id === cardId);
  if (index < 0) throw new Error("Этой карты нет в руке.");
  const card = hand[index];
  if (!game.table.some(p => p.attack.rank === card.rank)) throw new Error("Для перевода нужна карта того же достоинства, что и атака.");
  const nextDefender = nextActive(game, seat);
  if (nextDefender === null || nextDefender === game.attacker) throw new Error("Некому передать атаку.");
  if (game.players[nextDefender].hand.length < game.table.length + 1) throw new Error("У следующего игрока недостаточно карт для перевода.");
  hand.splice(index, 1);
  game.table.push({ attack: card, defense: null, by: seat });
  game.defender = nextDefender;
  game.defenderStartCount = game.players[nextDefender].hand.length;
  game.turn = nextDefender;
  game.phase = "defend";
  game.passed = [];
  game.message = "Атака переведена следующему игроку.";
  return game;
}
export function take(state, seat) {
  const game = clone(state);
  assertTurn(game, seat);
  if (seat !== game.defender || game.phase !== "defend") throw new Error("Сейчас нельзя брать карты.");
  finishBout(game, true);
  return game;
}
export function pass(state, seat) {
  const game = clone(state);
  assertTurn(game, seat);
  if (seat === game.defender || game.phase !== "throw-in") throw new Error("Сейчас нельзя пасовать.");
  if (!game.passed.includes(seat)) game.passed.push(seat);
  const attackers = activeSeats(game).filter(i => i !== game.defender);
  const allPassed = attackers.every(i => game.passed.includes(i));
  if (allPassed) {
    if (game.table.every(p => p.defense)) finishBout(game, false);
    else {
      game.phase = "defend";
      game.turn = game.defender;
      game.message = "Все пропустили. Защитник должен отбиться или взять.";
    }
  } else {
    const next = nextThrower(game, seat);
    game.turn = next;
  }
  return game;
}
export function getLegalActions(game, seat) {
  if (game.status !== "playing" || game.turn !== seat) return [];
  const hand = game.players[seat].hand;
  if (seat === game.defender && game.phase === "defend") {
    const actions = [];
    game.table.forEach((pair, pairIndex) => {
      if (!pair.defense) hand.filter(c => beats(pair.attack, c, game.trumpSuit))
        .forEach(c => actions.push({ type: "defend", cardId: c.id, pairIndex }));
    });
    actions.push({ type: "take" });
    if (game.mode === "transfer" && !game.table.some(p => p.defense) &&
        (game.boutNumber !== 1 || game.allowFirstBoutTransfer)) {
      hand.filter(c => game.table.some(p => p.attack.rank === c.rank))
        .filter(c => {
          const next = nextActive(game, seat);
          return next !== null && next !== game.attacker &&
            game.players[next].hand.length >= game.table.length + 1;
        }).forEach(c => actions.push({ type: "transfer", cardId: c.id }));
    }
    return actions;
  }
  if (seat !== game.defender && (game.phase === "attack" || game.phase === "throw-in")) {
    const actions = hand.filter(c =>
      !game.table.length || (game.table.length < attackLimit(game) && ranksOnTable(game.table).has(c.rank))
    ).map(c => ({ type: "attack", cardId: c.id }));
    if (game.table.length) actions.push({ type: "pass" });
    return actions;
  }
  return [];
}
