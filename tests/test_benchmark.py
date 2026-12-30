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

    def match(self, n, winner=0):
        side = (n - 1) % 2
        names = ["Kung Fu Man"] * 2
        names[side] = "od_arin"
        fields = [
            ("LastRound", 1),
            ("MatchTime", 123),
            ("WinSide", winner),
            ("RoundTime", 5940),
            ("Draws", int(winner == -1)),
        ]
        for i in (0, 1):
            fields.extend(
                [
                    ("Name", names[i]),
                    ("AILevel", 8),
                    ("Life", 99 if i == winner else 0),
                    ("LifeMax", 1000),
                    ("Win", i == winner),
                    ("WinKO", i == winner),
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

    def test_first_fight_has_its_own_format_and_no_benchmark_credit(self):
        m = dict(format=report.SMOKE, settings=dict(report.SETTINGS, rounds=1),
                 profile=self.p, sprites={"required": 63, "throw": 11})
        folder = self.root / "round-01"
        folder.mkdir()
        (folder / "result.txt").write_text(self.match(1))
        (folder / "engine.log").write_text(self.trace(1))
        summary = report.write_report(self.root, m)
        self.assertEqual((summary["wins"], summary["losses"]), (1, 0))
        html = (self.root / "review.html").read_text()
        self.assertIn("benchmark pending", html)
        self.assertIn("1/1", html)
        self.assertNotIn("/10", html)
        with self.assertRaises(ValueError):
            report.summarize(self.root, dict(m, format=report.FORMAT))
        with self.assertRaises(ValueError):
            report.summarize(self.root, dict(m, settings=report.SETTINGS))
        (folder / "result.txt").write_text(self.match(1).replace("Kung Fu Man", "Tavi"))
        with self.assertRaises(ValueError):
            report.summarize(self.root, m)

    def test_round_defaults_to_install_kfm_and_keeps_explicit_previews(self):
        import runpy
        from unittest.mock import patch

        game, root = self.root / "game", self.root / "export"
        for base, name in [(game, "kfm"), (root, "kfm"), (root, "renzo_sol"), (root, "renzo_tide")]:
            folder = base / "chars" / name
            folder.mkdir(parents=True)
            (folder / (name + ".def")).write_text(base.name)
        (game / "Ikemen_GO_Linux").touch()
        script = "examples/renzo/ikemen/round.py"
        args = [script, str(game), "--root", str(root)]

        def launch(cmd, cwd, **kwargs):
            name = cmd[cmd.index("-p2") + 1]
            self.assertEqual((cwd / "chars" / name / (name + ".def")).read_text(),
                             "game" if name == "kfm" else "export")
            log = self.match(1).replace("od_arin", "renzo_sol")
            if name != "kfm":
                log = log.replace("Kung Fu Man", name)
            (cwd / "round.txt").write_text(log)

        with patch("subprocess.run", side_effect=launch) as run:
            with patch("sys.argv", args):
                runpy.run_path(script)
            self.assertTrue((root / "renzo_sol-vs-kfm.txt").exists())
            with patch("sys.argv", args + ["--p2", "renzo_tide"]):
                runpy.run_path(script)
            self.assertTrue((root / "renzo_sol-vs-renzo_tide.txt").exists())
            (game / "chars/kfm/kfm.def").unlink()
            with patch("sys.argv", args), patch("sys.stderr"), self.assertRaises(SystemExit):
                runpy.run_path(script)
            self.assertEqual(run.call_count, 2)
