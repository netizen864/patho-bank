#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Export per-batch question files for AI explanation writing.

Reads data/bank.js and writes tools/explanations/input/chXX_bN.json (<=40 q each).
Usage: python3 tools/export_explanation_inputs.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BANK = ROOT / 'data' / 'bank.js'
OUT = ROOT / 'tools' / 'explanations' / 'input'
BATCH_SIZE = 40
PREFIX = 'window.PATHO_DATA = '


def load_bank():
    txt = BANK.read_text(encoding='utf-8').strip()
    assert txt.startswith(PREFIX) and txt.endswith(';')
    txt = txt[len(PREFIX):-1].replace('<\\/', '</')
    return json.loads(txt)


def main():
    data = load_bank()
    OUT.mkdir(parents=True, exist_ok=True)
    for f in OUT.glob('*.json'):
        f.unlink()
    by_ch = {}
    for q in data['questions']:
        by_ch.setdefault(q['ch'], []).append(q)
    n = 0
    for ch, qs in sorted(by_ch.items()):
        for i in range(0, len(qs), BATCH_SIZE):
            chunk = qs[i:i + BATCH_SIZE]
            name = f'ch{ch:02d}_b{i // BATCH_SIZE + 1}'
            items = [{
                'id': q['id'], 'ch': q['ch'], 'num': q['num'],
                'stem': q['stem'], 'options': q['options'],
                'answer': q['answer'], 'orig': q['orig'],
                'disputed': q['disputed'], 'disputedNote': q['disputedNote'],
            } for q in chunk]
            (OUT / f'{name}.json').write_text(
                json.dumps(items, ensure_ascii=False, indent=1), encoding='utf-8')
            n += 1
            print(f'{name}: {len(chunk)} 题')
    print(f'共 {n} 批，输出到 {OUT}')


if __name__ == '__main__':
    main()
