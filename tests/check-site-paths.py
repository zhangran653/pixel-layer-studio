"""Check the relative URLs used by the static site and its published compatibility links."""
import json
import re
import subprocess
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
checked = set()
missing = []


def check(owner, url, base=None):
    parts = urlsplit(url)
    if parts.scheme or parts.netloc or not parts.path:
        return
    path = unquote(parts.path)
    target = (ROOT / path[1:]) if path.startswith("/") else (base or owner.parent) / path
    checked.add((owner, url))
    if not target.exists():
        missing.append(f"{owner.relative_to(ROOT)} → {url}")


class Page(HTMLParser):
    def __init__(self, owner, base):
        super().__init__()
        self.owner = owner
        self.base = base

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key in ("href", "src") and value:
                check(self.owner, value, self.base)
            elif key == "srcset" and value:
                for candidate in value.split(","):
                    check(self.owner, candidate.strip().split()[0], self.base)


tracked = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT).decode().split("\0")
for name in filter(None, tracked):
    file = ROOT / name
    if name.startswith("vendor/"):
        continue
    if file.suffix == ".html":
        # The browser tests insert a <base> pointing to the checkout in these fixtures.
        page = Page(file, ROOT if name.startswith("tests/fixtures/") else file.parent)
        page.feed(file.read_text())
        page.close()
    elif file.suffix == ".md":
        for url in re.findall(r"\]\(([^()\s]+)\)", file.read_text()):
            check(file, url)
    elif file.suffix == ".css":
        for url in re.findall(r"""url\(['"]?([^\s)'"]+)""", file.read_text()):
            check(file, url)
    elif file.suffix == ".mjs":
        for url in re.findall(r"""\bfrom\s+['"](\.[^'"]+)['"]""", file.read_text()):
            check(file, url)
    elif name.startswith("schemas/") and file.suffix == ".json":
        for url in re.findall(r'"\$ref"\s*:\s*"([^"]+)"', file.read_text()):
            check(file, url)

three = ROOT / "three.html"
imports = re.search(r'<script type="importmap">(.*?)</script>', three.read_text(), re.S)
for url in json.loads(imports[1])["imports"].values():
    check(three, url)
for url in re.findall(r"""\bimport\(['"]([^'"]+)""", three.read_text()):
    check(three, url)

legacy = ROOT / "deploy/legacy-assets.txt"
aliases = set()
for target in legacy.read_text().splitlines():
    check(legacy, target, ROOT)
    name = Path(target).name
    if name in aliases or (ROOT / name).exists():
        missing.append(f"Legacy URL /{name} has multiple targets")
    aliases.add(name)

if missing:
    raise SystemExit("\n".join(missing))
print(f"{len(checked)} local references verified, including {len(aliases)} legacy URLs.")
