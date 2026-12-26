"""Build the public pack from the six clean character exports."""

from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

source = Path("examples/three")
target = Path("docs/three/three-fighters.zip")
target.parent.mkdir(parents=True, exist_ok=True)


def add(archive, path, name):
    info = ZipInfo(name)
    info.external_attr = 0o100644 << 16
    archive.writestr(info, path.read_bytes(), compress_type=ZIP_DEFLATED)


with ZipFile(target, "w") as archive:
    for name in ("README.md", "LICENSE", "assets/LICENSE-Quaternius-Animated-Human.txt"):
        add(archive, source / name, name)
    for fighter in ("bennu", "kaia", "anvil", "lotus", "sable", "renzo"):
        for ext in ("def", "air", "cmd", "cns", "sff"):
            name = f"chars/tf_{fighter}/tf_{fighter}.{ext}"
            add(archive, Path("out/three") / name, name)
print(target)
