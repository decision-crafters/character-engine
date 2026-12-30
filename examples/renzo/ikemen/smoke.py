"""Run on a private Xvfb display with an assembled, trusted Ikemen GO Linux install."""

import argparse
import ctypes
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import time

parser = argparse.ArgumentParser()
parser.add_argument("game", type=Path)
pair = parser.add_mutually_exclusive_group(required=True)
pair.add_argument("--renzo-pair", action="store_true", help="Script the Sol/Tide moveset regression")
pair.add_argument(
    "--three",
    nargs=2,
    choices=["bennu", "kaia", "sable", "anvil", "lotus", "renzo"],
    metavar=("P1", "P2"),
)
args = parser.parse_args()
out = Path("out/three" if args.three else "out/ikemen").resolve()
tags = args.three or ["sol", "tide"]
players = [("tf_" if args.three else "renzo_") + tag for tag in tags]
if players[0] == players[1]:
    parser.error("Use two different characters")
keys = [["a", "s", "d", "z", "x", "c"], ["r", "t", "y", "f", "g", "h"]]
actions = [200, 210, 220, 1000, 1100, 1200]
trace = """
[Statedef -2]
[State -2, Observe only]
type = PrintToConsole
trigger1 = 1
ignorehitpause = 1
text = "TRACE {tag} %d %d %d %d %d %d %d %d %d"
params = GameTime, RoundState, StateNo, Time, Life, NumProj, Floor(P2Dist X), Floor(Pos Y), Ctrl
"""


def prepare(dest):
    for name in [
        "data",
        "external",
        "font",
        "stages",
        "sound",
        "video",
        "chars",
        "lib",
    ]:
        src = args.game / name
        if src.is_dir():
            shutil.copytree(
                src,
                dest / name,
                ignore=shutil.ignore_patterns(*players),
            )
    shutil.copy2(args.game / "Ikemen_GO_Linux", dest)
    for name, tag in zip(players, tags):
        shutil.copytree(out / "chars" / name, dest / "chars" / name)
        with (dest / "chars" / name / (name + ".cns")).open("a") as f:
            f.write(trace.format(tag=tag))


