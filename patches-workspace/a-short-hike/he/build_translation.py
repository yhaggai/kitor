"""Validate the pointed master and export a custom-language CSV.

An incomplete export requires --allow-incomplete and is explicitly named a draft.
This exports text only; it does not install fonts or claim renderer compatibility.
"""
import argparse
import csv
import hashlib
import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent
TOKENS = re.compile(r'<[^>]+>|\{\{[^{}]+\}\}|(?<!\{)\{\d+(?::[^{}]+)?\}(?!\})|\[\[[^\]]+\]\]')


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f'Duplicate translation ID: {key}')
        result[key] = value
    return result


def build(allow_incomplete=False):
    source = ROOT / 'source' / 'english.yarn_lines.csv'
    with source.open(encoding='utf-8-sig', newline='') as handle:
        reader = csv.DictReader(handle)
        fields = reader.fieldnames
        rows = list(reader)
    ids = [row['LineCode'] for row in rows]
    if len(ids) != len(set(ids)):
        raise ValueError('Duplicate source IDs')
    translated = {}
    for path in [ROOT / 'translation.json', *sorted((ROOT / 'drafts').glob('*.json'))]:
        data = json.loads(path.read_text(encoding='utf-8'), object_pairs_hook=unique_object)
        overlap = translated.keys() & data.keys()
        if overlap:
            raise ValueError(f'Duplicate IDs across masters: {sorted(overlap)}')
        translated.update(data)
    unknown = translated.keys() - set(ids)
    if unknown:
        raise ValueError(f'Unknown IDs: {sorted(unknown)}')
    issues = []
    for row in rows:
        key = row['LineCode']
        if key not in translated:
            continue
        target = translated[key]
        original = row['LineText']
        if not isinstance(target, str) or (not target and original):
            issues.append(f'{key}: empty/non-string translation')
            continue
        if Counter(TOKENS.findall(original)) != Counter(TOKENS.findall(target)):
            issues.append(f'{key}: protected tokens differ')
        if original.count('\\n') != target.count('\\n') or original.count('\n') != target.count('\n'):
            issues.append(f'{key}: intentional line-break count differs')
        plain = TOKENS.sub('', target)
        if re.search('[א-ת]', plain) and not re.search('[\u05b0-\u05bc\u05c1\u05c2\u05c7]', plain):
            issues.append(f'{key}: Hebrew entry has no niqqud')
        row['LineText'] = target
    if issues:
        raise ValueError('\n'.join(issues))
    missing = [key for key in ids if key not in translated]
    output = ROOT / 'build'
    output.mkdir(exist_ok=True)
    report = {
        'source_sha256': hashlib.sha256(source.read_bytes()).hexdigest(),
        'source_entries': len(rows),
        'translated_entries': len(translated),
        'pending_entries': len(missing),
        'pending_ids': missing,
        'renderer_verified': False,
        'niqqud_check': 'Presence only; linguistic correctness requires editorial review.',
    }
    (output / 'coverage.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    if missing and not allow_incomplete:
        raise ValueError(f'{len(missing)} entries pending; refusing a release export')
    name = 'LANG_HebrewDraft.yarn_lines.csv' if missing else 'LANG_Hebrew.yarn_lines.csv'
    destination = output / name
    with destination.open('w', encoding='utf-8', newline='') as handle:
        writer = csv.DictWriter(handle, fieldnames=fields)
        writer.writeheader()
        writer.writerows(rows)
    with destination.open(encoding='utf-8', newline='') as handle:
        if list(csv.DictReader(handle)) != rows:
            raise ValueError('CSV round-trip differs')
    print(f'{len(translated)}/{len(rows)} entries translated; {len(missing)} pending. Export: {destination}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--allow-incomplete', action='store_true')
    build(parser.parse_args().allow_incomplete)
