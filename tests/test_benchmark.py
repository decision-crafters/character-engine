from copy import deepcopy
import json
from pathlib import Path
import tempfile
import unittest

from benchmark import report
from benchmark.runner import prepare


class BenchmarkTests(unittest.TestCase):
    def setUp(self):
        self.p = json.loads(Path("examples/the-open-door/arin.profile.json").read_text())
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)

    def match(self, n):
        side = (n - 1) % 2
        names = ["Kung Fu Man"] * 2
        names[side] = "od_arin"
        fields = [
            ("LastRound", 1),
            ("MatchTime", 123),
            ("WinSide", 0),
            ("RoundTime", 5940),
            ("Draws", 0),
        ]
        for i in (0, 1):
            fields.extend(
                [
                    ("Name", names[i]),
                    ("AILevel", 8),
                    ("Life", [99, 0][i]),
                    ("LifeMax", 1000),
                    ("Win", not i),
                    ("WinKO", not i),
                ]
            )
        return "\n".join(f'["{k}"] => {json.dumps(v)}' for k, v in fields)

    def trace(self, n):
        return "".join(
            f"CEFRAME\t{t + n}\t{s}\t{state}\t{state}\t99\t10\t{combo}\t{hit}\t0\t{ctrl}\n"
            for t, (state, combo, hit, ctrl) in enumerate(
                [
                    (150, 0, 0, 0),
                    (5001, 0, 0, 0),
                    (0, 0, 0, 1),
                    (1000, 12, 1, 0),
                    (1000, 12, 2, 0),
                    (3000, 0, 0, 0),
                    (3100, 0, 0, 0),
                ]
            )
            for s in [1, 2]
        )

    def test_identity_and_rules(self):
        self.assertEqual(report.result(self.match(2), self.p, 2)["outcome"], "loss")
        for text in [
            self.match(1),
            self.match(2).replace("=> 8", "=> 1"),
            self.match(2).replace("=> 99", "=> 0"),
            self.match(2).replace("5940", "30"),
        ]:
            with self.assertRaises(ValueError):
                report.result(text, self.p, 2)

    def test_no_power_style_and_mappings(self):
        low = dict(
            self.p, combo="low", comboTarget=2, powerUp="off", powerStates=[], poweredStates=[]
        )
        self.assertEqual(report.validate_profile(low), low)
        for p in [
            dict(low, powerStates=[3000]),
            dict(low, comboTarget=0),
            dict(self.p, powerStates=[1000]),
            dict(self.p, folder="../kit"),
        ]:
            with self.assertRaises(ValueError):
                report.validate_profile(p)

    def test_series_requires_ten_distinct_rounds_and_observes_moves_once(self):
        m = dict(
            format=report.FORMAT,
            settings=report.SETTINGS,
            profile=self.p,
            sprites={"required": 63, "throw": 11},
        )
        for n in range(1, 11):
            d = self.root / f"round-{n:02d}"
            d.mkdir()
            (d / "result.txt").write_text(self.match(n))
            (d / "engine.log").write_text(self.trace(n))
        before = deepcopy(m)
        data = report.summarize(self.root, m)
        self.assertEqual(before, m)
        self.assertEqual(data["summary"]["winsBySide"], [5, 0])
        self.assertEqual(data["summary"]["specialConnections"], 10)
        self.assertFalse(data["observed"]["poweredMove"])
        self.assertTrue(data["observed"]["recovery"])
        self.assertTrue(data["observed"]["guard"])
        self.assertEqual(data["review"], "manual-review-required")
        for text in [self.trace(1), "Panic: crash", ""]:
            (d / "engine.log").write_text(text)
            with self.assertRaises(ValueError):
                report.summarize(self.root, m)
        (d / "result.txt").unlink()
        with self.assertRaises(FileNotFoundError):
            report.summarize(self.root, m)

    def test_observer_changes_only_private_copy(self):
        game = self.root / "game"
        fighter = self.root / "od_arin"
        dest = self.root / "dest"
        dest.mkdir()
        fighter.mkdir()
        (game / "chars/kfm").mkdir(parents=True)
        (game / "Ikemen_GO_Linux").touch()
        lua = Path("external/script/debug.lua")
        (game / lua).parent.mkdir(parents=True)
        (game / lua).write_text("function loop()\nend")
        prepare(game, fighter, dest)
        self.assertIn("CEFRAME", (dest / lua).read_text())
        self.assertNotIn("CEFRAME", (game / lua).read_text())
