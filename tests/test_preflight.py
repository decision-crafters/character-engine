import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from benchmark import preflight, throws


def trace():
    # 13 elements span the lift and release. Damage varies with fighter defense.
    rows = [
        throws.Frame(i, 810, 820 if i < 12 else 821, 820, i,
                     800 if i < 12 else 715, 0, 45, 0, 0, 0)
        for i in range(1, 14)
    ]
    for state in [5100, 5110, 5120, 0, 20]:
        rows.append(throws.Frame(len(rows)+1, 0, state, state, 1, 715,
                                 int(state == 0), 109 if state == 20 else 110, 0, 0, 0))
    return rows


class ThrowTests(unittest.TestCase):
    def test_damage_depends_on_fighter(self):
        result = throws.assess(trace())
        self.assertEqual(result["damage"], 85)
        self.assertEqual(result["elements"], list(range(1, 14)))

    def test_incomplete_or_cpu_controlled_throw_is_rejected(self):
        for i, changes in [(0, dict(cpu2=8)), (5, dict(element=5)), (7, dict(tick=55)),
                           (13, dict(state=0)), (15, dict(state=0)), (16, dict(control=0)),
                           (17, dict(x=110)), (17, dict(state=0))]:
            rows = trace()
            rows[i] = rows[i]._replace(**changes)
            with self.subTest(i=i, changes=changes), self.assertRaises(ValueError):
                throws.assess(rows)
        with self.assertRaises(ValueError):
            throws.assess([r._replace(life=800) for r in trace()])

    @patch("benchmark.throws.drill")
    def test_same_location_or_back_throw_is_not_an_edge_check(self, drill):
        for a, b in [(118, 118), (-111, -109)]:
            drill.side_effect = [dict(liftX=43, landingX=a), dict(liftX=79, landingX=b)]
            with self.assertRaises(ValueError):
                throws.check_throws(None, None, Path("."), False)


class GateTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.fighter = self.root / "medic"
        self.fighter.mkdir()
        self.out = self.root / "chars"
        self.game = self.root / "game"
        self.item = dict(name="medic", folder="medic", status="pass", warnings=[], errors=[],
                         sprites=dict(required=63, throw=11, missing=[]), files={"a": "hash"},
                         buildSha256="build")

    def test_normalization_is_narrow_and_idempotent(self):
        cmd = self.fighter / "medic.cmd"
        cns = self.fighter / "medic.cns"
        trigger = "trigger2 = AILevel && P2Dist X = [86,148] && Random < 9 * AILevel"
        custom = "trigger1 = P2Dist X = [10,20] && ctrl"
        cmd.write_text(trigger + "\n" + custom)
        victory = "[Statedef 180]\ntype = S\nmovetype = I\nphysics = S\nctrl = 0\nanim = 180\nvelset = 0,0\n"
        cns.write_text(victory+"\n[Statedef 3000]\n")
        for _ in range(2):
            preflight.normalize_legacy(self.fighter)
            self.assertEqual(cmd.read_text(), trigger.replace("= [86,148]", ">= 86 && P2Dist X <= 148") + "\n" + custom)
            self.assertEqual(cns.read_text().count("type = Null"), 1)
        authored = victory + "\n[State 180, Custom]\ntype = PlaySnd\n"
        cns.write_text(authored)
        preflight.normalize_legacy(self.fighter)
        self.assertEqual(cns.read_text(), authored)

    @patch("benchmark.preflight.check_throws")
    @patch("benchmark.preflight.subprocess.run")
    def test_fightcheck_warning_blocks_runtime(self, run, drill):
        self.item.update(status="warn", warnings=["check poses"])
        run.return_value.stdout = json.dumps({"format":"fightcheck-scan/1", "fighters":[self.item]})
        run.return_value.returncode = 0
        with self.assertRaisesRegex(ValueError, "check poses"):
            preflight.gate(self.game, self.fighter, self.out)
        self.assertIn("--strict", run.call_args.args[0])
        drill.assert_not_called()

    @patch("benchmark.preflight.scan")
    @patch("benchmark.preflight.check_throws")
    @patch("benchmark.preflight.identity")
    def test_incomplete_coverage_or_changed_build_never_passes(self, identity, drill, scan):
        scan.return_value = self.item
        initial = dict(fighterFiles=self.item["files"], sprites=self.item["sprites"])
        identity.return_value = dict(initial, sprites=dict(required=62, throw=11, missing=["5020,0"]))
        with self.assertRaisesRegex(ValueError, "Incomplete"):
            preflight.gate(self.game, self.fighter, self.out)
        drill.assert_not_called()
        identity.side_effect = [initial, dict(initial, fighterFiles={})]
        with self.assertRaisesRegex(ValueError, "changed"):
            preflight.gate(self.game, self.fighter, self.root / "second")
        self.assertFalse((self.root / "second/report.json").exists())

    @patch("benchmark.preflight.scan")
    @patch("benchmark.preflight.gate")
    def test_no_export_on_missing_art_or_failed_throw(self, gate, scan):
        source = self.fighter / "medic.sff"
        source.write_bytes(b"unmodified")
        scan.return_value = dict(sprites=dict(missing=["5000,0"]))
        with self.assertRaisesRegex(ValueError, "Missing reviewed poses"):
            preflight.prepare_kit(self.game, self.fighter, self.out)
        gate.assert_not_called()
        self.assertFalse((self.out / "medic").exists())
        scan.return_value = self.item
        gate.side_effect = ValueError("No release")
        with self.assertRaisesRegex(ValueError, "No release"):
            preflight.prepare_kit(self.game, self.fighter, self.root / "second")
        self.assertFalse((self.root / "second/medic").exists())
        self.assertEqual(source.read_bytes(), b"unmodified")

    @patch("benchmark.__main__.run_series")
    @patch("benchmark.__main__.gate", side_effect=ValueError("No release"))
    @patch("benchmark.__main__.snapshot", return_value={})
    def test_smoke_and_series_blocked_before_cpu_start(self, snapshot, gate, run):
        from benchmark.__main__ import main
        profile = self.root / "example.json"
        profile.write_text("{}")
        for mode in ("smoke", "run"):
            argv = ["benchmark", mode, "--game", str(self.game), "--fighter", str(self.fighter),
                    "--profile", str(profile), "--out", str(self.root / mode)]
            with patch("sys.argv", argv), self.assertRaisesRegex(SystemExit, "No release"):
                main()
            self.assertFalse((self.root / mode / "manifest.json").exists())
        self.assertEqual(gate.call_count, 2)
        run.assert_not_called()
