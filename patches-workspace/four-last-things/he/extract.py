import struct,sys,json
from pathlib import Path
b=(Path(sys.argv[1])/'Four Last Things_Data/sharedassets0.assets').read_bytes()
from hashlib import sha256
if sha256(b).hexdigest() != '378727dbba9c857257f6bab598dc77255d6b95b6a1702255ac4c1e74c0714fa2':
 raise ValueError('Expected pristine Steam build 26276780')
i=267142368
def n():
 global i
 i+=4
 return struct.unpack_from('<i',b,i-4)[0]
def s():
 global i
 k=n();assert 0<=k<50000,(i,k);v=b[i:i+k].decode();i+=(k+3)&~3;return v
rows=[]
for j in range(n()):
 t,id=n(),n();scene,who,en,ctx=s(),s(),s(),s();cat=n();ls=[s() for _ in range(n())];i+=52
 rows.append(dict(id=id,scene=scene,speaker=who,english=en,context=ctx,type=t,category=cat))
assert len(set(r['id'] for r in rows))==2098 and i==268067080
Path(__file__).with_name('source.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf8')
