"""Isolated Linux IKEMEN GO test matches. Only run trusted local game installs."""

from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
import os
from pathlib import Path
import re
import select
import shutil
import signal
import subprocess
import tempfile

# Observe the debug API from a private copy. Never change inputs or fighter states.
PROBE = """
    for slot=1,2 do
        if player(slot) and roundState() == 2 then
            print("CEFRAME", gameTime(), slot, stateNo(), anim(), life(), power(),
                comboCount(), moveHit(), moveGuarded(), ctrl() and 1 or 0)
        end
    end
"""


def prepare(game, fighter, dest):
    for name in ["data", "external", "font", "stages", "sound", "video", "lib"]:
        if (game / name).is_dir():
            shutil.copytree(game / name, dest / name)
    shutil.copy2(game / "Ikemen_GO_Linux", dest)
    shutil.copytree(game / "chars/kfm", dest / "chars/kfm")
    shutil.copytree(fighter, dest / "chars" / fighter.name)
    config = game / "save/config.ini"
    if config.is_file():
        (dest / "save").mkdir()
        shutil.copy2(config, dest / "save/config.ini")
    debug = dest / "external/script/debug.lua"
    text = debug.read_text()
    if text.count("function loop()") != 1 or "CEFRAME" in text:
        raise ValueError("Expected stock IKEMEN GO debug.lua with one loop()")
    debug.write_text(text.replace("function loop()", "function loop()\n" + PROBE))


@contextmanager
def display():
    read_fd, write_fd = os.pipe()
    try:
        server = subprocess.Popen(
            ["Xvfb", "-displayfd", str(write_fd), "-screen", "0", "640x480x24", "-nolisten", "tcp"],
            pass_fds=[write_fd],
            stderr=subprocess.DEVNULL,
        )
    except BaseException:
        os.close(read_fd)
        raise
    finally:
        os.close(write_fd)
    try:
        if not select.select([read_fd], [], [], 12)[0]:
            raise TimeoutError("Xvfb startup timed out")
        raw = os.read(read_fd, 32)
        if not raw.strip().isdigit():
            raise RuntimeError("Xvfb could not open its local display socket")
        number = int(raw)
        yield ":" + str(number)
    finally:
        os.close(read_fd)
        server.terminate()
        server.wait(timeout=10)


def fight(game, fighter, root, n, record):
    players = [fighter.name, "kfm"] if n % 2 else ["kfm", fighter.name]
    folder = root / f"round-{n:02d}"
    folder.mkdir()
    args = [
        "./Ikemen_GO_Linux",
        "-p1",
        players[0],
        "-p2",
        players[1],
        "-p1.ai",
        "8",
        "-p2.ai",
        "8",
        "-rounds",
        "1",
        "-time",
        "99",
        "-s",
        "stages/stage0.def",
        "-windowed",
        "-width",
        "640",
        "-height",
        "480",
        "-nojoy",
        "-nomusic",
        "-nosound",
        "-speed",
        "0",
        "-log",
        "result.txt",
    ]
    with tempfile.TemporaryDirectory(dir=root) as temp:
        dest = Path(temp)
        prepare(game, fighter, dest)
        with display() as screen, (folder / "engine.log").open("wb") as log:
            env = dict(
                os.environ,
                DISPLAY=screen,
                LIBGL_ALWAYS_SOFTWARE="1",
                SDL_AUDIODRIVER="dummy",
                LP_NUM_THREADS="1",
            )
            video = None
            if record:
                video = subprocess.Popen(
                    [
                        "ffmpeg",
                        "-nostdin",
                        "-loglevel",
                        "error",
                        "-f",
                        "x11grab",
                        "-draw_mouse",
                        "0",
                        "-framerate",
                        "30",
                        "-video_size",
                        "640x480",
                        "-i",
                        screen + "+0,0",
                        "-an",
                        "-c:v",
                        "libx264",
                        "-threads",
                        "1",
                        "-preset",
                        "ultrafast",
                        "-crf",
                        "17",
                        "-pix_fmt",
                        "yuv420p",
                        str(folder / "fight.mkv"),
                    ]
                )
            try:
                subprocess.run(
                    args,
                    cwd=dest,
                    env=env,
                    stdout=log,
                    stderr=subprocess.STDOUT,
                    timeout=240,
                    check=True,
                )
            finally:
                if video is not None:
                    video.send_signal(signal.SIGINT)
                    video.wait(timeout=20)
        shutil.copyfile(dest / "result.txt", folder / "result.txt")
    if record and (
        not (folder / "fight.mkv").is_file() or (folder / "fight.mkv").stat().st_size < 1024
    ):
        raise RuntimeError(f"Capture failed in {folder}")
    print(f"Finished {folder.name} ({players[0]} vs {players[1]})", flush=True)


def run_series(game, fighter, root, jobs=1, record=False, *, smoke=False):
    if (
        not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]*", fighter.name)
        or fighter.name.lower() == "kfm"
    ):
        raise ValueError("Use a challenger folder named after the fighter")
    for path in (
        fighter / (fighter.name + ".def"),
        game / "chars/kfm/kfm.def",
        game / "stages/stage0.def",
    ):
        if not path.is_file():
            raise FileNotFoundError(path)
    if smoke:
        fight(game, fighter, root, 1, record)
        return
    with ThreadPoolExecutor(max_workers=jobs) as pool:
        list(pool.map(lambda n: fight(game, fighter, root, n, record), range(1, 11)))
