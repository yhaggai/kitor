"""Build from the pristine Steam asset file, then reopen and audit before staging."""
import sys, gc
from pathlib import Path
import UnityPy
from fonts import root, stage, faces
from commentary import translations, replace_cues

src,dest=map(Path,sys.argv[1:])
if src.resolve()==dest.resolve(): raise ValueError('Use an isolated destination')
script=(stage/'Dialogues4.tsv').read_bytes()
cues=translations()
expected={533:script}
subs=dest.parent/'HebrewCommentary'
subs.mkdir(exist_ok=True)
files={}
env=UnityPy.load(str(src))

def selected(env):
    for obj in env.objects:
        if obj.type.name=='Font' or (obj.type.name=='TextAsset' and 493<=obj.path_id<=536):
            yield obj

for obj in selected(env):
    asset=obj.read()
    key=obj.path_id
    if obj.type.name=='Font':
        assert bytes(asset.m_FontData)==(stage/f'{key}.orig').read_bytes()
        expected[key]=(stage/f'{key}.ttf').read_bytes()
        asset.m_FontData=expected[key]
    elif key==533:
        assert asset.m_Script.encode()==(root/'english.tsv').read_bytes()
        asset.m_Script=script.decode()
    else:
        assert asset.m_Name.endswith('_sub')
        assert Path(asset.m_Name).name==asset.m_Name
        path=subs/(asset.m_Name+'.ass')
        files[path]=replace_cues(asset.m_Script,key,cues).encode()
        path.write_bytes(files[path])
        expected[key]=asset.m_Script.encode()
        continue
    asset.save()
tmp=dest.with_suffix('.building')
from compact import rebuild
rebuild(src, tmp, selected(env))
del env,obj,asset
gc.collect()
check=UnityPy.load(str(tmp))
ids=set()
for obj in selected(check):
    ids.add(obj.path_id)
    a=obj.read()
    content=bytes(a.m_FontData) if obj.type.name=='Font' else a.m_Script.encode()
    assert content==expected[obj.path_id],obj.path_id
assert ids==set(faces)|set(range(493,537))
del check,a,obj
gc.collect()
assert len(files)==43 and all(path.read_bytes()==data for path,data in files.items())
tmp.replace(dest)
print('Verified',dest)
