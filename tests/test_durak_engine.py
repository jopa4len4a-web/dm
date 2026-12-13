import unittest
from durak_engine import new_game, apply_action, public_state


def card(suit, rank):
    return {"id": suit + rank, "suit": suit, "rank": rank}


def state(players=(101, 202), deck=None, hands=None, rules="throw_in"):
    return {
        "version": 2, "status": "playing", "rules": rules, "deck_size": 36,
        "players": list(players),
        "hands": {str(uid): list((hands or {}).get(uid, [])) for uid in players},
        "deck": list(deck or []), "trump": card("♠", "A"), "trump_suit": "♠",
        "attacker": 0, "defender": 1, "throw_cursor": 0, "attack_limit": 6,
        "table": [], "passed": [], "phase": "attack", "turn": players[0],
        "message": "", "winner": None, "loser": None, "updated": 0,
    }


class DurakEngineTests(unittest.TestCase):
    def test_new_game_deals_six_cards_and_unique_deck(self):
        game = new_game({"deck": 36, "rules": "throw_in"}, [1, 2, 3])
        cards = game["deck"] + [c for hand in game["hands"].values() for c in hand]
        self.assertEqual(len(cards), 36)
        self.assertEqual(len({c["id"] for c in cards}), 36)
        self.assertTrue(all(len(hand) == 6 for hand in game["hands"].values()))

    def test_only_current_player_can_act(self):
        game = state(hands={101: [card("♣", "6")], 202: [card("♣", "7")]})
        with self.assertRaisesRegex(ValueError, "другого игрока"):
            apply_action(game, 202, "attack", "♣6")

    def test_two_player_attack_defend_and_attacker_pass_finishes_bout(self):
        filler = [card("♦", rank) for rank in ("6", "7", "8", "9", "10", "J", "Q", "K")]
        game = state(
            deck=filler,
            hands={101: [card("♣", "6"), card("♦", "7")], 202: [card("♣", "7")]},
        )
        apply_action(game, 101, "attack", "♣6")
        self.assertEqual(game["turn"], 202)
        apply_action(game, 202, "defend", "♣7", "♣6")
        self.assertEqual(game["turn"], 101)
        apply_action(game, 101, "pass")
        self.assertEqual(game["phase"], "attack")
        self.assertEqual(game["attacker"], 1)
        self.assertEqual(game["table"], [])

    def test_three_player_throw_in_turn_rotates_and_all_pass_finishes(self):
        filler = [card("♦", rank) for rank in ("6", "7", "8", "9", "10", "J", "Q", "K", "A")]
        game = state(
            players=(101, 202, 303), deck=filler,
            hands={
                101: [card("♣", "6"), card("♦", "7")],
                202: [card("♣", "7")],
                303: [card("♥", "6")],
            },
        )
        apply_action(game, 101, "attack", "♣6")
        apply_action(game, 202, "defend", "♣7", "♣6")
        self.assertEqual(game["turn"], 303)
        apply_action(game, 303, "pass")
        self.assertEqual(game["turn"], 101)
        apply_action(game, 101, "pass")
        self.assertEqual(game["table"], [])
        self.assertEqual(game["attacker"], 1)

    def test_defender_cannot_finish_after_covering_without_attackers_passing(self):
        game = state(
            deck=[card("♦", "8")],
            hands={101: [card("♣", "6"), card("♦", "7")], 202: [card("♣", "7")]},
        )
        apply_action(game, 101, "attack", "♣6")
        apply_action(game, 202, "defend", "♣7", "♣6")
        with self.assertRaisesRegex(ValueError, "завершают атакующие"):
            apply_action(game, 101, "finish")

    def test_take_collects_both_attack_and_defense_cards(self):
        game = state(
            deck=[card("♦", "8")],
            hands={101: [card("♣", "6")], 202: [card("♣", "7")]},
        )
        apply_action(game, 101, "attack", "♣6")
        apply_action(game, 202, "take")
        self.assertIn("♣6", [c["id"] for c in game["hands"]["202"]])
        self.assertEqual(game["table"], [])

    def test_transfer_changes_defender_and_keeps_card_count_limit(self):
        game = state(
            players=(101, 202, 303), rules="transfer",
            deck=[card("♦", "8")],
            hands={
                101: [card("♣", "6")],
                202: [card("♦", "6"), card("♥", "7")],
                303: [card("♥", "8"), card("♦", "9"), card("♠", "7")],
            },
        )
        apply_action(game, 101, "attack", "♣6")
        apply_action(game, 202, "transfer", "♦6")
        self.assertEqual(game["defender"], 2)
        self.assertEqual(game["turn"], 303)
        self.assertEqual(len(game["table"]), 2)

    def test_next_round_skips_players_who_are_out(self):
        game = state(
            players=(101, 202, 303),
            hands={
                101: [card("♣", "6"), card("♦", "7")],
                202: [card("♣", "7"), card("♥", "8")],
                303: [],
            },
        )
        apply_action(game, 101, "attack", "♣6")
        apply_action(game, 202, "defend", "♣7", "♣6")
        apply_action(game, 101, "pass")
        self.assertEqual(game["attacker"], 1)
        self.assertEqual(game["defender"], 0)
        self.assertEqual(game["turn"], 202)

    def test_public_state_never_exposes_other_players_hands(self):
        game = new_game({"deck": 36, "rules": "throw_in"}, [11, 22])
        view = public_state(game, 11)
        self.assertIn("hand", view)
        self.assertNotIn("hands", view)
        self.assertNotIn("deck", view)


if __name__ == "__main__":
    unittest.main()
