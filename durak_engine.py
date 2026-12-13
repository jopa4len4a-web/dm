"""Server-authoritative Durak engine. No client-supplied state is ever trusted."""
import random

SUITS = ["♠", "♥", "♦", "♣"]
RANKS_36 = ["6", "7", "8", "9", "10", "J", "Q", "K", "A"]
RANKS_52 = ["2", "3", "4", "5"] + RANKS_36
VALUE = {r: i for i, r in enumerate(RANKS_52)}


def card_id(card):
    return card["id"]


def new_game(lobby, player_ids):
    deck = [{"id": s + r, "suit": s, "rank": r} for s in SUITS for r in (RANKS_36 if lobby["deck"] == 36 else RANKS_52)]
    random.SystemRandom().shuffle(deck)
    hands = {str(uid): [] for uid in player_ids}
    for _ in range(6):
        for uid in player_ids:
            if deck:
                hands[str(uid)].append(deck.pop())
    trump = deck[-1] if deck else None
    trump_suit = trump["suit"] if trump else None
    first = 0
    if trump:
        candidates = []
        for i, uid in enumerate(player_ids):
            lows = [VALUE[c["rank"]] for c in hands[str(uid)] if c["suit"] == trump_suit]
            if lows:
                candidates.append((min(lows), i))
        if candidates:
            first = min(candidates)[1]
    defender_index = (first + 1) % len(player_ids)
    return {
        "version": 1, "status": "playing", "rules": lobby["rules"], "deck_size": lobby["deck"],
        "attack_limit": len(hands[str(player_ids[defender_index])]),
        "players": player_ids, "hands": hands, "deck": deck, "trump": trump,
        "trump_suit": trump_suit, "attacker": first, "defender": (first + 1) % len(player_ids),
        "table": [], "passed": [], "phase": "attack", "turn": player_ids[first],
        "message": "Партия началась", "winner": None, "loser": None, "updated": 0
    }


def _beats(cover, attack, trump_suit):
    if cover["suit"] == attack["suit"]:
        return VALUE[cover["rank"]] > VALUE[attack["rank"]]
    return cover["suit"] == trump_suit and attack["suit"] != trump_suit


def _player_index(state, uid):
    try:
        return state["players"].index(uid)
    except ValueError:
        return -1


def _draw(state, uid, count):
    hand = state["hands"][str(uid)]
    for _ in range(count):
        if state["deck"]:
            hand.append(state["deck"].pop())


def _finish_round(state, took):
    players = state["players"]
    defender = state["defender"]
    attacker = state["attacker"]
    if took:
        state["hands"][str(defender)].extend(x["attack"] for x in state["table"])
        state["hands"][str(defender)].extend(x["defense"] for x in state["table"] if x["defense"])
        next_attacker = (defender + 1) % len(players)
    else:
        next_attacker = (attacker + 1) % len(players)
    state["table"] = []
    state["passed"] = []
    # Refill in turn order, beginning with the attacker.
    for offset in range(len(players)):
        _draw(state, players[(next_attacker + offset) % len(players)], 6)
    alive = [uid for uid in players if state["hands"][str(uid)] or state["deck"]]
    if len(alive) <= 1 and not state["deck"]:
        state["status"] = "finished"
        state["loser"] = alive[0] if alive else None
        state["winner"] = next((p for p in players if p != state["loser"]), None) if state["loser"] is not None else None
        state["message"] = "Партия завершена"
        return
    state["attacker"] = next_attacker
    state["defender"] = (next_attacker + 1) % len(players)
    state["attack_limit"] = len(state["hands"][str(players[state["defender"]])])
    state["phase"] = "attack"
    state["turn"] = players[next_attacker]
    state["message"] = "Новый заход"


