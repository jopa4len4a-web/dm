"""Server-authoritative multiplayer Durak engine."""
import random

SUITS = ["♠", "♥", "♦", "♣"]
RANKS_36 = ["6", "7", "8", "9", "10", "J", "Q", "K", "A"]
RANKS_52 = ["2", "3", "4", "5"] + RANKS_36
VALUE = {rank: i for i, rank in enumerate(RANKS_52)}


def _player_id(state, index):
    return state["players"][index]


def _index(state, uid):
    try:
        return state["players"].index(uid)
    except ValueError:
        raise ValueError("Вы не участник этого стола")


def _hand(state, uid):
    return state["hands"][str(uid)]


def new_game(lobby, player_ids):
    if len(player_ids) < 2 or len(player_ids) > 6 or len(set(player_ids)) != len(player_ids):
        raise ValueError("Для партии нужны от 2 до 6 разных игроков")
    deck_size = int(lobby["deck"])
    if deck_size not in (36, 52):
        raise ValueError("Поддерживаются колоды на 36 или 52 карты")
    deck = [{"id": suit + rank, "suit": suit, "rank": rank}
            for suit in SUITS for rank in (RANKS_36 if deck_size == 36 else RANKS_52)]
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
            trumps = [VALUE[c["rank"]] for c in hands[str(uid)] if c["suit"] == trump_suit]
            if trumps:
                candidates.append((min(trumps), i))
        if candidates:
            first = min(candidates)[1]
    defender = (first + 1) % len(player_ids)
    return {
        "version": 2, "status": "playing", "rules": lobby["rules"],
        "deck_size": deck_size, "attack_limit": min(6, len(hands[str(player_ids[defender])])),
        "players": list(player_ids), "hands": hands, "deck": deck, "trump": trump,
        "trump_suit": trump_suit, "attacker": first, "defender": defender,
        "throw_cursor": first, "table": [], "passed": [], "phase": "attack",
        "turn": player_ids[first], "message": "Партия началась",
        "winner": None, "loser": None, "updated": 0
    }


def _beats(cover, attack, trump_suit):
    if cover["suit"] == attack["suit"]:
        return VALUE[cover["rank"]] > VALUE[attack["rank"]]
    return bool(trump_suit and cover["suit"] == trump_suit and attack["suit"] != trump_suit)


def _next_attacker(state, after_index=None):
    players = state["players"]
    defender_id = _player_id(state, state["defender"])
    start = state.get("throw_cursor", state["attacker"]) if after_index is None else after_index
    for step in range(1, len(players) + 1):
        idx = (start + step) % len(players)
        uid = players[idx]
        if uid != defender_id and uid not in state["passed"] and _hand(state, uid):
            return uid
    return None


def _next_active_index(state, after_index):
    players = state["players"]
    for step in range(1, len(players) + 1):
        idx = (after_index + step) % len(players)
        if _hand(state, players[idx]):
            return idx
    return after_index


def _draw(state, uid, count):
    hand = _hand(state, uid)
    for _ in range(count):
        if state["deck"]:
            hand.append(state["deck"].pop())


def _finish_round(state, took):
    players = state["players"]
    old_defender = state["defender"]
    old_attacker = state["attacker"]
    defender_id = _player_id(state, old_defender)
    preferred_attacker = (old_defender + 1) % len(players) if took else (old_attacker + 1) % len(players)
    if took:
        hand = _hand(state, defender_id)
        for pair in state["table"]:
            hand.append(pair["attack"])
            if pair["defense"]:
                hand.append(pair["defense"])

    state["table"] = []
    state["passed"] = []
    # Refill clockwise from the preferred attacker, up to six cards per player.
    for offset in range(len(players)):
        uid = players[(preferred_attacker + offset) % len(players)]
        _draw(state, uid, max(0, 6 - len(_hand(state, uid))))

    alive = [uid for uid in players if _hand(state, uid)]
    if not state["deck"] and len(alive) <= 1:
        state["status"] = "finished"
        state["loser"] = alive[0] if alive else None
        state["winner"] = next((uid for uid in players if uid != state["loser"]), None) if state["loser"] else None
        state["phase"] = "finished"
        state["turn"] = None
        state["message"] = "Партия завершена"
        return

    next_attacker = _next_active_index(state, (preferred_attacker - 1) % len(players))
    next_defender = _next_active_index(state, next_attacker)
    state["attacker"] = next_attacker
    state["defender"] = next_defender
    state["throw_cursor"] = next_attacker
    state["attack_limit"] = min(6, len(_hand(state, players[next_defender])))
    state["phase"] = "attack"
    state["turn"] = players[next_attacker]
    state["message"] = "Новый заход"


def _after_attacker_pass(state, uid):
    idx = _index(state, uid)
    state["passed"].append(uid)
    state["throw_cursor"] = idx
    nxt = _next_attacker(state, idx)
    if nxt is not None:
        state["turn"] = nxt
        state["phase"] = "attack"
        state["message"] = "Игрок пропустил. Ход следующего игрока."
    elif all(pair["defense"] for pair in state["table"]):
        _finish_round(state, False)
    else:
        state["turn"] = _player_id(state, state["defender"])
        state["phase"] = "defend"
        state["message"] = "Все атакующие пропустили. Защитник должен взять карты."


