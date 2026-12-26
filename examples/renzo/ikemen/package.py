"""Create a reproducible release from only the two tested character folders."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path("out/ikemen")
files = {"PLAY.md": Path(__file__).with_name("PLAY.md").read_bytes()}
for fighter in ("renzo_sol", "renzo_tide"):
    for ext in ("def", "sff", "air", "cmd", "cns", "snd"):
        name = f"chars/{fighter}/{fighter}.{ext}"
        data = (root / name).read_bytes()
        if ext == "cns" and b"PrintToConsole" in data:
            raise ValueError("Unexpected test probe in " + name)
        files[name] = data

archive = root / "renzo-ikemen.zip"
with ZipFile(archive, "w") as output:
    for name, data in files.items():
        output.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED, compresslevel=9)
with ZipFile(archive) as check:
    if any(check.read(name) != data for name, data in files.items()):
        raise ValueError("Archive mismatch")
Path("docs/renzo-ikemen.zip").write_bytes(archive.read_bytes())
