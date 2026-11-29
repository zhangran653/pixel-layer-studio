"""Render the two online guides from the repository READMEs with markdown-it-py==4.0.0."""
import argparse
from html import escape
from pathlib import Path

from markdown_it import MarkdownIt

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://pixel.bestranran.ren"
REPO = "https://github.com/zhangran653/pixel-layer-studio/blob/main"
PAGES = {
    "en": ("README.md", "en", "English", "Back to the studio"),
    "zh": ("README.zh-CN.md", "zh-CN", "简体中文", "返回创作室"),
}


def render(language):
    filename, locale, _, back_label = PAGES[language]
    markdown = (ROOT / filename).read_text(encoding="utf-8")
    heading, _, rest = markdown.partition("\n")
    # Replace the GitHub language links with the website navigation.
    _, marker, body = rest.partition("<!-- readme-body -->")
    if not heading.startswith("# ") or not marker:
        raise ValueError(f"{filename} needs a title and a readme-body marker")
    title = escape(heading[2:].strip())
    article = MarkdownIt("commonmark").enable("table").render(heading + "\n\n" + body.lstrip())

    alternatives = []
    languages = []
    for key, (_, tag, label, _) in PAGES.items():
        page = f"readme-{key}.html"
        current = ' aria-current="page"' if key == language else ""
        alternatives.append(f'<link rel="alternate" hreflang="{tag}" href="{ORIGIN}/{page}">')
        languages.append(f'<a href="{page}" lang="{tag}" hreflang="{tag}"{current}>{label}</a>')

    alternate_links = "\n  ".join(alternatives)
    language_links = " ".join(languages)
    return f"""<!doctype html>
<!-- Generated from {filename} by tools/build-readmes.py -->
<html lang="{locale}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title} · README</title>
  <link rel="canonical" href="{ORIGIN}/readme-{language}.html">
  {alternate_links}
  <link rel="stylesheet" href="assets/styles/readme.css">
</head>
<body>
  <header><nav aria-label="README">
    <a class="studio" href="index.html?lang={language}">← {back_label}</a>
    <span class="languages">{language_links}</span>
    <a href="{REPO}/{filename}">GitHub ↗</a>
  </nav></header>
  <main><article>
{article.rstrip()}
  </article></main>
</body>
</html>
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verify that each page matches its README")
    args = parser.parse_args()
    for language in PAGES:
        output = ROOT / f"readme-{language}.html"
        expected = render(language).encode("utf-8")
        if args.check:
            if not output.is_file() or output.read_bytes() != expected:
                raise SystemExit(f"{output.name} is out of date. Run python3 tools/build-readmes.py")
        else:
            output.write_bytes(expected)


if __name__ == "__main__":
    main()
