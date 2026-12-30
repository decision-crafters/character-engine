"""Portable, local review sheet. A film is optional for each match."""

from html import escape


def sheet(data, root):
    p, totals = data["profile"], data["summary"]
    name = escape(p["name"])
    rows = []
    best = max(1, totals["maxCombo"], p["comboTarget"])
    for r in data["rounds"]:
        label = f"{r['round']:02d}"
        for ext in ("mp4", "mkv"):
            clip = f"round-{label}/fight.{ext}"
            if (root / clip).is_file():
                label = f'<a href="{clip}">{label} ▶</a>'
                break
        own = r["side"] - 1
        length = r["maxCombo"]
        hit = "hit" if length >= p["comboTarget"] else ""
        rows.append(f"""<tr><td>{label}</td><td>P{own + 1}</td>
        <td class="{r["outcome"]}">{r["outcome"].upper()} · {r["finish"]}</td>
        <td>{r["life"][own]} / {r["life"][1 - own]}</td><td>{r["seconds"]:.1f}</td>
        <td class="meter"><span class="{hit}" style="width:{length / best * 100:.1f}%"></span>{length}</td>
        <td>{r["blocks"]}</td><td>{r["specialConnections"]} / {r["specials"]}</td>
        <td>{r["powerUps"]}</td><td>{r["poweredConnections"]} / {r["poweredMoves"]}</td></tr>""")
    count = len(data["rounds"])
    phase = "First CPU check · benchmark pending" if count == 1 else "Ten-round benchmark"
    starts = [sum(r["side"] == side for r in data["rounds"]) for side in (1, 2)]
    cards = [
        ("Wins · losses · draws", f"{totals['wins']} – {totals['losses']} – {totals['draws']}"),
        ("Wins as P1 · P2", " · ".join(f"{w}/{n}" if n else "—" for w, n in zip(totals["winsBySide"], starts))),
        ("Best combo", f"{totals['maxCombo']} hits"),
        ("Target reached", f"{totals['comboTargetRounds']}/{count}"),
    ]
    metrics = "".join(
        f"<section>{label}<strong>{value}</strong></section>" for label, value in cards
    )
    flags = ", ".join(key for key, seen in data["observed"].items() if not seen)
    warnings = "".join(f"<p>{escape(w)}</p>" for w in data["warnings"])
    return f"""<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{name} · Fight review</title>
<style>
*{{box-sizing:border-box}}body{{margin:auto;background:#0e1320;color:#edf1fa;max-width:1140px;
font:16px/1.5 system-ui,sans-serif;padding:4vw 3vw;font-variant-numeric:tabular-nums}}
header{{border-top:4px solid #8af2d2;padding-top:20px;color:#8af2d2;font:bold 13px monospace;letter-spacing:1.5px}}
h1{{font-size:clamp(27px,4vw,49px);line-height:1.1;letter-spacing:-.04em;margin:20px 0 0}}
p,details{{color:#bac6de;max-width:86ch}}article{{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:25px 0}}
section{{padding:16px;background:#1a2338;border-radius:8px;color:#c6d2ec;font-size:14px}}
strong{{display:block;color:white;font-size:clamp(20px,2.6vw,30px)}}div{{overflow:auto}}
table{{white-space:nowrap;width:100%;border-collapse:collapse;text-align:left;font-size:14px}}
th,td{{border-bottom:1px solid #28324a;padding:11px 8px}}th{{color:#b5c1da;font-weight:500}}
a,.win{{color:#8af2d2}}.loss{{color:#ffb292}}.meter{{position:relative;min-width:110px;text-align:right}}
.meter span{{position:absolute;left:5px;top:43%;height:8px;background:#7284a5;border-radius:3px;transform:scaleX(.77);transform-origin:left}}
.meter .hit{{background:#8af2d2}}tr:hover{{background:#192135}}summary{{cursor:pointer}}
@media(max-width:730px){{article{{grid-template-columns:repeat(2,1fr)}}}}
</style>
<header>CHARACTER ENGINE &nbsp; / &nbsp; IKEMEN GO &nbsp; / &nbsp; CPU 8 VS 8</header>
<h1>{name} vs Kung Fu Man</h1>
<p>{phase}. Review the controlled throw separately. No win minimum.</p>
<p>{escape(p["style"])} · {escape(p["combo"])} combos · {escape(p["powerUp"])} power-ups · {p["comboTarget"]}-hit target</p>
<article>{metrics}</article><div><table>
<tr><th>Fight</th><th>Side</th><th>Result</th><th>Life left</th><th>Sec</th>
<th>Combo</th><th>Blocks</th><th>Special</th><th>Power-ups</th><th>Powered</th></tr>
{"".join(rows)}</table></div>
<p>Life shows {name} first, then Kung Fu Man. Seconds use the game clock. Green bars mark the combo target.
Special ({escape(p["special"])}) and powered columns show moves that connected / attempts.
Power-ups count entries into the activation state. Blocks count guard hit-state entries.</p>
<p>Sprite IDs {data["sprites"]["required"]}/63 · Kung Fu Throw {data["sprites"]["throw"]}/11 ·
Manual review required. {("Missing evidence for " + flags + ".") if flags else "All configured checks observed."}</p>
<p>Review the throw, controls, stage edges and recovery separately. These fights sample one matchup.
No win rate automatically approves or rejects a fighter.</p>
<details><summary>Engine warnings ({len(data["warnings"])})</summary>{warnings}</details></html>"""
