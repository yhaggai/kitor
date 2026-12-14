"""Read source entries and dialogue context from owned Unity assets."""
import hashlib
import json
import re
import sys
from pathlib import Path

import UnityPy


def sha(value):
 return hashlib.sha256(value.encode()).hexdigest()


def extract(data):
 file=next(data.glob('StreamingAssets/aa/*/dialoguebundle*'))
 db=next(o.read_typetree() for o in UnityPy.load(str(file)).objects if o.type.name=='MonoBehaviour')
 actors={str(a['id']):{f['title']:f['value'] for f in a['fields']} for a in db['actors']}
 entries={};context={};extra={};extra_context={}
 for c in db['conversations']:
  cf={f['title']:f['value'] for f in c['fields']}
  for d in c['dialogueEntries']:
   f={f['title']:f['value'] for f in d['fields']}
   for field,en in f.items():
    if not en or not (field=='Dialogue Text' or re.fullmatch(r'(Alternate|tooltip)\d+',field)):continue
    key=field+'/'+f['Articy Id'];target=entries if field=='Dialogue Text' else extra;contexts=context if field=='Dialogue Text' else extra_context
    assert key not in target or target[key]==en,'Conflicting Articy ID'
    target[key]=en;contexts.setdefault(key,[]).append({'conversation_id':c['id'],'conversation':cf.get('Title'),'entry_id':d['id'],'speaker_id':f.get('Actor'),'speaker':actors.get(f.get('Actor'),{}).get('Name'),'addressee_id':f.get('Conversant'),'outgoing':d['outgoingLinks'],'conditions':d['conditionsString'],'script':d['userScript']})
 lock=next(data.glob('StreamingAssets/AssetBundles/*/lockits/arabic'))
 missing=[];mapped=set()
 for o in UnityPy.load(str(lock)).objects:
  if o.type.name!='MonoBehaviour':continue
  t=o.read_typetree()
  if t['m_Name'] not in ['GeneralLockitArabic','DialoguesLockitArabic']:continue
  for term in t['mSource']['mTerms']:
   if term['TermType']!=0:continue
   key=term['Term']
   if key in extra:
    entries[key]=extra[key];context[key]=extra_context[key]
   if t['m_Name']=='GeneralLockitArabic' and len(term['Languages'])>1 and term['Languages'][1]:
    en=term['Languages'][1];assert key not in entries or entries[key]==en;entries[key]=en
   if key in entries:mapped.add(key)
   else:missing.append({'table':t['m_Name'],'key':key})
 print(json.dumps({
  'english': entries,
  'index': {'schema_version':1,'source_sha256':{k:sha(v) for k,v in entries.items()},
            'context':context,'unmapped_source_keys':sorted(set(entries)-mapped),
            'unresolved_localization_terms':missing,'conversations':len(db['conversations'])},
  'actors': actors,
 }))

if __name__ == '__main__':
 extract(Path(sys.argv[1]))
