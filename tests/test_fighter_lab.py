import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
from unittest.mock import patch

from benchmark import report
from benchmark.__main__ import main as benchmark_cli
from fighter_lab import brief, read, review
from fighter_lab.__main__ import render, replay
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

    def series(self, outcome, trace_offset=0):
        fixtures = test_benchmark.BenchmarkTests()
        for n in range(1, 11):
            folder = self.root / f"round-{n:02d}"
            folder.mkdir(exist_ok=True)
            side = (n - 1) % 2
            result_type = outcome[n - 1] if isinstance(outcome, list) else outcome
            winner = {"win": side, "loss": 1 - side, "draw": -1}[result_type]
            result = fixtures.match(n, winner)
            (folder / "result.txt").write_text(result)
            (folder / "engine.log").write_text(fixtures.trace(n + trace_offset))
        (self.root / "manifest.json").write_text(json.dumps(self.manifest))
        self.saved = report.summarize(self.root, self.manifest)
        (self.root / "report.json").write_text(json.dumps(self.saved))

    def test_cli_records_target_before_cpu_and_rejects_midrun_change(self):
        card = Path("examples/the-open-door/lumi.story.json")
        profile = Path("examples/the-open-door/lumi.profile.json")
        story = self.root / "story.json"
        story.write_text(card.read_text())
        identity = dict(fighterFiles={}, opponentFiles={}, runtime={})
        snapshot = dict(identity, profile=read(profile))
        out = self.root / "cpu"

        def simulate(*args, **kwargs):
            self.assertEqual(read(out / "manifest.json")["story"], read(card))
            story.write_text(json.dumps(dict(read(card), role="Later chapter")))

        argv = ["benchmark", "run", "--game", "game", "--fighter", "fighter",
                "--profile", str(profile), "--story", str(story), "--out", str(out)]
        with (patch("sys.argv", argv), patch("benchmark.__main__.gate", return_value=identity),
              patch("benchmark.__main__.snapshot", side_effect=lambda *a, **kw: snapshot.copy()),
              patch("benchmark.__main__.run_series", side_effect=simulate)):
            with self.assertRaisesRegex(SystemExit, "story changed"):
                benchmark_cli()
        self.assertFalse((out / "report.json").exists())

    def test_compare_fresh_series_and_bind_both_reviews(self):
        story = dict(self.story, target=read(Path("examples/the-open-door/lumi.story.json"))["target"])
        self.manifest["story"] = story
        self.series("win")
        baseline = self.root / "original"
        shutil.copytree(self.root, baseline)
        self.series(["win"] * 5 + ["loss"] * 4 + ["draw"], trace_offset=20)
        single = brief(self.root, story)
        data = brief(self.root, story, baseline)
        self.assertEqual(data["baseline"]["strength"]["result"], "above")
        self.assertEqual(data["strength"]["result"], "within")
        self.assertEqual(data["summary"]["draws"], 1)
        self.assertNotEqual(data["reviewId"], single["reviewId"])
        self.assertEqual(data["baseline"]["reviewId"], brief(baseline, story)["reviewId"])
        with self.assertRaisesRegex(ValueError, "different review"):
            review(data, dict(single["response"], proposal="keep"))
        (baseline / "report.json").write_text("{}")
        with self.assertRaisesRegex(ValueError, "saved inputs"):
            brief(self.root, story, baseline)

    def test_reject_reused_trace_and_changed_inputs(self):
        baseline = self.root / "original"
        shutil.copytree(self.root, baseline)
        self.series("win", trace_offset=9)
        with self.assertRaisesRegex(ValueError, "shares a match"):
            brief(self.root, self.story, baseline)
        self.manifest["profile"]["style"] = "A new style"
        self.series("win", trace_offset=20)
        with self.assertRaisesRegex(ValueError, "same build"):
            brief(self.root, self.story, baseline)

    def test_recorded_target_is_inclusive_and_locked(self):
        target = read(Path("examples/the-open-door/lumi.story.json"))["target"]
        story = dict(self.story, target=target)
        self.manifest["story"] = story
        for wins, result in [(0, "below"), (4, "within"), (6, "within"), (10, "above")]:
            self.series(["win"] * wins + ["loss"] * (10 - wins))
            b = brief(self.root, story)
            strength = b["strength"]
            self.assertEqual((strength["basis"], strength["wins"], strength["result"]),
                             ("before-run", wins, result))
            self.assertEqual(sum(g["specialConnections"] for g in strength["byOutcome"]), 10)
            self.assertEqual(sum(g["rounds"] for g in strength["byOutcome"]), 10)
            self.assertEqual(review(b)["status"], "awaiting-creator")
            self.assertFalse(b["observed"]["poweredMove"])
        for modified in [self.story, dict(story, scene="Later"), dict(story, target=dict(target, maxWins=10))]:
            with self.assertRaisesRegex(ValueError, "recorded"):
                brief(self.root, modified)

    def test_legacy_card_draws_and_retrospective_targets(self):
        self.series(["win"] * 3 + ["loss"] * 2 + ["draw"] * 5)
        legacy = brief(self.root, self.story)
        self.assertNotIn("strength", legacy)
        target = read(Path("examples/the-open-door/lumi.story.json"))["target"]
        b = brief(self.root, dict(self.story, target=target))
        self.assertEqual(b["strength"]["basis"], "retrospective")
        self.assertEqual(b["strength"]["result"], "below")
        self.assertEqual(b["strength"]["wins"], 3)
        self.assertEqual([g["rounds"] for g in b["strength"]["byOutcome"]], [3, 2, 5])
        self.assertNotEqual(b["reviewId"], legacy["reviewId"])
        for proposal in ("strengthen", "weaken", "refine", "reconsider"):
            self.assertIsNone(review(b, dict(b["response"], proposal=proposal))["decision"])

    def test_target_validation_and_extremes(self):
        target = read(Path("examples/the-open-door/lumi.story.json"))["target"]
        for change in [dict(minWins=True), dict(minWins=-1), dict(maxWins=11),
                       dict(maxWins=3), dict(minWins=4.0), dict(tier="unknown"),
                       dict(rationale=" "), dict(styleCheck=None)]:
            with self.assertRaises(ValueError):
                brief(self.root, dict(self.story, target=dict(target, **change)))
        for value in [None, [], {}, "4-6"]:
            with self.assertRaises(ValueError):
                brief(self.root, dict(self.story, target=value))
        for n, outcome in [(0, "loss"), (10, "win")]:
            self.series(outcome)
            card = dict(self.story, target=dict(target, minWins=n, maxWins=n))
            self.assertEqual(brief(self.root, card)["strength"]["result"], "within")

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

    @unittest.skipUnless(shutil.which("ffmpeg"), "FFmpeg is needed for replay export")
    def test_long_startup_is_trimmed_before_replay(self):
        # A busy software renderer can stay black longer than the old 15-second probe.
        source = self.root / "round-01/fight.mkv"
        subprocess.run([
            "ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i",
            "color=black:s=160x120:r=5:d=20,drawbox=color=white:t=fill:enable='gte(t,17)'",
            "-c:v", "libx264", "-g", "5", str(source),
        ], check=True)
        replay(self.root, self.root, 1)
        pixel = subprocess.check_output([
            "ffmpeg", "-loglevel", "error", "-ss", "0.5", "-i", str(self.root / "round-01.mp4"),
            "-vf", "scale=1:1", "-pix_fmt", "gray", "-frames:v", "1", "-f", "rawvideo", "-",
        ])
        self.assertEqual(len(pixel), 1)
        self.assertGreater(pixel[0], 200)

    def test_offline_render_treats_story_as_text(self):
        b = brief(self.root, dict(self.story, scene="</script><script>alert(1)</script>"))
        page = render(review(b))
        self.assertNotIn("<script>alert", page)
        self.assertIn(b["reviewId"], page)
        self.assertNotIn("@review@", page)
