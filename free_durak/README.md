# Standalone Durak engine

This folder is a separate, free-to-play rules module. It is not imported by the main application and has no connection to accounts, balances, deposits, withdrawals, payments, prizes, or wagers.

## Engine API

- `createGame({ names, mode })` — create a 36-card game for 2–6 players.
- `attack(state, seat, cardId)` — play an attack / throw-in card.
- `defend(state, seat, cardId, pairIndex)` — beat a card on the table.
- `transfer(state, seat, cardId)` — transfer an attack in transfer mode.
- `take(state, seat)` — take the table cards.
- `pass(state, seat)` — pass on further throw-ins.
- `getLegalActions(state, seat)` — list legal card actions for the current turn.

The module is intentionally isolated. Do not wire it into the main app's balance or payment flows.
