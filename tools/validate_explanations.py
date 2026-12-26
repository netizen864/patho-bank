#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Validate AI-generated explanations against the question bank.

Checks (tools/explanations/chXX.json merged from parts/):
  * every question has an explanation, no unknown ids
  * no empty values, 10-120 chars, single paragraph
  * letter references (答案：X / 应选 X / X 项正确 ...) agree with the final answer
  * duplicate keys in a part file are reported

Usage: python3 tools/validate_explanations.py [--parts]
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXPL = ROOT / 'tools' / 'explanations'
PARTS = EXPL / 'parts'
PREFIX = 'window.PATHO_DATA = '

MIN_LEN, MAX_LEN = 10, 120

LETTER_PATTERNS = [
    re.compile(r'(?:正确答案|答案)\s*(?:是|为|应为|[:：])?\s*([A-E])(?![A-Za-z])'),
    re.compile(r'(?:应选|故选|首选|选)\s*([A-E])(?![A-Za-z])'),
    re.compile(r'(?<![A-Za-z])([A-E])\s*项?\s*(?:正确|为正确|是正确|符合|不符|错误|不正确)'),
]


def load_bank():
    txt = (ROOT / 'data' / 'bank.js').read_text(encoding='utf-8').strip()
    assert txt.startswith(PREFIX) and txt.endswith(';')
    return json.loads(txt[len(PREFIX):-1].replace('<\\/', '</'))


def check_text(qid, text, answer, disputed, issues):
    if not isinstance(text, str):
        issues.append(f'{qid}: 非字符串')
        return
    t = text.strip()
    if not t:
        issues.append(f'{qid}: 空解析')
        return
    if '\n' in t or '\r' in t:
        issues.append(f'{qid}: 含换行')
    if len(t) < MIN_LEN or len(t) > MAX_LEN:
        issues.append(f'{qid}: 长度 {len(t)} 越界 ({MIN_LEN}-{MAX_LEN})')
    if '暂无解析' in t:
        issues.append(f'{qid}: 占位文本')
    if disputed and '修正版存疑' not in t:
        issues.append(f'{qid}: 存疑题解析未注明「修正版存疑」')
    if not disputed and '修正版存疑' in t:
        issues.append(f'{qid}: 非存疑题解析出现「修正版存疑」')
    for pat in LETTER_PATTERNS:
        for m in pat.finditer(t):
            if m.group(1) != answer:
                issues.append(f'{qid}: 提到选项 {m.group(1)} 与答案 {answer} 不一致 -> 「{m.group(0)}」')


def main():
    data = load_bank()
    by_id = {q['id']: q for q in data['questions']}

    dup = []
    def hook(pairs):
        seen = set()
        for k, _ in pairs:
            if k in seen:
                dup.append(k)
            seen.add(k)
        return dict(pairs)

    merged = {}
    issues = []
    if PARTS.exists():
        for f in sorted(PARTS.glob('*.json')):
            try:
                raw = json.loads(f.read_text(encoding='utf-8'), object_pairs_hook=hook)
            except Exception as e:  # noqa: BLE001
                issues.append(f'{f.name}: JSON 解析失败 {e}')
                continue
            if not isinstance(raw, dict):
                issues.append(f'{f.name}: 顶层不是对象')
                continue
            for k, v in raw.items():
                if k not in by_id:
                    issues.append(f'{f.name}: 未知题号 {k}')
                    continue
                if k in merged:
                    issues.append(f'{f.name}: 重复题号 {k}（已在其它批次出现）')
                merged[k] = v
    else:
        for ch in range(5, 14):
            f = EXPL / f'ch{ch:02d}.json'
            if f.exists():
                raw = json.loads(f.read_text(encoding='utf-8'), object_pairs_hook=hook)
                merged.update(raw)
    for k in dup:
        issues.append(f'JSON 重复键: {k}')

    for qid, q in by_id.items():
        if qid not in merged:
            continue
        check_text(qid, merged[qid], q['answer'], q['disputed'], issues)

    print('章 | 覆盖 | 缺 | 长度范围')
    for ch in range(5, 14):
        qs = [q for q in data['questions'] if q['ch'] == ch]
        cov = [q for q in qs if q['id'] in merged and isinstance(merged[q['id']], str) and merged[q['id']].strip()]
        missing = [q['id'] for q in qs if q['id'] not in merged]
        lens = [len(merged[q['id']].strip()) for q in cov]
        rng = f'{min(lens)}-{max(lens)}' if lens else '-'
        print(f'{ch:2d} | {len(cov):3d}/{len(qs):3d} | {len(missing):2d} | {rng}' + (f'  缺: {missing[:8]}' if missing else ''))
    total_missing = sum(1 for qid in by_id if qid not in merged)
    print(f'总覆盖 {len(merged)}/{len(by_id)}，缺 {total_missing}，问题 {len(issues)}')
    if issues:
        for x in issues[:60]:
            print('  -', x)
        sys.exit(1)


if __name__ == '__main__':
    main()
