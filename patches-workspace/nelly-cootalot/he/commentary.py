"""Read only authored translations. Preserve ASS fields, line numbers and terminators."""
import json, re
from pathlib import Path
root = Path(__file__).resolve().parent

def translations(complete=True):
    source=json.loads((root/'stage/commentary.json').read_text(encoding='utf8'))
    data={}
    for file in sorted(root.glob('commentary-*.tsv')):
        for line in file.read_text(encoding='utf-8-sig').splitlines():
            key,_,value=line.partition('\t')
            assert key in source and key not in data,key
            en=source[key][1]
            speaker=re.match(r'\s*(ABK|RS|ALEX):',en)
            if speaker:
                assert value.startswith(re.match(r' *[A-Z]+: *',en)[0]),key
            if key not in ('529.25','529.28'): # 3D written out in Hebrew
                assert re.findall(r'[0-9]+',en)==re.findall(r'[0-9]+',value),key
            if en.strip():
                assert re.search('[א-ת]',value) and re.search('[\u05b0-\u05c7]',value),key
            else:
                assert not value.strip(),key
            data[key]=value
    if complete and data.keys()!=source.keys():
        raise ValueError(f'{len(source.keys()-data.keys())} missing commentary cues')
    return data

def replace_cues(text,asset_id,data):
    lines=text.splitlines(keepends=True)
    for i,line in enumerate(lines):
        if not line.startswith('Dialogue:'): continue
        key=f'{asset_id}.{i}'
        head=line.split(',',9)[:9]
        lines[i]=','.join(head)+','+data[key]+line[len(line.rstrip('\r\n')):]
    return ''.join(lines)

if __name__=='__main__':
    print(len(translations(False)),'commentary cues translated')
