"""Run or verify a Character Engine Kung Fu Man benchmark."""

import argparse
import json
from pathlib import Path
import subprocess
import sys
import tempfile
from .preflight import gate, prepare_kit
from .report import snapshot, summarize, write_report
from .runner import run_series
from .story import validate_story


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    for name in ["prepare", "check", "smoke", "run"]:
        command = commands.add_parser(name)
        command.add_argument("--game", required=True, type=Path)
        command.add_argument("--fighter", required=True, type=Path)
        if name == "prepare":
            command.add_argument("--reactions", type=Path)
        else:
            command.add_argument("--profile", required=True, type=Path)
        if name != "check":
            command.add_argument("--out", type=Path, required=True)
            command.add_argument("--record", action="store_true")
        if name in ("smoke", "run"):
            command.add_argument("--story", type=Path, help="Save the story card before CPU play")
        if name == "run":
            command.add_argument("--jobs", type=int, choices=range(1, 5), default=1)
    commands.add_parser("verify").add_argument("directory", type=Path)
    args = parser.parse_args()
    try:
        if args.command == "verify":
            manifest = json.loads((args.directory / "manifest.json").read_text())
            report = summarize(args.directory, manifest)
            if report != json.loads((args.directory / "report.json").read_text()):
                raise ValueError("Report does not match saved inputs")
            output = report["summary"]
        elif args.command == "prepare":
            output = prepare_kit(args.game.resolve(), args.fighter.resolve(), args.out.resolve(),
                                 args.reactions, args.record)
        else:
            profile = json.loads(args.profile.read_text())
            game, fighter = args.game.resolve(), args.fighter.resolve()
            smoke = args.command == "smoke"
            manifest = snapshot(game, fighter, profile, smoke=smoke)
            if args.command == "check":
                with tempfile.TemporaryDirectory() as tmp:
                    output = gate(game, fighter, Path(tmp) / "checks")
                output.update(manifest)
            else:
                if args.story:
                    manifest["story"] = validate_story(json.loads(args.story.read_text()), profile)
                root = args.out.resolve()
                if root.is_relative_to(game) or root.is_relative_to(fighter):
                    raise ValueError("Use a new output directory outside the game and fighter")
                root.mkdir(parents=True)
                checked = gate(game, fighter, root / "preflight", args.record)
                if any(checked[k] != manifest[k] for k in ("fighterFiles", "opponentFiles", "runtime")):
                    raise ValueError("Build changed since benchmark snapshot")
                (root / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
                run_series(game, fighter, root, getattr(args, "jobs", 1), args.record, smoke=smoke)
                after = snapshot(game, fighter, profile, smoke=smoke)
                if args.story:
                    after["story"] = validate_story(json.loads(args.story.read_text()), profile)
                if after != manifest:
                    raise ValueError("Game, fighter or story changed during run")
                output = write_report(root, manifest)
        print(json.dumps(output, indent=2))
    except (
        ValueError,
        OSError,
        KeyError,
        TypeError,
        RuntimeError,
        subprocess.SubprocessError,
    ) as e:
        sys.exit(f"Benchmark stopped: {e}")


if __name__ == "__main__":
    main()
