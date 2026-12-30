import json
from pathlib import Path
import tempfile
import unittest

from benchmark import report
from fighter_lab import brief, read, review
from fighter_lab.__main__ import render
import test_benchmark


class LabTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.story = read(Path("examples/the-open-door/arin.story.json"))
        self.manifest = dict(
            format=report.FORMAT,
            settings=report.SETTINGS,
            profile=read(Path("examples/the-open-door/arin.profile.json")),
            sprites={"required": 63, "throw": 11},
        )
        self.series("loss")

    def series(self, outcome):
        fixtures = test_benchmark.BenchmarkTests()
        for n in range(1, 11):
            folder = self.root / f"round-{n:02d}"
            folder.mkdir(exist_ok=True)
            side = (n - 1) % 2
            winner = {"win": side, "loss": 1 - side, "draw": -1}[outcome]
            result = fixtures.match(n, winner)
            (folder / "result.txt").write_text(result)
            (folder / "engine.log").write_text(fixtures.trace(n))
        (self.root / "manifest.json").write_text(json.dumps(self.manifest))
        self.saved = report.summarize(self.root, self.manifest)
        (self.root / "report.json").write_text(json.dumps(self.saved))

    def test_story_does_not_grade_wins_or_hide_missing_skills(self):
        for expectation in ("underdog", "favored", "open", "even"):
            b = brief(self.root, dict(self.story, expectation=expectation))
            self.assertEqual(b["summary"]["losses"], 10)
            self.assertFalse(b["observed"]["poweredMove"])
            self.assertEqual(review(b)["status"], "awaiting-creator")
            self.assertIsNone(review(b)["decision"])
        for outcome, key in [("win", "wins"), ("draw", "draws")]:
            self.series(outcome)
            b = brief(self.root, self.story)
            self.assertEqual(b["summary"][key], 10)
            self.assertIsNone(review(b)["decision"])

    def test_creator_can_disagree_and_must_revisit_changes(self):
        b = brief(self.root, self.story)
        advice = dict(b["response"], proposal="adjust")
        pending = review(b, advice)
        decision = dict(format="fighter-decision/1", choice="keep", expectation="underdog",
                        focus="combo", reason="Still learning.", reviewId=b["reviewId"], adviceId=pending["adviceId"])
        self.assertEqual(review(b, advice, decision)["decision"], decision)
        for invalid in [dict(decision, reason=" "), dict(decision, choice="autotune"), dict(decision, focus="unknown")]:
            with self.assertRaises(ValueError):
                review(b, advice, invalid)
        with self.assertRaises(ValueError):
            review(b, dict(advice, proposal="keep"), decision)
        with self.assertRaises(ValueError):
            review(brief(self.root, dict(self.story, scene="Years later")), advice)
        for rounds in [[], [{"round": 11, "note": "Missing"}], advice["rounds"] * 2]:
            with self.assertRaises(ValueError):
                review(b, dict(advice, rounds=rounds))
        self.series("win")
        with self.assertRaises(ValueError):
            review(brief(self.root, self.story), advice)

    def test_reject_wrong_fighter_smoke_or_edited_report(self):
        for change in [dict(id="other"), dict(expectation="always"), dict(role="")]:
            with self.assertRaises(ValueError):
                brief(self.root, dict(self.story, **change))
        (self.root / "report.json").write_text("{}")
        with self.assertRaisesRegex(ValueError, "saved inputs"):
            brief(self.root, self.story)
        (self.root / "manifest.json").write_text(json.dumps({"format": report.SMOKE}))
        with self.assertRaisesRegex(ValueError, "ten-round"):
            brief(self.root, self.story)

    def test_offline_render_treats_story_as_text(self):
        b = brief(self.root, dict(self.story, scene="</script><script>alert(1)</script>"))
        page = render(review(b))
        self.assertNotIn("<script>alert", page)
        self.assertIn(b["reviewId"], page)
        self.assertNotIn("@review@", page)