def run(game, log):
    x11 = ctypes.CDLL("libX11.so.6")
    xtest = ctypes.CDLL("libXtst.so.6")
    x11.XOpenDisplay.restype = ctypes.c_void_p
    d = ctypes.c_void_p(x11.XOpenDisplay(None))
    if not d:
        raise RuntimeError("Use a private Xvfb display")

    def key(k, down):
        code = x11.XKeysymToKeycode(d, x11.XStringToKeysym(k.encode()))
        if not code or not xtest.XTestFakeKeyEvent(d, code, int(down), 0):
            raise RuntimeError("XTest failed for " + k)
        x11.XFlush(d)

    # Read both players at the same game tick. Input timing follows the engine, not wall time.
    current = {}
    history = []

    def wait(predicate, limit=200):
        start = current.get(tags[0], [0])[0]
        deadline = time.monotonic() + 18
        while time.monotonic() < deadline and game.poll() is None:
            pos = log.tell()
            line = log.readline()
            if line and not line.endswith("\n"):
                log.seek(pos)
                time.sleep(0.001)
                continue
            if not line:
                time.sleep(0.002)
                continue
            if not line.startswith("TRACE "):
                continue
            _, who, *values = line.split()
            current[who] = list(map(int, values))
            if len(current) < 2 or current[tags[0]][0] != current[tags[1]][0]:
                continue
            a, b = current[tags[0]], current[tags[1]]
            history.append([a, b])
            if predicate(a, b):
                return
            if a[0] - start > limit:
                break
        raise RuntimeError(
            f"Expected game event missing after {start}. Last states {current}"
        )

    def advance(n):
        t = current[tags[0]][0]
        wait(lambda a, b: a[0] >= t + n)

    def tap(k):
        key(k, True)
        advance(4)
        key(k, False)

    def ready():
        wait(lambda a, b: a[1] == 2 and a[8] and b[8] and a[2] == b[2] == 0, 500)

    def move_to(side, distance):
        short = current[tags[0]][6] < distance
        k = (["Left", "l"] if short else ["Right", "j"])[side]
        key(k, True)
        wait(lambda a, b: a[6] >= distance if short else a[6] <= distance, 130)
        key(k, False)
        ready()
        advance(7)

    results = []
    ready()
    advance(15)
    # (side, keyboard index, state, starting distance, projectile, airborne)
    cases = []
    if args.three:
        for side, tag in enumerate(tags):
            report = json.loads((out / tag / "report.json").read_text())
            for move in report["moves"]:
                shot = bool(move.get("shot"))
                launch = bool(move.get("launch"))
                button = "xyzabc".index(move["button"])
                cases.append((side, button, move["id"], 110 if shot else 47, shot, launch))
    else:
        for button in [3, 4, 0, 1, 2, 5]:
            for side in [0, 1]:
                distance = [60, 54, 61, 145, 118, 49][button]
                cases.append((side, button, actions[button], distance, button == 3, button == 5))

    for side, button, state, distance, shot, launch in cases:
        ready()
        move_to(side, distance)
        before = current[tags[1 - side]][4]
        start = len(history)
        k = keys[side][button]
        key(k, True)
        try:
            wait(lambda a, b: (a, b)[side][2] == state, 25)
        finally:
            key(k, False)
        advance(43)
        ready()
        events = [pair[side] for pair in history[start:]]
        damage = before - current[tags[1 - side]][4]
        result = dict(
            fighter=tags[side],
            state=state,
            damage=damage,
            launched=min(e[7] for e in events) < 0,
            projectile=any(e[5] for e in events),
        )
        print(result, flush=True)
        results.append(result)
        assert any(e[2] == state for e in events)
        assert damage > 0
        assert result["projectile"] == shot
        assert result["launched"] == launch
        assert current[tags[side]][7] == 0
    if args.three:
        path = out / ("-vs-".join(players) + "-inputs.json")
        path.write_text(json.dumps(results, indent=2) + "\n")
        return
    ready()
    move_to(0, 48)
    start = len(history)
    tap("a")
    wait(lambda a, b: b[2] == 5000)
    advance(6)
    tap("s")
    wait(lambda a, b: a[2] == 210)
    wait(lambda a, b: a[3] >= 9)
    tap("x")
    wait(lambda a, b: a[2] == 1100)
    ready()
    chain = [pair[0][2] for pair in history[start:]]
    assert 0 not in chain[chain.index(200) : chain.index(1100)]
    print("Verified jab to cross to dash cancel", flush=True)

    # A frozen landing action can make the engine wait for its forced-win timeout.
    for _ in range(6):
        ready()
        key("z", True)
        try:
            wait(lambda a, b: a[2] == 1000, 25)
        finally:
            key("z", False)
        life = current[tags[1]][4]
        wait(lambda a, b: b[4] < life)
        advance(4)
        if current[tags[1]][4] == 0:
            break
    assert current[tags[1]][4] == 0
    ko = current[tags[0]][0]
    wait(lambda a, b: b[2] == 5150, 250)
    wait(lambda a, b: a[2] == 180, 180)
    elapsed = current[tags[0]][0] - ko
    assert elapsed < 300
    print("Victory pose confirmed after knockout", elapsed, flush=True)
    report = dict(attacks=results, cancel=[200, 210, 1100], victoryTicks=elapsed)
    (out / "checks.json").write_text(json.dumps(report, indent=2) + "\n")


with tempfile.TemporaryDirectory(dir=out) as location:
    dest = Path(location)
    prepare(dest)
    path = out / "smoke.log"
    with path.open("w") as stdout, path.open() as log:
        game = subprocess.Popen(
            [
                "./Ikemen_GO_Linux",
                "-p1",
                players[0],
                "-p2",
                players[1],
                "-s",
                "stages/stage0.def",
                "-rounds",
                "1",
                "-nomusic",
                "-nojoy",
                "-windowed",
                "-width",
                "960",
                "-height",
                "720",
            ],
            cwd=dest,
            stdout=stdout,
            stderr=subprocess.STDOUT,
        )
        try:
            run(game, log)
        finally:
            game.terminate()
            game.wait(timeout=5)
