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
args = parser.parse_args()
out = Path("out/ikemen").resolve()
tags = ["sol", "tide"]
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
                ignore=shutil.ignore_patterns("renzo_sol", "renzo_tide"),
            )
    shutil.copy2(args.game / "Ikemen_GO_Linux", dest)
    for tag in tags:
        name = "renzo_" + tag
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
        start = current.get("sol", [0])[0]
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
            if len(current) < 2 or current["sol"][0] != current["tide"][0]:
                continue
            a, b = current["sol"], current["tide"]
            history.append([a, b])
            if predicate(a, b):
                return
            if a[0] - start > limit:
                break
        raise RuntimeError(
            f"Expected game event missing after {start}. Last states {current}"
        )

    def advance(n):
        t = current["sol"][0]
        wait(lambda a, b: a[0] >= t + n)

    def tap(k):
        key(k, True)
        advance(4)
        key(k, False)

    def ready():
        wait(lambda a, b: a[1] == 2 and a[8] and b[8] and a[2] == b[2] == 0, 500)

    def move_to(side, distance):
        short = current["sol"][6] < distance
        k = (["Left", "l"] if short else ["Right", "j"])[side]
        key(k, True)
        wait(lambda a, b: a[6] >= distance if short else a[6] <= distance, 130)
        key(k, False)
        ready()
        advance(7)

    results = []
    ready()
    advance(15)
    for button in [3, 4, 0, 1, 2, 5]:
        for side in [0, 1]:
            ready()
            move_to(side, [60, 54, 61, 145, 118, 49][button])
            before = current[tags[1 - side]][4]
            start = len(history)
            k = keys[side][button]
            key(k, True)
            try:
                wait(lambda a, b: (a, b)[side][2] == actions[button], 25)
            finally:
                key(k, False)
            advance(43)
            ready()
            events = [pair[side] for pair in history[start:]]
            damage = before - current[tags[1 - side]][4]
            result = dict(
                fighter=tags[side],
                state=actions[button],
                damage=damage,
                launched=min(e[7] for e in events) < 0,
                projectile=any(e[5] for e in events),
            )
            print(result, flush=True)
            results.append(result)
            assert any(e[2] == actions[button] for e in events)
            assert damage > 0
            assert result["projectile"] == (button == 3)
            assert result["launched"] == (button == 5)
            assert current[tags[side]][7] == 0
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
        life = current["tide"][4]
        wait(lambda a, b: b[4] < life)
        advance(4)
        if current["tide"][4] == 0:
            break
    assert current["tide"][4] == 0
    ko = current["sol"][0]
    wait(lambda a, b: b[2] == 5150, 250)
    wait(lambda a, b: a[2] == 180, 180)
    elapsed = current["sol"][0] - ko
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
                "renzo_sol",
                "-p2",
                "renzo_tide",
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
