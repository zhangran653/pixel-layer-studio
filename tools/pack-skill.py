"""Build the distributable skill from its sources, or verify the published download."""
import argparse
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--check", action="store_true")
args = parser.parse_args()
skills = Path(__file__).resolve().parents[1] / "skills"
source = skills / "pixel-layer-studio"
archive = source.with_suffix(".zip")
files = {p.relative_to(skills).as_posix(): p for p in source.rglob("*") if p.is_file()}
if args.check:
    with ZipFile(archive) as package:
        if set(package.namelist()) != files.keys() or any(package.read(k) != v.read_bytes() for k, v in files.items()):
            raise SystemExit("Skill download differs from source. Run python3 tools/pack-skill.py")
else:
    buffer = BytesIO()
    with ZipFile(buffer, "w") as package:
        for name, path in sorted(files.items()):
            info = ZipInfo(name, (2026, 1, 1, 0, 0, 0))
            info.external_attr = 0o100644 << 16
            info.compress_type = ZIP_DEFLATED
            package.writestr(info, path.read_bytes())
    archive.write_bytes(buffer.getvalue())
