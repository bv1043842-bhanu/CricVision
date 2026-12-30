import io
import json
import unittest
from unittest.mock import patch
import player_review as review


class ReviewTest(unittest.TestCase):
    def setUp(self):
        self.game = dict(id=1, batting="Harbour", bowling="Valley", events="x1W4",
                         target=6, overs=1, assignments="A",
                         batXI=[f"Bat {i}" for i in range(11)],
                         bowlXI=[f"Bowl {i}" for i in range(11)])
        self.stats = dict(team="Harbour", opponent="Valley", runs=6,
                          wickets=1, legal_balls=3, ball_limit=6, target=6)

    def test_replay(self):
        bat, bowl, complete = review.replay(self.game)
        self.assertTrue(complete)
        self.assertEqual((bat[2]["r"], bat[2]["b"]), (4, 1))
        self.assertEqual((bowl[0]["r"], bowl[0]["w"], bowl[0]["b"]), (6, 1, 3))

    def test_ambiguous_matches(self):
        body = io.BytesIO(json.dumps([self.game, self.game]).encode())
        with patch.object(review, "urlopen", return_value=body):
            self.assertEqual(review.match_events(self.stats), (None, []))

    def test_model_cannot_insert_arbitrary_text(self):
        responses = [io.BytesIO(json.dumps([self.game]).encode()),
                     io.BytesIO(b'{"response":"invented commentary"}')]
        with patch.object(review, "urlopen", side_effect=responses):
            summary = review.commentary(self.stats)
        self.assertIn("Bat 2", summary)
        self.assertNotIn("invented", summary)

    def test_unassigned_overs(self):
        self.game["assignments"] = ""
        self.assertFalse(review.replay(self.game)[2])

    def test_prior_appearance(self):
        previous = dict(self.game, id=0)
        bat, bowl, _ = review.replay(self.game)
        self.assertIn("4 runs", review.history(self.game, [previous], bat[2], bowl[0]))
