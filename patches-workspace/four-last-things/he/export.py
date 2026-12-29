"""Export Adventure Creator standard CSV, retaining logical Unicode order."""
import argparse
import csv
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
TOKEN = re.compile(r"\[[^\]]+\]|<[^>]+>|\{[^}]+\}|%[sd]|[0-9]+|\n")


# Spoken stage directions and the silent choice are player-facing text.
BRACKET_TEXT = {
    4070: ("[Remain silent]", "[לִשְׁתֹּק]"),
    4808: ("[No obvious response]", "[אֵין תְּגוּבָה נִרְאֵית לָעַיִן]"),
    4814: ("[No obvious response]", "[אֵין תְּגוּבָה נִרְאֵית לָעַיִן]"),
    5124: ("[dramatic pause]", "[שְׁתִיקָה דְּרָמָטִית]"),
}


def edges(text):
    return text[:len(text) - len(text.lstrip())], text[len(text.rstrip()):]


def catalog_rows():
    with (ROOT / "catalog.csv").open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.reader(stream, strict=True)
        if next(reader) != ["id", "scene", "speaker", "english", "hebrew"]:
            raise ValueError("Unexpected catalog header")
        for key, scene, speaker, english, hebrew in reader:
            yield int(key), english, hebrew


def export(output, partial):
    rows = json.loads((ROOT / "source.json").read_text(encoding="utf-8-sig"))
    source = {row["id"]: row["english"] for row in rows}
    if len(rows) != 2098 or len(source) != len(rows):
        raise ValueError("Unexpected source coverage")
    translated = {}
    for key, english, text in catalog_rows():
        if key in translated or key not in source:
            raise ValueError(f"Duplicate or unknown ID {key}")
        original = source[key].replace("\r\n", "\n").replace("\r", "\n")
        if english != original:
            raise ValueError(f"Source changed at {key}")
        if key == 5007 and (len(text.split("]")) != 4 or not all(text.split("]"))):
            raise ValueError("Expected four ordered statue labels")
        if edges(original) != edges(text):
            raise ValueError(f"Outer whitespace changed at {key}")
        if key in BRACKET_TEXT:
            if (original, text) != BRACKET_TEXT[key]:
                raise ValueError(f"Check bracketed caption at {key}")
        elif "[break]" in text or TOKEN.findall(original) != TOKEN.findall(text):
            raise ValueError(f"Check controls or numbers at {key}")
        if original.strip() not in ('', '...', '…') and (key, original) not in {(3850, 'p'), (5291, '00:10:11')}:
            if not re.search(r"[א-ת][\u05b0-\u05bc\u05c1\u05c2]", text):
                raise ValueError(f"Missing pointed Hebrew at {key}")
        elif original != text:
            raise ValueError(f"Literal changed at {key}")
        translated[key] = text
    missing = source.keys() - translated.keys()
    if missing and not partial:
        raise ValueError(f"{len(missing)} untranslated IDs")
    output.parent.mkdir(exist_ok=True, parents=True)
    with output.open("w", encoding="utf8", newline="") as stream:
        writer = csv.writer(stream, quoting=csv.QUOTE_ALL, lineterminator="\n")
        writer.writerow(["id", "Hebrew"])
        for key, text in translated.items():
            writer.writerow([key, text.replace("\n", "[break]")])
    with output.open(encoding="utf8", newline="") as stream:
        reader = csv.reader(stream, strict=True)
        if next(reader) != ["id", "Hebrew"] or [
            (int(k), v.replace("[break]", "\n")) for k, v in reader
        ] != list(translated.items()):
            raise ValueError("CSV round trip failed")
    print(f"{len(translated)} entries exported, {len(missing)} pending")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=Path)
    parser.add_argument("--partial", action="store_true")
    args = parser.parse_args()
    export(args.output, args.partial)
