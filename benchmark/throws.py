"""Stock KFM player-input checks on a private Xvfb display."""
import ctypes
import os
from pathlib import Path
import re
import subprocess
import tempfile
import time
from typing import NamedTuple

from .runner import capture, display, prepare

# Observe both players without writing game state or assigning a winner.
PROBE = """
    if roundState() == 2 and player(1) then
        local t, k, level, gap = gameTime(), stateNo(), aiLevel(), p2BodyDistX()
        if player(2) then
            print("CETHROW", t, k, stateNo(), anim(), animElemNo(0), life(),
                ctrl() and 1 or 0, math.floor(posX()), level, aiLevel(), gap)
        end
    end
"""


class Frame(NamedTuple):
    tick: int
    kfm: int
    state: int
    anim: int
    element: int
    life: int
    control: int
    x: int
    cpu1: int
    cpu2: int
    gap: int


def assess(rows):
    if not rows or any(r.cpu1 or r.cpu2 for r in rows):
        raise ValueError("Expected two player-controlled fighters")
    if any(b.tick != a.tick + 1 for a, b in zip(rows, rows[1:])):
        raise ValueError("Incomplete throw trace")
    remaining = iter(rows)

    def expect(label, condition):
        for row in remaining:
            if condition(row):
                return row
        raise ValueError("Missing throw phase: " + label)

    lift = expect("KFM lift", lambda r: r.kfm == 810 and r.state == r.anim == 820)
    release = expect("release", lambda r: r.state == 821)
    land = expect("landing", lambda r: r.state == 5100)
    expect("down", lambda r: r.state == 5110)
    expect("get up", lambda r: r.state == 5120)
    ready = expect("control", lambda r: r.state == 0 and r.control)
    walk = expect("player movement", lambda r: r.state == 20 and r.x != ready.x)
    damage = lift.life - ready.life
    if damage <= 0 or ready.life <= 0 or ready.life != land.life:
        raise ValueError("Expected nonlethal throw damage before landing")
    elements = []
    for row in rows:
        if lift.tick <= row.tick < land.tick and row.anim == 820:
            if not elements or row.element != elements[-1]:
                elements.append(row.element)
    if elements != list(range(1, 14)):
        raise ValueError(f"Incomplete KFM action 820: {elements}")
    return dict(liftX=lift.x, landingX=land.x, damage=damage, elements=elements,
                lift=lift.tick, release=release.tick, landing=land.tick,
                control=ready.tick, walked=walk.tick)


class Keyboard:
    def __init__(self, screen):
        self.x = ctypes.CDLL("libX11.so.6")
        self.xt = ctypes.CDLL("libXtst.so.6")
        self.x.XOpenDisplay.restype = ctypes.c_void_p
        self.x.XStringToKeysym.restype = ctypes.c_ulong
        self.display = ctypes.c_void_p(self.x.XOpenDisplay(screen.encode()))
        if not self.display:
            raise RuntimeError("Could not open private X display")

    def press(self, key, down):
        code = self.x.XKeysymToKeycode(self.display, self.x.XStringToKeysym(key.encode()))
        if not code or not self.xt.XTestFakeKeyEvent(self.display, code, int(down), 0):
            raise RuntimeError("XTest input unavailable")
        self.x.XSync(self.display, 0)

    def close(self):
        self.x.XCloseDisplay(self.display)


def drive(process, keyboard, edge, log, inputs):
    # Default key map: KFM walks forward + Y. P2 walks back for the edge setup,
    # then walks forward after getting up. Inputs are scheduled in game ticks.
    events = [(5, "Right", True)]
    if edge:
        events = [(4, "l", True), *events, (78, "l", False)]
    pressed = lifted = False
    rows = []
    deadline = time.monotonic() + 60
    released = False
    stop = None
    while time.monotonic() < deadline:
        line = log.readline()
        if not line:
            if process.poll() is not None:
                raise RuntimeError("IKEMEN exited during throw test")
            time.sleep(0.002)
            continue
        if not line.endswith(b"\n"):
            log.seek(-len(line), 1)
            continue
        if re.search(rb"panic:|missing sprite|invalid sprite|error loading|lua error", line, re.I):
            raise RuntimeError(line.decode(errors="replace").strip())
        if not line.startswith(b"CETHROW\t"):
            continue
        row = Frame(*map(int, line.split()[1:]))
        rows.append(row)
        t = row.tick - rows[0].tick
        if not pressed and t >= (110 if edge else 40) and row.gap < 3 and row.kfm == 20:
            events.append((t, "s", True))
            pressed = True
        if not lifted and row.state == 820:
            # KFM samples holdfwd just after the lift begins to choose direction.
            events.extend([(t + 6, "s", False), (t + 12, "Right", False)])
            lifted = True
        while events and t >= events[0][0]:
            _, key, down = events.pop(0)
            keyboard.press(key, down)
            print(row.tick, key, int(down), file=inputs)
        if row.state == 821:
            released = True
        if released and row.state == 0 and row.control and stop is None:
            events.extend([(t + 10, "j", True), (t + 24, "j", False)])
            stop = t + 45
        if t >= (stop or 480):
            return assess(rows)
    raise TimeoutError("IKEMEN throw timed out")


def drill(game, fighter, folder, edge, record):
    folder.mkdir()
    with tempfile.TemporaryDirectory(dir=folder) as tmp, display() as screen:
        prepare(game, fighter, Path(tmp), PROBE)
        env = dict(os.environ, DISPLAY=screen, LIBGL_ALWAYS_SOFTWARE="1",
                   SDL_AUDIODRIVER="dummy", LP_NUM_THREADS="1")
        args = ["./Ikemen_GO_Linux", "-p1", "kfm", "-p2", fighter.name,
                "-rounds", "1", "-time", "99", "-s", "stages/stage0.def",
                "-windowed", "-width", "640", "-height", "480", "-nojoy",
                "-nomusic", "-nosound", "-speed", "0"]
        log = folder / "engine.log"
        with capture(folder, screen, record), log.open("wb") as out, \
                (folder / "inputs.txt").open("w") as inputs, log.open("rb") as trace:
            keyboard = Keyboard(screen)
            try:
                with subprocess.Popen(args, cwd=tmp, env=env, stdout=out,
                                      stderr=subprocess.STDOUT) as process:
                    try:
                        result = drive(process, keyboard, edge, trace, inputs)
                    finally:
                        process.kill()
            finally:
                keyboard.close()
    return result


def check_throws(game, fighter, root, record):
    center = drill(game, fighter, root / "center", False, record)
    edge = drill(game, fighter, root / "edge", True, record)
    if not (edge["liftX"] > center["liftX"] and edge["landingX"] > center["landingX"] > 0):
        raise ValueError("Edge test did not move the throw closer to the boundary")
    return {"center": center, "edge": edge}
