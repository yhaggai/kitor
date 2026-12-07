"""Open the standalone Moomin dubbing review UI in the default browser."""
import argparse
import csv
import json
import subprocess
import sys
import tempfile
import webbrowser
from pathlib import Path

HERE = Path(__file__).resolve().parent
CATALOG = HERE.parents[1] / "patches-workspace/moomin-midsummer-madness/he/catalog.csv"
MANIFEST = CATALOG.with_name("dubbing-urls.json")


def build_page(manifest):
    with CATALOG.open(encoding="utf-8-sig", newline="") as source:
        rows = [row for row in csv.DictReader(source) if row["category"] == "dialogue"]
    catalog = json.dumps(rows, ensure_ascii=False).replace("<", "\\u003c")
    clips = json.dumps(
        json.loads(manifest.read_text(encoding="utf-8"))["clips"], ensure_ascii=False
    ).replace("<", "\\u003c")
    script = (HERE / "review.js").read_text(encoding="utf-8")
    template = (HERE / "index.html").read_text(encoding="utf-8")
    return template.replace(
        '<!-- REVIEW_SCRIPTS -->',
        f'<script type="application/json" id="catalog">{catalog}</script>\n'
        f'<script type="application/json" id="generated-clips">{clips}</script>\n'
        f'<script>{script}</script>',
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-open", action="store_true")
    parser.add_argument("--manifest", type=Path, default=MANIFEST)
    args = parser.parse_args()
    path = Path(tempfile.mkdtemp(prefix="moomin-dub-review-")) / "index.html"
    try:
        page = build_page(args.manifest)
    except (OSError, ValueError, KeyError) as error:
        parser.exit(1, f"{error}\n")
    path.write_text(page, encoding="utf-8")
    print(path, flush=True)
    if args.no_open:
        return
    if sys.platform == "darwin":
        opened = subprocess.run(["open", str(path)], capture_output=True).returncode == 0
    else:
        opened = webbrowser.open(path.as_uri())
    if not opened:
        raise SystemExit("Open the printed HTML file in your browser.")


if __name__ == "__main__":
    main()