def apply_action(state, uid, action, card=None, target=None):
    if state.get("status") != "playing":
        raise ValueError("Партия уже завершена")
    if uid not in state["players"]:
        raise ValueError("Вы не участник этого стола")
    hand = state["hands"][str(uid)]
    player_index = _player_index(state, uid)
    defender = state["players"][state["defender"]]
    if action == "attack":
        if uid == defender or uid in state["passed"]:
            raise ValueError("Сейчас нельзя подкидывать")
        if len(state["table"]) >= 6 or len(state["table"]) >= max(1, state.get("attack_limit", len(state["hands"][str(defender)]))):
            raise ValueError("Больше нельзя подкинуть")
        if not card or card not in [c["id"] for c in hand]:
            raise ValueError("Эта карта не у вас на руках")
        ranks = {x["attack"]["rank"] for x in state["table"]}
        ranks.update(x["defense"]["rank"] for x in state["table"] if x["defense"])
        selected = next(c for c in hand if c["id"] == card)
        if state["table"] and selected["rank"] not in ranks:
            raise ValueError("Можно подкидывать только карты совпадающего достоинства")
        hand.remove(selected)
        state["table"].append({"attack": selected, "defense": None, "by": uid})
        state["phase"] = "defend"
        state["turn"] = defender
        state["message"] = "Защититесь или возьмите карты"
    elif action == "defend":
        if uid != defender or not target:
            raise ValueError("Сейчас не ваш ход")
        if not card or card not in [c["id"] for c in hand]:
            raise ValueError("Эта карта не у вас на руках")
        try:
            pair = next(x for x in state["table"] if x["attack"]["id"] == target and x["defense"] is None)
        except StopIteration:
            raise ValueError("Эту карту уже отбили или её нет на столе")
        selected = next(c for c in hand if c["id"] == card)
        if not _beats(selected, pair["attack"], state["trump_suit"]):
            raise ValueError("Карта не бьёт эту карту")
        hand.remove(selected)
        pair["defense"] = selected
        state["message"] = "Карта отбита"
        if all(x["defense"] for x in state["table"]):
            attackers = [p for p in state["players"] if p != defender]
            if all(p in state["passed"] for p in attackers):
                _finish_round(state, False)
            else:
                state["phase"] = "attack"
                state["turn"] = None
    elif action == "transfer":
        if uid != defender or state["rules"] != "transfer":
            raise ValueError("Перевод недоступен")
        if not state["table"] or any(x["defense"] for x in state["table"]):
            raise ValueError("Перевод возможен только до первого отбоя")
        if not card or card not in [c["id"] for c in hand]:
            raise ValueError("Выберите карту для перевода")
        selected = next(c for c in hand if c["id"] == card)
        if selected["rank"] != state["table"][0]["attack"]["rank"]:
            raise ValueError("Для перевода нужна карта того же достоинства")
        hand.remove(selected)
        state["table"].append({"attack": selected, "defense": None, "by": uid})
        state["attacker"] = state["defender"]
        state["defender"] = (state["defender"] + 1) % len(state["players"])
        state["attack_limit"] = len(state["hands"][str(state["players"][state["defender"]])])
        state["passed"] = []
        state["turn"] = state["players"][state["defender"]]
        state["message"] = "Перевод на следующего игрока"
    elif action == "take":
        if uid != defender:
            raise ValueError("Только защищающийся может взять карты")
        if not any(x["defense"] is None for x in state["table"]):
            raise ValueError("Все карты уже отбиты")
        _finish_round(state, True)
    elif action == "pass":
        if uid == defender:
            raise ValueError("Защищающийся должен отбиться или взять")
        state["passed"].append(uid)
        attackers = [p for p in state["players"] if p != defender]
        if all(p in state["passed"] for p in attackers) and all(x["defense"] for x in state["table"]):
            _finish_round(state, False)
        else:
            state["message"] = "Игрок завершил подкидывание"
    elif action == "finish":
        if uid != defender or not state["table"] or not all(x["defense"] for x in state["table"]):
            raise ValueError("Сначала отбейте все карты")
        _finish_round(state, False)
    else:
        raise ValueError("Неизвестное действие")
    state["updated"] += 1
    return state


def public_state(state, uid):
    if uid not in state["players"]:
        raise ValueError("Вы не участник этого стола")
    players = []
    for pid in state["players"]:
        players.append({"id": pid, "cards": len(state["hands"][str(pid)]), "is_you": pid == uid})
    return {
        "status": state["status"], "rules": state["rules"], "players": players, "hand": state["hands"][str(uid)],
        "table": state["table"], "deck_count": len(state["deck"]),
        "trump": state["trump"], "trump_suit": state["trump_suit"],
        "attacker": state["players"][state["attacker"]],
        "defender": state["players"][state["defender"]],
        "phase": state["phase"], "turn": state["turn"],
        "passed": state["passed"], "message": state["message"],
        "winner": state["winner"], "loser": state.get("loser"), "updated": state["updated"]
    }
