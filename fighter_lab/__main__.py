"""Prepare a private Fighter Lab review from a verified ten-round series."""

import argparse
from base64 import b64encode
import json
from pathlib import Path
import re
import shutil
import subprocess

from . import brief, read, review

HERE = Path(__file__).resolve().parent


def render(result, portrait=None, replays=False):
    page = (HERE / "index.html").read_text(encoding="utf-8")
    for face in ("anton", "manrope"):
        font = HERE.parent / "docs" / "fonts" / (face + ".woff2")
        page = page.replace("@" + face + "@", b64encode(font.read_bytes()).decode())
    image = ""
    if portrait:
        kind = portrait.suffix[1:].lower()
        if kind not in ("png", "webp", "jpg", "jpeg"):
            raise ValueError("Use PNG, JPEG or WebP artwork")
        image = "data:image/" + kind + ";base64," + b64encode(portrait.read_bytes()).decode()
    payload = json.dumps(dict(result, portrait=image, replays=replays)).replace("<", r"\u003c")
    return page.replace("@review@", payload)


def replay(root, media, number):
    name = f"round-{number:02d}"
    source = root / name / "fight.mkv"
    # Concurrent software renders can spend over 20 seconds on a black screen.
    # Stop at the first transition. Ignore any later fades during gameplay.
    probe = subprocess.run(
        ["ffmpeg", "-nostdin", "-threads", "1", "-t", "75", "-i", str(source),
         "-vf", "scale=160:-2,blackdetect=d=0.5,metadata=mode=select:key=lavfi.black_end",
         "-frames:v", "1",
         "-an", "-f", "null", "-"], stderr=subprocess.PIPE, check=True, text=True,
    )
    black = re.search(r"black_start:0 black_end:([0-9.]+)", probe.stderr)
    start = black[1] if black and float(black[1]) < 74.9 else "0"
    cmd = ["ffmpeg", "-nostdin", "-loglevel", "error", "-ss", start, "-i", str(source)]
    subprocess.run(cmd + ["-an", "-c:v", "copy", "-movflags", "+faststart",
                          str(media / (name + ".mp4"))], check=True)
    poster = media / (name + ".jpg")
    for offset in ("5", "0"):
        frame = subprocess.run(
            cmd + ["-ss", offset, "-frames:v", "1", "-c:v", "mjpeg", "-f", "image2pipe", "-"],
            capture_output=True, check=offset == "0",
        )
        if frame.returncode == 0 and frame.stdout:
            poster.write_bytes(frame.stdout)
            return
    raise ValueError(f"No replay image for {name}")


def build(args):
    data = brief(args.directory, read(args.story), args.baseline)
    result = review(data, read(args.advice) if args.advice else None,
                    read(args.decision) if args.decision else None)
    page = render(result, args.portrait, args.replays)
    out = args.out.resolve()
    sources = {"media": args.directory}
    if args.baseline:
        sources["baseline"] = args.baseline
    if any(out.is_relative_to(root.resolve()) for root in sources.values()):
        raise ValueError("Keep the review outside the evidence directory")
    out.mkdir(parents=True, exist_ok=False)
    for name, obj in (("brief", data), ("review", result)):
        (out / (name + ".json")).write_text(json.dumps(obj, indent=2) + "\n", encoding="utf-8")
    for license_file in (HERE.parent / "docs" / "fonts").glob("*-OFL.txt"):
        shutil.copyfile(license_file, out / license_file.name)
    if args.replays:
        for name, root in sources.items():
            media = out / name
            media.mkdir()
            for row in data["rounds"]:
                replay(root, media, row["round"])
    (out / "index.html").write_text(page, encoding="utf-8")
    print(result["status"], out / "index.html")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, help="kfm-benchmark/1 evidence")
    parser.add_argument("--baseline", type=Path, help="Earlier ten-round evidence for the unchanged build")
    parser.add_argument("--story", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True, help="New review folder")
    parser.add_argument("--advice", type=Path, help="AI response to brief.json")
    parser.add_argument("--decision", type=Path, help="Creator JSON exported by Fighter Lab")
    parser.add_argument("--portrait", type=Path, help="Optional character cutout")
    parser.add_argument("--replays", action="store_true", help="Remux recorded fights with ffmpeg")
    try:
        build(parser.parse_args())
    except (OSError, ValueError, TypeError, KeyError, subprocess.SubprocessError) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
