"""Read IKEMEN GO duel logs and observed state transitions, without simulating a fight."""

import hashlib
import json
from pathlib import Path
import re
import statistics
import subprocess

from .sheet import sheet
from .story import validate_story

FORMAT = "kfm-benchmark/1"
SMOKE = "kfm-smoke/1"
KFM = "Kung Fu Man"
SETTINGS = dict(opponent=KFM, aiLevel=8, rounds=10, seconds=99, stage="stages/stage0.def")
RULES = {FORMAT: SETTINGS, SMOKE: dict(SETTINGS, rounds=1)}


def digest(path):
    with path.open("rb") as f:
        h = hashlib.sha256()
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
        return h.hexdigest()


def validate_profile(p):
    if not isinstance(p, dict) or p.get("format") != "fighter-profile/1":
        raise ValueError("Expected fighter-profile/1")
    for key in ["id", "folder"]:
        if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}", p.get(key, "")):
            raise ValueError(f"Invalid {key}")
    for key in ["name", "engineName", "style", "special"]:
        if not isinstance(p.get(key), str) or not p[key].strip():
            raise ValueError(f"Missing {key}")
    if p["engineName"].casefold() == KFM.casefold() or p["folder"].lower() == "kfm":
        raise ValueError("Challenger must be distinct from Kung Fu Man")
    if p.get("combo") not in ["low", "medium", "high"] or p.get("powerUp") not in [
        "off",
        "low",
        "medium",
        "high",
    ]:
        raise ValueError("Invalid combo or powerUp setting")
    if type(p.get("comboTarget")) is not int or not 1 <= p["comboTarget"] <= 999:
        raise ValueError("Set a positive comboTarget")
    seen = set()
    for key in ["specialStates", "powerStates", "poweredStates"]:
        values = p.get(key)
        if not isinstance(values, list) or any(type(x) is not int or x < 0 for x in values):
            raise ValueError(f"Invalid {key}")
        if len(set(values)) != len(values) or seen.intersection(values):
            raise ValueError("Ambiguous state mapping")
        seen.update(values)
    if not p["specialStates"] or bool(p["powerStates"]) != (p["powerUp"] != "off"):
        raise ValueError("Map the signature and configured power-up")
    if p["powerUp"] == "off" and p["poweredStates"]:
        raise ValueError("Unexpected powered move")
    return p


def snapshot(game, fighter, profile, *, smoke=False):
    validate_profile(profile)
    if fighter.name != profile["folder"]:
        raise ValueError("Profile does not match fighter folder")
    kind = SMOKE if smoke else FORMAT
    return dict(format=kind, profile=profile, settings=RULES[kind],
                **identity(game, fighter, profile["engineName"]))


def identity(game, fighter, engine_name):
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,63}", fighter.name) or (
        fighter.name.lower() == "kfm" or engine_name.casefold() == KFM.casefold()
    ):
        raise ValueError("Expected a distinct challenger")
    for file in (
        game / "Ikemen_GO_Linux",
        game / "chars/kfm/kfm.def",
        game / "stages/stage0.def",
        game / "external/script/debug.lua",
        fighter / (fighter.name + ".def"),
    ):
        if not file.is_file():
            raise FileNotFoundError(file)
    for folder, expected in [(fighter, engine_name), (game / "chars/kfm", KFM)]:
        definition = (folder / (folder.name + ".def")).read_text(
            encoding="utf-8-sig", errors="replace"
        )
        match = re.search(r'(?im)^\s*name\s*=\s*"?([^";\n\r]+)', definition)
        if not match or match[1].strip() != expected:
            raise ValueError("Unexpected internal fighter name for " + folder.name)

    def files(folder):
        return {
            f.relative_to(folder).as_posix(): digest(f)
            for f in sorted(folder.rglob("*"))
            if f.is_file()
        }

    sff = fighter / (fighter.name + ".sff")
    coverage = json.loads(
        subprocess.check_output(["node", str(Path(__file__).with_name("coverage.mjs")), str(sff)])
    )
    runtime = [
        "Ikemen_GO_Linux",
        "stages/stage0.def",
        "stages/stage0.sff",
        "external/script/debug.lua",
        "save/config.ini",
    ]
    return dict(
        sprites=coverage,
        fighterFiles=files(fighter),
        opponentFiles=files(game / "chars/kfm"),
        runtime={k: digest(game / k) for k in runtime if (game / k).is_file()},
    )


def result(text, profile, n):
    def values(key):
        return [
            json.loads(x) for x in re.findall(r'^\s*\["' + key + r'"\] => (.+?)\s*$', text, re.M)
        ]

    def one(key):
        fields = values(key)
        if len(fields) != 1:
            raise ValueError(f"Missing or repeated {key}")
        return fields[0]

    side = (n - 1) % 2
    names = values("Name")
    expected = [KFM, KFM]
    expected[side] = profile["engineName"]
    if (
        names != expected
        or values("AILevel") != [8, 8]
        or one("LastRound") != 1
        or one("RoundTime") != 5940
    ):
        raise ValueError(f"Round {n} has wrong participants, order, difficulty or timing")
    win, life, maximum, ticks = one("WinSide"), values("Life"), values("LifeMax"), one("MatchTime")
    if (
        len(life) != 2
        or len(maximum) != 2
        or any(type(x) is not int for x in life + maximum)
        or any(m <= 0 or not 0 <= v <= m for v, m in zip(life, maximum))
        or type(ticks) is not int
        or ticks <= 0
        or win not in [-1, 0, 1]
        or values("Win") != [win == 0, win == 1]
        or one("Draws") != int(win == -1)
    ):
        raise ValueError(f"Conflicting result for round {n}")
    ko = values("WinKO")
    if len(ko) != 2 or any(ko[i] and (win != i or life[1 - i] != 0) for i in (0, 1)):
        raise ValueError("Invalid KO result")
    if win == -1 and life[0] * maximum[1] != life[1] * maximum[0]:
        raise ValueError("Contradictory draw")
    if win != -1 and (
        life[win] <= 0 or life[win] * maximum[1 - win] <= life[1 - win] * maximum[win]
    ):
        raise ValueError("Contradictory winner")
    return dict(
        round=n,
        side=side + 1,
        players=names,
        ai=[8, 8],
        life=life,
        lifeMax=maximum,
        outcome="draw" if win == -1 else "win" if win == side else "loss",
        finish="draw" if win == -1 else "KO" if ko[win] else "time",
        ticks=ticks,
        seconds=round(ticks / 60, 2),
    )


