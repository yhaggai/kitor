from pathlib import Path
import hashlib, json, re

root = Path(__file__).resolve().parent
source = (root / "english.tsv").read_bytes()
assert hashlib.sha256(source).hexdigest() == "4890fc5765a5cc2771fb64ee561d76a167db167c1dcd0f6b1efad10117c6fa95"
rows = [line.split("\t") for line in source.decode().split("\r")]
inventory = {}
for i, row in enumerate(rows[1:-1], 1):
    assert row[0] == str(i)
    if len(row) > 9 and row[9]:
        inventory[str(i)] = dict(zip(("scene", "context", "code", "speaker", "en"),
                                     (row[1], row[2], row[3], row[8], row[9])))
(root / "inventory.json").write_text(json.dumps(inventory, ensure_ascii=False, indent=2), encoding="utf8")
seen = set()
for path in sorted(root.glob("he-*.tsv")):
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        key, he = line.split("\t")
        assert key not in seen and he.strip(), key
        en = inventory[key]["en"]
        tokens = r"<[^>]+>|\{[^}]+\}|%[sd]|[0-9]+"
        assert re.findall(tokens, en) == re.findall(tokens, he), key
        if re.search("[א-ת]", he):
            assert re.search("[\u05b0-\u05c7]", he), key
        rows[int(key)][9] = he
        seen.add(key)
names = {inventory[key]["en"]:rows[int(key)][9] for key in sorted(seen,key=int)
         if 6699<=int(key)<=6800 or 6871<=int(key)<=6877 or key in ("6211","6421","6603","6610","6621","6624")}
names.update({"Santiana":"סַנְטִיאָנָה","Alasdair":"אַלַסְדֶר","Rachel":"רֵיְצֶ׳ל","Sweet Mary":"מֶרִי הַמְּתוּקָה","New England":"נְיוּ אִינְגְלַנְד","Port Rubicund":"נְמַל רוּבִּיקוּנְד"})
(root/"names.json").write_text(json.dumps({"status":"Inferred from spelling or localized epithets, pending audio review","names":names},ensure_ascii=False,indent=2)+"\n",encoding="utf8")
stage = root / "stage"
stage.mkdir(exist_ok=True)
out = stage / "Dialogues4.tsv"
out.write_bytes("\r".join("\t".join(row) for row in rows).encode())
restored = [line.split("\t") for line in out.read_bytes().decode().split("\r")]
for key in seen:
    restored[int(key)][9] = inventory[key]["en"]
assert "\r".join("\t".join(row) for row in restored).encode() == source
labels = {}
for key in sorted(seen,key=int):
    entry = inventory[key]
    if int(key)>=6101 and key not in ('6753','6756') and '<' not in entry['en'] and entry['en'].strip():
        labels[entry['en'].strip()]=rows[int(key)][9]
for pair in (root/'static.tsv').read_text(encoding='utf-8-sig').splitlines():
    en, he=pair.split('\t')
    labels[en]=he
(stage/'labels.tsv').write_text(''.join(f'{en}\t{he}\n' for en,he in labels.items()),encoding='utf8')
print(len(seen), "of", len(inventory), "English entries translated")
