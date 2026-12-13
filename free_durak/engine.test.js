import test from "node:test";
import assert from "node:assert/strict";
import {
  createGame, createDeck, attack, defend, transfer, take, pass
} from "./engine.js";

const card = (id, suit, rank) => ({ id, suit, rank, value: ["6","7","8","9","10","J","Q","K","A"].indexOf(rank) });
function state({ players = 2, mode = "throw-in", attacker = 0, defender = 1, phase = "defend", table, hands, deck = [] } = {}) {
  return {
    status: "playing", mode,
    players: Array.from({length: players}, (_,i) => ({name:"P"+i, hand:hands?.[i] || [], out:false})),
    deck, trumpSuit:"♠", trumpCard:card("♠-A","♠","A"),
    attacker, defender, turn: phase === "throw-in" ? attacker : defender, phase,
    table:table || [{attack:card("♣-6","♣","6"),defense:null,by:attacker}],
    discard:[], passed:[], boutNumber:2, defenderStartCount:6,
    maxCards:6, firstBoutLimit:5, allowFirstBoutTransfer:true,
    winner:null, loser:null, result:null, message:""
  };
}

test("36-card deck contains every suit/rank exactly once", () => {
  const deck = createDeck();
  assert.equal(deck.length, 36);
  assert.equal(new Set(deck.map(c => c.id)).size, 36);
});

test("deal preserves all 36 cards and keeps trump as the last draw", () => {
  const game = createGame({names:["A","B","C"], random:() => 0.42});
  const all = [...game.deck, ...game.players.flatMap(p => p.hand)];
  assert.equal(all.length, 36);
  assert.equal(new Set(all.map(c => c.id)).size, 36);
  assert.equal(game.deck[0].id, game.trumpCard.id);
  assert.equal(game.players.every(p => p.hand.length === 6), true);
});

test("a non-trump card cannot beat a higher card of another suit", () => {
  const g = state({hands:[[],[card("♦-A","♦","A")]]});
  assert.throws(() => defend(g,1,"♦-A",0), /не бьёт/);
});

test("a trump beats a non-trump card", () => {
  const g = state({hands:[[],[card("♠-6","♠","6")]]});
  const next = defend(g,1,"♠-6",0);
  assert.equal(next.table[0].defense.id,"♠-6");
});

test("after a defense the original attacker gets first throw-in opportunity", () => {
  const g = state({
    players:3, attacker:0, defender:1,
    hands:[ [card("♦-7","♦","7")], [card("♣-7","♣","7")], [card("♦-9","♦","9")] ]
  });
  const next = defend(g,1,"♣-7",0);
  assert.equal(next.phase,"throw-in");
  assert.equal(next.turn,0);
});

test("all attackers passing on a covered table ends the bout", () => {
  const g = state({
    players:3, attacker:0, defender:1, phase:"throw-in",
    table:[{attack:card("♣-6","♣","6"),defense:card("♣-7","♣","7"),by:0}],
    hands:[[card("♦-8","♦","8")],[card("♥-8","♥","8")],[card("♦-9","♦","9")]]
  });
  const first = pass(g,0);
  assert.equal(first.turn,2);
  const next = pass(first,2);
  assert.equal(next.attacker,1);
  assert.equal(next.phase,"attack");
});

test("if the table is not fully covered, all passes return control to defender", () => {
  const g = state({
    players:3, attacker:0, defender:1, phase:"throw-in",
    hands:[[card("♦-8","♦","8")],[card("♥-8","♥","8")],[card("♦-9","♦","9")]]
  });
  const first = pass(g,0);
  const next = pass(first,2);
  assert.equal(next.phase,"defend");
  assert.equal(next.turn,1);
});

test("taking collects both attack and defense cards", () => {
  const g = state({
    hands:[[card("♦-8","♦","8")],[card("♥-8","♥","8")]],
    table:[{attack:card("♣-6","♣","6"),defense:card("♣-7","♣","7"),by:0}]
  });
  const next = take(g,1);
  assert.equal(next.players[1].hand.length,3);
  assert.equal(next.discard.length,0);
  assert.equal(next.phase,"attack");
  assert.equal(next.attacker,0);
});

test("transfer changes defender and adds the matching-rank card", () => {
  const g = state({
    players:3, mode:"transfer", attacker:0, defender:1,
    hands:[
      [card("♦-9","♦","9")],
      [card("♥-6","♥","6"),card("♦-6","♦","6")],
      Array.from({length:6},(_,i)=>card("♣-"+["7","8","9","10","J","Q"][i],"♣",["7","8","9","10","J","Q"][i]))
    ],
    table:[{attack:card("♣-6","♣","6"),defense:null,by:0}]
  });
  const next = transfer(g,1,"♦-6");
  assert.equal(next.defender,2);
  assert.equal(next.turn,2);
  assert.equal(next.table.length,2);
});

test("transfer is rejected after any card has been beaten", () => {
  const g = state({
    players:3, mode:"transfer", attacker:0, defender:1,
    table:[{attack:card("♣-6","♣","6"),defense:card("♣-7","♣","7"),by:0}],
    hands:[[],[card("♦-6","♦","6")],[card("♥-8","♥","8")]]
  });
  assert.throws(() => transfer(g,1,"♦-6"), /после первого отбоя/i);
});
