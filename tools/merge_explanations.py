#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Merge tools/explanations/parts/*.json into tools/explanations/chXX.json.

Each part file is {qid: explanation}. Parts are named like ch05_b1.json.
Usage: python3 tools/merge_explanations.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXPL = ROOT / 'tools' / 'explanations'
PARTS = EXPL / 'parts'
PREFIX = 'window.PATHO_DATA = '


def load_bank():
    txt = (ROOT / 'data' / 'bank.js').read_text(encoding='utf-8').strip()
    assert txt.startswith(PREFIX) and txt.endswith(';')
    return json.loads(txt[len(PREFIX):-1].replace('<\\/', '</'))


def main():
    data = load_bank()
    by_ch = {}
    for q in data['questions']:
        by_ch.setdefault(q['ch'], {}).setdefault(q['id'], q)

    merged = {}
    for f in sorted(PARTS.glob('*.json')):
        raw = json.loads(f.read_text(encoding='utf-8'))
        if not isinstance(raw, dict):
            print(f'  skip {f.name}: not an object')
            continue
        for k, v in raw.items():
            if isinstance(v, str) and v.strip():
                merged[k] = v.strip()

    total = 0
    for ch, qs in sorted(by_ch.items()):
        cur = {}
        for qid in qs:
            if qid in merged:
                cur[qid] = merged[qid]
        out = EXPL / f'ch{ch:02d}.json'
        out.write_text(json.dumps(cur, ensure_ascii=False, indent=1), encoding='utf-8')
        total += len(cur)
        print(f'{out.name}: {len(cur)}/{len(qs)}')
    print(f'合计 {total}/{len(data["questions"])}')


if __name__ == '__main__':
    main()
