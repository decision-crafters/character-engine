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
parser.add_argument("--p2", default="kfm", help="Stock kfm by default, or an exported opponent for visual review")
parser.add_argument("--root", type=Path, default=Path("out/ikemen"))
args = parser.parse_args()
players = [args.p1, args.p2]
if not all(re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]*", name) for name in players):
    parser.error("Expected character folder names")
if args.p1.lower() == "kfm":
    parser.error("Use the exported challenger as P1")
if args.p2.lower() == "kfm":
    players[1] = args.p2 = "kfm"
if args.p2 == "kfm" and not (args.game / "chars/kfm/kfm.def").is_file():
    parser.error("Stock Kung Fu Man missing from game/chars/kfm")
stem = "-vs-".join(players)
with tempfile.TemporaryDirectory() as tmp:
    dest = Path(tmp)
    for entry in ["data", "external", "font", "stages", "sound", "video", "lib"]:
        src = args.game / entry
        if src.is_dir():
            shutil.copytree(src, dest / entry)
    shutil.copy2(args.game / "Ikemen_GO_Linux", dest)
    for name in set(players):
        source = args.game if name == "kfm" else args.root
        shutil.copytree(source / "chars" / name, dest / "chars" / name)
    cmd = [
        "./Ikemen_GO_Linux", "-p1", args.p1, "-p2", args.p2, "-p1.ai", "8", "-p2.ai", "8",
        "-s", "stages/stage0.def", "-rounds", "1", "-time", "99", "-nomusic",
        "-nojoy", "-windowed", "-width", "960", "-height", "720", "-log", "round.txt",
    ]
    log = args.root / (stem + ".log")
    with log.open("w") as stream:
        subprocess.run(cmd, cwd=dest, check=True, timeout=150, stdout=stream, stderr=subprocess.STDOUT)
    result = (dest / "round.txt").read_text()
    if re.search(r"(?i)\b(?:error|panic|fatal)\b", log.read_text()):
        raise RuntimeError(f"Inspect engine errors in {log}")
    sides = re.findall(r'\["WinSide"\] => (-?\d+)', result)
    if (sides not in (["0"], ["1"], ["-1"]) or
            re.findall(r'\["LastRound"\] => (\d+)', result) != ["1"] or
            re.findall(r'\["AILevel"\] => (\d+)', result) != ["8", "8"] or
            re.findall(r'\["Draws"\] => (\d+)', result) != (["1"] if sides == ["-1"] else ["0"])):
        raise RuntimeError("No completed round")
    expected = ["Kung Fu Man" if name == "kfm" else name for name in players]
    if re.findall(r'\["Name"\] => "([^"]+)"', result) != expected:
        raise RuntimeError("Unexpected fighters")
    (args.root / (stem + ".txt")).write_text(result)
    print(stem, re.findall(r'\["Life"\] => (\d+)', result))
