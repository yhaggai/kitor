"""Stage encoded game text and verify that every entry decodes losslessly."""
from pathlib import Path
import csv
import sys
import re
from export import export

out = Path(sys.argv[1])
export(out / "Hebrew.csv", False)
mapping = dict(line.split("\t") for line in (out / "clusters.tsv").read_text(encoding="utf8").splitlines())
decode = str.maketrans({v:k for k,v in mapping.items()})
pattern = re.compile(r"[א-ת][\u05b0-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]+")
with (out / "Hebrew.csv").open(encoding="utf8",newline="") as f:
    rows = list(csv.reader(f))
with (out / "FourHebrew.csv").open("w",encoding="utf8",newline="") as f:
    writer = csv.writer(f,quoting=csv.QUOTE_ALL,lineterminator="\n")
    for key,text in rows:
        encoded = pattern.sub(lambda m:mapping[m[0]],text)
        if re.search(r"[\u05b0-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]",encoded):
            raise ValueError(key)
        writer.writerow([key,encoded])
with (out / "FourHebrew.csv").open(encoding="utf8",newline="") as f:
    if [[k,v.translate(decode)] for k,v in csv.reader(f)] != rows:
        raise ValueError("Encoding round trip failed")
print("Verified all encoded entries")
