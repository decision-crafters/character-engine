"""Package the art inputs with a guard rendered at twice the artboard resolution."""
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

example = Path(__file__).parent
art = Path("docs/artwork")
art.mkdir(exist_ok=True)
manifest = (example / "character.json").read_bytes()
layers = json.loads(manifest)["layers"]
files = {
    "character.json": manifest,
    "fighter-prompt.txt": (art / "fighter-prompt.txt").read_bytes(),
    "START-HERE.md": (example / "START-HERE.md").read_bytes(),
    "guard.png": Path("out/png-guard/0000.png").read_bytes(),
}
for layer in layers:
    name = layer["file"]
    files[name] = (example / name).read_bytes()

with ZipFile(art / "renzo-starter.zip", "w") as archive:
    for name, data in files.items():
        archive.writestr(ZipInfo("renzo-starter/" + name), data, compress_type=ZIP_DEFLATED)
for name in ["guard.png", "layers/head.png", "layers/wrapRight.png", "layers/fistRight.png", "layers/bootRight.png"]:
    (art / Path(name).name).write_bytes(files[name])