def apply_action(state, uid, action, card=None, target=None):
    if state.get("status") != "playing":
        raise ValueError("Партия уже завершена")
    player_index = _index(state, uid)
    # Migrate unfinished rounds created by the previous engine version.
    if state.get("turn") is None and state.get("phase") == "attack":
        state["turn"] = _next_attacker(state) or _player_id(state, state["defender"])
    if state.get("turn") != uid:
        raise ValueError("Сейчас ход другого игрока")
    defender_id = _player_id(state, state["defender"])
    hand = _hand(state, uid)

    if action == "attack":
        if uid == defender_id or uid in state["passed"]:
            raise ValueError("Сейчас нельзя подкидывать")
        if len(state["table"]) >= min(6, max(1, state.get("attack_limit", 6))):
            raise ValueError("Больше нельзя подкинуть")
        selected = next((c for c in hand if c["id"] == card), None)
        if selected is None:
            raise ValueError("Эта карта не у вас на руках")
        ranks = {pair["attack"]["rank"] for pair in state["table"]}
        ranks.update(pair["defense"]["rank"] for pair in state["table"] if pair["defense"])
        if state["table"] and selected["rank"] not in ranks:
            raise ValueError("Можно подкидывать только карты совпадающего достоинства")
        hand.remove(selected)
        state["table"].append({"attack": selected, "defense": None, "by": uid})
        state["throw_cursor"] = player_index
        state["turn"] = defender_id
        state["phase"] = "defend"
        state["message"] = "Защититесь или возьмите карты"

    elif action == "defend":
        if uid != defender_id or not target:
            raise ValueError("Сейчас не ваш ход")
        pair = next((p for p in state["table"] if p["attack"]["id"] == target and p["defense"] is None), None)
        if pair is None:
            raise ValueError("Эту карту уже отбили или её нет на столе")
        selected = next((c for c in hand if c["id"] == card), None)
        if selected is None:
            raise ValueError("Эта карта не у вас на руках")
        if not _beats(selected, pair["attack"], state["trump_suit"]):
            raise ValueError("Карта не бьёт эту карту")
        hand.remove(selected)
        pair["defense"] = selected
        nxt = _next_attacker(state)
        if nxt is None and all(p["defense"] for p in state["table"]):
            _finish_round(state, False)
        elif nxt is None:
            state["turn"] = defender_id
            state["phase"] = "defend"
        else:
            state["turn"] = nxt
            state["phase"] = "attack"
        state["message"] = "Карта отбита"

    elif action == "transfer":
        if uid != defender_id or state["rules"] != "transfer":
            raise ValueError("Перевод недоступен")
        if not state["table"] or any(p["defense"] for p in state["table"]):
            raise ValueError("Перевод возможен только до первого отбоя")
        selected = next((c for c in hand if c["id"] == card), None)
        if selected is None:
            raise ValueError("Выберите карту для перевода")
        if selected["rank"] != state["table"][0]["attack"]["rank"]:
            raise ValueError("Для перевода нужна карта того же достоинства")
        next_defender = _next_active_index(state, state["defender"])
        next_defender_id = _player_id(state, next_defender)
        if next_defender_id == _player_id(state, state["attacker"]) or next_defender_id == uid:
            raise ValueError("Некому передать атаку")
        if len(_hand(state, next_defender_id)) < len(state["table"]) + 1:
            raise ValueError("У следующего игрока недостаточно карт для перевода")
        hand.remove(selected)
        state["table"].append({"attack": selected, "defense": None, "by": uid})
        state["attacker"] = state["defender"]
        state["defender"] = next_defender
        state["throw_cursor"] = state["attacker"]
        state["attack_limit"] = min(6, len(_hand(state, next_defender_id)))
        state["passed"] = []
        state["turn"] = next_defender_id
        state["phase"] = "defend"
        state["message"] = "Атака переведена следующему игроку"

    elif action == "take":
        if uid != defender_id:
            raise ValueError("Только защищающийся может взять карты")
        if not any(p["defense"] is None for p in state["table"]):
            raise ValueError("Все карты уже отбиты")
        _finish_round(state, True)

    elif action == "pass":
        if uid == defender_id or not state["table"]:
            raise ValueError("Сейчас нельзя пасовать")
        _after_attacker_pass(state, uid)

    elif action == "finish":
        raise ValueError("Раунд завершают атакующие после отбоя")

    else:
        raise ValueError("Неизвестное действие")

    state["updated"] = int(state.get("updated", 0)) + 1
    return state


def public_state(state, uid):
    if uid not in state["players"]:
        raise ValueError("Вы не участник этого стола")
    return {
        "status": state["status"], "rules": state["rules"],
        "players": [{"id": pid, "cards": len(_hand(state, pid)), "is_you": pid == uid}
                    for pid in state["players"]],
        "hand": _hand(state, uid), "table": state["table"],
        "deck_count": len(state["deck"]), "trump": state["trump"],
        "trump_suit": state["trump_suit"], "attacker": _player_id(state, state["attacker"]),
        "defender": _player_id(state, state["defender"]), "phase": state["phase"],
        "turn": state["turn"], "passed": state["passed"], "message": state["message"],
        "winner": state["winner"], "loser": state.get("loser"), "updated": state["updated"]
    }
