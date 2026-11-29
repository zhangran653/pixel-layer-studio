"""Build the distributable skill from its sources, or verify the published download."""
import argparse
import json
import re
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--check", action="store_true")
args = parser.parse_args()
skills = Path(__file__).resolve().parents[1] / "skills"
source = skills / "pixel-layer-studio"
archive = source.with_suffix(".zip")
files = {p.relative_to(skills).as_posix(): p.read_bytes() for p in source.rglob("*") if p.is_file()}

# Ship the same registered assets with a standalone install, in the same order as the site.
root = skills.parent
scripts = re.findall(r'<script defer src="([^"]+\.js)"', (root / "index.html").read_text())
scripts = scripts[:scripts.index("src/studio/preset-world.js") + 1]
runtime = source.name + "/runtime/"
files[runtime + "catalogue.json"] = (json.dumps(scripts, indent=2) + "\n").encode()
schemas = [p.relative_to(root).as_posix() for p in sorted((root / "schemas").glob("*.json"))]
for name in [*scripts, "src/characters/appearance-store.js", *schemas]:
    files[runtime + name] = (root / name).read_bytes()
if args.check:
    with ZipFile(archive) as package:
        if set(package.namelist()) != files.keys() or any(package.read(k) != v for k, v in files.items()):
            raise SystemExit("Skill download differs from source. Run python3 tools/pack-skill.py")
else:
    buffer = BytesIO()
    with ZipFile(buffer, "w") as package:
        for name, data in sorted(files.items()):
            info = ZipInfo(name, (2026, 1, 1, 0, 0, 0))
            info.external_attr = 0o100644 << 16
            info.compress_type = ZIP_DEFLATED
            package.writestr(info, data)
    archive.write_bytes(buffer.getvalue())
