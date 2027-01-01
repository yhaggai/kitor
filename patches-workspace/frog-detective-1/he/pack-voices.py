"""Pack approved WAV files and the exact subtitle strings emitted by build.ts."""
import csv
import hashlib
import json
import sys
from pathlib import Path

source = Path(sys.argv[1])
rendered = json.loads(Path("stage/rendered.json").read_text())
rows = list(csv.DictReader(open("Dubbing.csv", encoding="utf-8-sig")))
folder = Path("../he-x-dub/dub")
folder.mkdir(exist_ok=True)
names = {r["key"].split("/")[1]: [r["english"], r["hebrew"]] for r in csv.DictReader(open("translation-catalog.csv")) if r["key"].startswith("_character/")}
dialogue = []
for part in range(2):
    name = f"voices{part}.bin"
    with (folder / name).open("wb") as audio:
        for cue in rows:
            index = int(cue["i"])
            if (index >= 520) != part or cue["status"] == "Player choice":
                continue
            speaker = cue["speaker"]
            label = "_character/" + speaker
            line = rendered[cue["key"]].split(": ", 1)[1]
            clip = ""
            if cue["file"]:
                data = (source / cue["file"]).read_bytes()
                if hashlib.sha256(data).hexdigest() != cue["sha256"]:
                    raise ValueError(cue["key"])
                clip = [name, audio.tell(), len(data)]
                audio.write(data)
            dialogue.append([index, names[speaker], cue["en"], cue["he"], clip,
                             [rendered[label], line]])
assert sum(bool(row[4]) for row in dialogue) == 948
(folder / "dialogue.json").write_text(json.dumps(dialogue, ensure_ascii=False))
