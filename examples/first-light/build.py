"""Build the playable example outside the source tree. Requires Node 24."""
import argparse
import hashlib
from pathlib import Path
import shutil
import subprocess
import zipfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUTPUT = ROOT / "out" / "first-light-build"
ROSTER = ("fl_bennu", "fl_sable", "renzo_sol")


def node(script, *args):
    subprocess.run(["node", HERE / script, *args], cwd=OUTPUT, check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("background", type=Path, help="Local 16:9 stage artwork")
    args = parser.parse_args()
    background = args.background.resolve(strict=True)
    renzo = ROOT / "out/ikemen/chars/renzo_sol"
    if not (renzo / "renzo_sol.sff").is_file():
        parser.error("Run npm run ikemen from the repository root first.")
    kit = OUTPUT / "kit"
    (kit / "stages").mkdir(parents=True, exist_ok=True)
    shutil.copytree(renzo, kit / "chars/renzo_sol", dirs_exist_ok=True)
    for item in ("play.py", "Play.cmd", "README.txt"):
        shutil.copy2(HERE / item, kit / item)
    shutil.copy2(HERE / "shrine.def", kit / "stages")
    shutil.copy2(HERE.parent / "three/LICENSE", kit / "THREE-FIGHTER-LICENSE.txt")
    node("stage.mjs", background)
    node("cast.mjs")
    node("card.mjs")

    # Keep the top of a jump visible below the HUD at widescreen aspect ratios.
    for name in ROSTER:
        path = kit / "chars" / name / (name + ".cns")
        data = path.read_text()
        for before, after in [
            ("jump.neu = 0,-8.4", "jump.neu = 0,-6.3"),
            ("runjump.fwd = 4,-8.1", "runjump.fwd = 4,-6.3"),
            ("ground.velocity = -3.5,-8.2", "ground.velocity = -3.5,-6.5"),
        ]:
            data = data.replace(before, after)
        path.write_text(data)

    game = [f"chars/{name}/{name}.{ext}" for name in ROSTER
            for ext in ("air", "cmd", "cns", "def", "sff", "snd")]
    game.extend(["stages/shrine.def", "stages/shrine.sff"])
    sums = "".join(hashlib.sha256((kit / f).read_bytes()).hexdigest() +
                   "  " + f + "\n" for f in game)
    (kit / "SHA256SUMS.txt").write_text(sums)
    archive = OUTPUT / "First-Light-Anime-Arcade.zip"
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as z:
        for f in game + ["SHA256SUMS.txt", "play.py", "Play.cmd", "README.txt",
                         "First-Light.png", "THREE-FIGHTER-LICENSE.txt"]:
            z.write(kit / f, f)
    print(archive)


if __name__ == "__main__":
    main()
