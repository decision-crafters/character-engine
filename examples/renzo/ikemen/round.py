"""Play one clean CPU round using exported characters and an isolated game copy."""
import argparse
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

parser = argparse.ArgumentParser()
parser.add_argument("game", type=Path)
parser.add_argument("--p1", default="renzo_sol")
parser.add_argument("--p2", default="renzo_tide")
parser.add_argument("--root", type=Path, default=Path("out/ikemen"))
args = parser.parse_args()
players = [args.p1, args.p2]
if not all(re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]*", name) for name in players):
    parser.error("Expected character folder names")
stem = "-vs-".join(players)
with tempfile.TemporaryDirectory() as tmp:
    dest = Path(tmp)
    for entry in ["data", "external", "font", "stages", "sound", "video", "lib", "chars"]:
        src = args.game / entry
        if src.is_dir():
            shutil.copytree(src, dest / entry, ignore=shutil.ignore_patterns(*players))
    shutil.copy2(args.game / "Ikemen_GO_Linux", dest)
    for name in set(players):
        shutil.copytree(args.root / "chars" / name, dest / "chars" / name)
    cmd = [
        "./Ikemen_GO_Linux", "-p1", args.p1, "-p2", args.p2, "-p1.ai", "8", "-p2.ai", "8",
        "-s", "stages/stage0.def", "-rounds", "1", "-time", "45", "-nomusic",
        "-nojoy", "-windowed", "-width", "960", "-height", "720", "-log", "round.txt",
    ]
    log = args.root / (stem + ".log")
    with log.open("w") as stream:
        subprocess.run(cmd, cwd=dest, check=True, timeout=150, stdout=stream, stderr=subprocess.STDOUT)
    result = (dest / "round.txt").read_text()
    if re.search(r"(?i)\b(?:error|panic|fatal)\b", log.read_text()):
        raise RuntimeError(f"Inspect engine errors in {log}")
    if '["LastRound"] => 1' not in result or not re.search(r'\["WinSide"\] => [01]\b',result):
        raise RuntimeError("No completed decisive round")
    if not all(f'["Name"] => "{name}"' in result for name in players):
        raise RuntimeError("Unexpected fighters")
    (args.root / (stem + ".txt")).write_text(result)
    print(stem, re.findall(r'\["Life"\] => (\d+)', result))
