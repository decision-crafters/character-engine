"""Prepare a new kit, or gate an existing one without editing the source."""
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

from .report import identity
from .throws import check_throws


def save(path, data):
    path.write_text(json.dumps(data, indent=2) + "\n")


def scan(fighter, output, *, strict):
    cmd = [sys.executable, "-m", "fightcheck", "scan", str(fighter), "--json"]
    result = subprocess.run(cmd + (["--strict"] if strict else []), capture_output=True, text=True)
    if not result.stdout:
        raise RuntimeError("FightCheck required. " + result.stderr.strip())
    data = json.loads(result.stdout)
    save(output, data)
    if data.get("format") != "fightcheck-scan/1" or len(data["fighters"]) != 1:
        raise ValueError("Expected one FightCheck result")
    item = data["fighters"][0]
    if item["folder"] != fighter.name or item["errors"] or result.returncode or (
        strict and (item["warnings"] or item["status"] != "pass")
    ):
        raise ValueError("FightCheck stopped: " + "; ".join(item["errors"] + item["warnings"]))
    return item


def gate(game, fighter, folder, record=False):
    folder.mkdir(parents=True)
    item = scan(fighter, folder / "fightcheck.json", strict=True)
    before = identity(game, fighter, item["name"])
    required = {"required": 63, "throw": 11, "missing": []}
    if before["sprites"] != required or any(item["sprites"][k] != v for k, v in required.items()):
        raise ValueError("Incomplete reaction sprites")
    if before["fighterFiles"] != item["files"]:
        raise ValueError("FightCheck scanned a different build")
    throws = check_throws(game, fighter, folder, record)
    if identity(game, fighter, item["name"]) != before:
        raise ValueError("Fighter or game changed during throw checks")
    report = dict(format="fighter-preflight/1", status="pass", fightcheck=item["status"],
                  buildSha256=item["buildSha256"], throws=throws, **before)
    save(folder / "report.json", report)
    return report


def normalize_legacy(folder):
    """Only rewrite known Character Engine template lines, never arbitrary triggers."""
    cmd = folder / (folder.name + ".cmd")
    cns = folder / (folder.name + ".cns")
    if cmd.is_file():
        old = cmd.read_bytes()
        new = re.sub(
            rb"(?m)^(trigger2 = AILevel && )P2Dist X = \[(\d+),(\d+)\]( && Random < \d+ \* AILevel\r?)$",
            rb"\1P2Dist X >= \2 && P2Dist X <= \3\4", old)
        if new != old:
            cmd.write_bytes(new)
    if cns.is_file():
        old = cns.read_bytes()
        new = re.sub(
            rb"(?m)^(\[Statedef 180\]\r?\ntype = S\r?\nmovetype = I\r?\nphysics = S\r?\n"
            rb"ctrl = 0\r?\nanim = 180\r?\nvelset = 0,0)(\r?\n)(?=\s*(?:\[Statedef |\Z))",
            rb"\1\2\2[State 180, Hold victory pose]\2type = Null\2trigger1 = 1\2", old)
        if new != old:
            cns.write_bytes(new)


def prepare_kit(game, fighter, out, reactions=None, record=False):
    """Ship only a checked copy. Preserve diagnostics outside the character directory."""
    if not out.name or out.is_relative_to(game) or out.is_relative_to(fighter):
        raise ValueError("Choose a separate export directory")
    dest = out / fighter.name
    evidence = out.with_name(out.name + ".checks") / fighter.name
    if evidence.is_relative_to(fighter) or evidence.is_relative_to(game):
        raise ValueError("Choose a checks folder outside the game and fighter")
    if dest.exists() or dest.is_symlink() or evidence.exists():
        raise FileExistsError("Use a fresh export directory, existing fighter or evidence found")
    evidence.mkdir(parents=True)
    original = scan(fighter, evidence / "before.json", strict=False)
    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out) as tmp:
        candidate = Path(tmp) / fighter.name
        shutil.copytree(fighter, candidate)
        if original["sprites"]["missing"]:
            manifest = reactions or fighter.with_name(fighter.name + ".reactions") / "reactions.json"
            if not manifest.is_file():
                raise ValueError(f"Missing reviewed poses. Supply --reactions or {manifest}")
            script = Path(__file__).resolve().parents[1] / "src/exporters/mugen/reactions.mjs"
            name = fighter.name + ".sff"
            rebuilt = Path(tmp) / name
            subprocess.run(["node", str(script), str(fighter / name), str(manifest),
                            str(rebuilt)], check=True, stdout=sys.stderr)
            rebuilt.replace(candidate / name)
        normalize_legacy(candidate)
        report = gate(game, candidate, evidence / "preflight", record)
        candidate.rename(dest)
    return dict(fighter=str(dest), checks=str(evidence), status=report["status"],
                buildSha256=report["buildSha256"])