def observe(text, side, p):
    if re.search(r"\b(?:panic|fatal|error)\b", text, re.I):
        raise ValueError("Engine error in log")
    tracks = {1: [], 2: []}
    for line in text.splitlines():
        if not line.startswith("CEFRAME\t"):
            continue
        tick, slot, state, anim, life, power, combo, hit, guard, ctrl = map(int, line.split()[1:])
        tracks[slot].append((tick, state, anim, life, power, combo, hit, guard, ctrl))
    frames, other = tracks[side], tracks[3 - side]
    if not frames or [r[0] for r in frames] != [r[0] for r in other]:
        raise ValueError("Missing paired telemetry")
    if len(frames) < 2 or any(b[0] < a[0] for a, b in zip(frames, frames[1:])):
        raise ValueError("Incomplete or unordered state trace")
    data = dict(
        maxCombo=max(r[5] for r in frames),
        peakPower=max(r[4] for r in frames),
        blocks=0,
        recoveries=0,
        specials=0,
        powerUps=0,
        poweredMoves=0,
        specialConnections=0,
        poweredConnections=0,
    )
    prev = None
    recovering = False
    connected = False
    for row in frames:
        tick, state, anim, life, power, combo, hit, guard, ctrl = row
        if prev != state:
            connected = False
            for key, field in [
                ("specialStates", "specials"),
                ("powerStates", "powerUps"),
                ("poweredStates", "poweredMoves"),
            ]:
                if state in p[key]:
                    data[field] += 1
            if 150 <= state <= 155:
                data["blocks"] += 1
            prev = state
        if hit > 0 and not connected:
            connected = True
            if state in p["specialStates"]:
                data["specialConnections"] += 1
            if state in p["poweredStates"]:
                data["poweredConnections"] += 1
        if 5000 <= state < 5300:
            recovering = True
        if recovering and ctrl and state < 5000:
            data["recoveries"] += 1
            recovering = False
    return data


def summarize(root, manifest):
    profile = validate_profile(manifest["profile"])
    if "story" in manifest:
        validate_story(manifest["story"], profile)
    rules = RULES.get(manifest["format"])
    if not rules or manifest["settings"] != rules:
        raise ValueError("Unexpected benchmark version or rules")
    rounds = []
    warnings = set()
    traces = set()
    for i in range(1, rules["rounds"] + 1):
        folder = root / f"round-{i:02d}"
        log = folder / "result.txt"
        trace = folder / "engine.log"
        row = result(log.read_text(), profile, i)
        text = trace.read_text()
        warnings.update(line for line in text.splitlines() if line.startswith("WARNING:"))
        row.update(observe(text, row["side"], profile))
        row.update(logSha256=digest(log), traceSha256=digest(trace))
        if row["traceSha256"] in traces:
            raise ValueError("Repeated match trace")
        traces.add(row["traceSha256"])
        rounds.append(row)
    wins = sum(r["outcome"] == "win" for r in rounds)
    draws = sum(r["outcome"] == "draw" for r in rounds)
    total = {
        key: sum(r[key] for r in rounds)
        for key in (
            "blocks",
            "recoveries",
            "specials",
            "powerUps",
            "poweredMoves",
            "specialConnections",
            "poweredConnections",
        )
    }
    total.update(
        wins=wins,
        losses=len(rounds) - wins - draws,
        draws=draws,
        winsBySide=[sum(r["outcome"] == "win" and r["side"] == s for r in rounds) for s in [1, 2]],
        maxCombo=max(r["maxCombo"] for r in rounds),
        comboTargetRounds=sum(r["maxCombo"] >= profile["comboTarget"] for r in rounds),
        meanSeconds=round(statistics.mean(r["seconds"] for r in rounds), 2),
    )
    checks = dict(
        sprites=manifest["sprites"]["required"] == 63 and manifest["sprites"]["throw"] == 11,
        combo=total["comboTargetRounds"] > 0,
        guard=total["blocks"] > 0,
        recovery=total["recoveries"] > 0,
        special=total["specialConnections"] > 0,
    )
    if profile["powerUp"] != "off":
        checks["powerUp"] = total["powerUps"] > 0
    if profile["poweredStates"]:
        checks["poweredMove"] = total["poweredConnections"] > 0
    # Match results are observations. A difficult matchup is never an automatic failure.
    return dict(
        **manifest,
        rounds=rounds,
        summary=total,
        observed=checks,
        warnings=sorted(warnings),
        review="manual-review-required",
    )


def write_report(root, manifest):
    data = summarize(root, manifest)
    (root / "report.json").write_text(json.dumps(data, indent=2) + "\n")
    (root / "review.html").write_text(sheet(data, root), encoding="utf-8")
    return data["summary"]
