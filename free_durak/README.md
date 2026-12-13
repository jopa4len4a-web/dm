# Standalone free-play Durak engine

This module is deliberately separate from the main application. It has no connection to accounts, balances, deposits, withdrawals, payments, prizes, or wagers.

## Rules implemented

- 36-card deck, ranks 6 through ace, 2–5 players.
- Six cards are dealt to each player. The face-up trump is kept at the bottom of the talon and drawn last.
- The player holding the lowest trump starts; turns proceed clockwise.
- A card is beaten by a higher card of the same suit or by a trump. A trump can only be beaten by a higher trump.
- Throw-ins must match a rank already present on the table, including ranks on defense cards.
- The throw-in cap is the smallest of the defender's starting hand size, six, and the configured first-bout cap (five by default).
- After all attacks are covered and everyone passes, the cards are discarded and the defender attacks next.
- If the defender takes, every attack and defense card goes into their hand; the player after them attacks next.
- Refill order starts with the original attacker and ends with the current defender. The face-up trump is drawn last.
- Transfer is available only in transfer mode, before any defense, to a next player with enough cards. It is disabled in the first bout by default; set `allowFirstBoutTransfer: true` to use the alternate house rule.

House rules differ, especially on first-bout limits and first-bout transfers. The defaults are explicit and configurable rather than silently mixing variants.

## API

- `createGame({ names, mode, rules })`
- `attack(state, seat, cardId)`
- `defend(state, seat, cardId, pairIndex)`
- `transfer(state, seat, cardId)`
- `take(state, seat)`
- `pass(state, seat)`
- `getLegalActions(state, seat)`

All actions return a new state and leave the supplied state unchanged.

## Regression tests

From this folder run:

```sh
npm test
```

The tests cover dealing, card uniqueness, beating, throw-in turn order, pass resolution, taking, and transfer restrictions.

## Free-play progression and cosmetics

`progression.js` is a separate, non-monetary progression module:

- Match completion grants 20 XP; a win adds 5 XP. Duplicate match events are ignored.
- Player tiers are earned from XP milestones; they are labels only.
- Card backs, profile frames and emotes unlock through play.
- Cosmetic equipment never changes card information, turn order, legal actions or match outcomes.
- There are no purchases, transferable credits, wallet, boosts, VIP payment, stakes, rake, deposits, withdrawals, prizes or cash-out.

Example:

```js
import { createProgressProfile, recordMatch, equipCosmetic } from "./progression.js";

let profile = createProgressProfile("player-123");
profile = recordMatch(profile, { matchId: "match-001", winnerId: "player-123" });
profile = equipCosmetic(profile, "cardBacks", "classic");
```

Run all tests with `npm test`.
