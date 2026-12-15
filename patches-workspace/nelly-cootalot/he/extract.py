from pathlib import Path
import sys, json, UnityPy
root=Path(__file__).resolve().parent
env=UnityPy.load(sys.argv[1])
stage=root/'stage'
stage.mkdir(exist_ok=True)
commentary={}
for obj in env.objects:
    if obj.type.name=='Font':
        (stage/f'{obj.path_id}.orig').write_bytes(bytes(obj.read().m_FontData))
    if obj.type.name!='TextAsset':continue
    asset=obj.read()
    if asset.m_Name=='Dialogues4':
        out=root/'english.tsv'
        data=asset.m_Script.encode()
        if out.exists() and out.read_bytes()!=data:raise ValueError('Unexpected game build')
        out.write_bytes(data)
    if asset.m_Name.endswith('_sub'):
        for i,line in enumerate(asset.m_Script.splitlines()):
            if line.startswith('Dialogue:'):
                commentary[f'{obj.path_id}.{i}']=[asset.m_Name,line.split(',',9)[-1]]
(stage/'commentary.json').write_text(json.dumps(commentary,ensure_ascii=False,indent=2),encoding='utf8')
print(len(commentary),'commentary subtitles')
