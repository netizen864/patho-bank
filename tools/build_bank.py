#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Build data/bank.js from the pathology question bank PDF (chapters 5-13, Chinese
questions only), its printed answer key, and the transcribed corrections from the
students' revised answer key (修正版). Also merges AI-generated explanations from
tools/explanations/chXX.json when present.

Usage: python3 tools/build_bank.py
"""
import json
import re
import sys
from collections import Counter
from pathlib import Path

import fitz

ROOT = Path(__file__).resolve().parent.parent
BANK_PDF = Path('/Users/wudw/Desktop/专业学习/病理学/题目/【强烈推荐】病理学题库-from袁帅.pdf')
REVISED_KEY_FILE = ROOT / 'tools' / 'revised_key.json'
EXPL_DIR = ROOT / 'tools' / 'explanations'
OUT_FILE = ROOT / 'data' / 'bank.js'

# (chapter id, name, 1-based PDF page where the chapter's 中文题 starts)
CHAPTERS = [
    (5, '心血管疾病', 126),
    (6, '呼吸系统疾病', 159),
    (7, '消化系统疾病', 193),
    (8, '泌尿系统疾病', 243),
    (9, '生殖系统疾病', 282),
    (10, '淋巴造血系统疾病', 318),
    (11, '内分泌系统疾病', 338),
    (12, '神经系统疾病', 352),
    (13, '传染病', 366),
]

EXPECTED_COUNTS = {5: 160, 6: 160, 7: 160, 8: 160, 9: 160, 10: 90, 11: 80, 12: 87, 13: 160}

# Transcribed from 病理题库答案 修正版 by 邹怡然+王心怡 (handwritten blue-ink marks).
# orig = printed answer in the bank's answer key, new = final answer after corrections.
CORRECTIONS = {
    (5, 18): dict(orig='C', new='D'),
    (5, 50): dict(orig='C', new='C', disputed=True,
                 note='修正版划掉 C，手写「无」（无合适答案）'),
    (5, 61): dict(orig='D', new='E'),
    (5, 124): dict(orig='B', new='B', disputed=True,
                  note='修正版圈出 124.B 并有箭头指向 115.E，含义不明'),
    (5, 152): dict(orig='E', new='D'),
    (6, 7): dict(orig='D', new='D', disputed=True, note='修正版画问号（答案存疑）'),
    (7, 15): dict(orig='B', new='C'),
    (7, 67): dict(orig='C', new='E'),
    (7, 112): dict(orig='B', new='B', disputed=True, note='修正版圈出并画问号（答案存疑）'),
    (7, 143): dict(orig='A', new='D'),
    (8, 43): dict(orig='E', new='B', disputed=True, note='修正版改为 B 并画问号（答案存疑）'),
    (8, 46): dict(orig='D', new='E'),
    (8, 68): dict(orig='D', new='E', disputed=True, note='修正版改为 E 并画问号（答案存疑）'),
    (9, 36): dict(orig='D', new='B'),
    (9, 52): dict(orig='D', new='C'),
    (10, 54): dict(orig='A', new='B'),
    (10, 56): dict(orig='B', new='A', disputed=True,
                   note='修正版把 B 改为 A，但教材认为慢性粒细胞性白血病脾肿大最显著（存疑）'),
    (10, 66): dict(orig='B', new='A'),
    (11, 12): dict(orig='A', new='C'),
    (12, 5): dict(orig='B', new='C'),
    (12, 6): dict(orig='B', new='C'),
    (12, 83): dict(orig='A', new='D'),
    (13, 9): dict(orig='E', new='C'),
    (13, 19): dict(orig='C', new='B'),
}
DELETED = {(11, 77), (11, 78)}

CJK = '\u4e00-\u9fff'
DOT_RE = re.compile(r'(?<=[' + CJK + r'])[.·](?=[' + CJK + r'])')
NUM_RE = re.compile(r'^(\d{1,3})[.．]\s*(.*)$')
OPT_RE = re.compile(r'^([A-E])[.．、]\s*(.*)$')
CJK_CHAR_RE = re.compile(r'[' + CJK + r']')

# Emphasis dots (着重号) in the source PDF survive as stray '.' / '·' next to
# punctuation or at the start of a field, e.g. ".不符合…", "，.错误的是", "。 .不".
LEAD_DOT_RE = re.compile(r'^[.·]\s*')
PUNCT_DOT_RE = re.compile(r'([，。；：、！？）】」])\s*[.·]\s*(?=[' + CJK + r'])')
SPACE_DOT_RE = re.compile(r'\s+[.·](?=[' + CJK + r'])')
LEGIT_DOT_RE = re.compile(r'(?<=\d)[.·](?=\d)')


def clean_final(s):
    s = LEAD_DOT_RE.sub('', s)
    s = PUNCT_DOT_RE.sub(r'\1', s)
    s = SPACE_DOT_RE.sub('', s)
    s = re.sub(r'\s+', ' ', s).strip()
    return s


def stray_dots(s):
    """Dots that are not decimal points between digits."""
    return [m.group(0) for m in re.finditer(r'[.·]', s) if not LEGIT_DOT_RE.match(s, m.start())]


def clean_line(s):
    s = s.replace('\xad', '').replace('\u00ad', '').replace('\u200b', '')
    s = DOT_RE.sub('', s)
    return s.strip()


def is_cjk(ch):
    return bool(CJK_CHAR_RE.match(ch))


def join_parts(parts):
    out = ''
    for p in parts:
        p = p.strip()
        if not p:
            continue
        if not out:
            out = p
        elif is_cjk(out[-1]) or is_cjk(p[0]):
            out += p
        elif out[-1].isascii() and out[-1].isalpha() and p[0].isascii() and p[0].islower():
            out += p  # word broken across lines, e.g. (Kruken|berg)
        else:
            out += ' ' + p
    out = re.sub(r'\s+', ' ', out)
    out = re.sub(r'\s+([，。；：、！？》）】」])', r'\1', out)
    out = re.sub(r'([（【《「])\s+', r'\1', out)
    out = DOT_RE.sub('', out)  # dots straddling a line break, e.g. "肉芽肿." + "不含有"
    return out.strip()


def page_lines(doc, i):
    """Filtered text lines of a page (headers/footers dropped)."""
    out = []
    for l in doc[i].get_text().split('\n'):
        s = clean_line(l)
        if not s or s == '病理学题库':
            continue
        if re.fullmatch(r'\d{1,3}', s):  # page number
            continue
        if re.match(r'^第[一二三四五六七八九十]+章', s):  # running header
            continue
        out.append(s)
    return out


def parse_chinese_questions(doc, start_page):
    lines = []
    end_page = None
    for i in range(start_page - 1, min(len(doc), start_page + 40)):
        pl = page_lines(doc, i)
        if '英文题' in pl:
            lines += pl[:pl.index('英文题')]
            end_page = i + 1
            break
        lines += pl
    if end_page is None:
        raise AssertionError(f'未在第 {start_page} 页起的范围内找到「英文题」分界')
    questions = []
    expect = 1
    cur = None
    cur_opt = None
    for line in lines:
        m = NUM_RE.match(line)
        if m and int(m.group(1)) == expect:
            cur = {'num': expect, 'stem_parts': [m.group(2)] if m.group(2).strip() else [],
                   'options': []}
            questions.append(cur)
            expect += 1
            cur_opt = None
            continue
        if cur is None:
            continue
        m = OPT_RE.match(line)
        if m and ord(m.group(1)) - 65 == len(cur['options']):
            cur['options'].append([m.group(2)])
            cur_opt = len(cur['options']) - 1
            continue
        if cur_opt is None:
            cur['stem_parts'].append(line)
        else:
            cur['options'][cur_opt].append(line)
    return questions, end_page


def parse_answer_key(doc, start_page, stop_page):
    """Return {num: letter} for the 中文题 block of this chapter's answer section."""
    ans_lines = []
    state = 'before'  # before -> seek -> cn -> done
    for i in range(start_page, stop_page - 1):
        for l in page_lines(doc, i):
            s = l.replace(' ', '')
            if state == 'before':
                if s == '答案':
                    state = 'seek'
            elif state == 'seek':
                if s == '中文题':
                    state = 'cn'
            elif state == 'cn':
                if s == '英文题':
                    state = 'done'
                    break
                ans_lines.append(l)
        if state == 'done':
            break
    text = ' '.join(ans_lines)
    key = {}
    for m in re.finditer(r'(\d{1,3})\s*[.．]\s*([A-E])(?![A-Za-z])', text):
        n = int(m.group(1))
        if n in key:
            raise AssertionError(f'答案重复: {n}')
        key[n] = m.group(2)
    return key


def js_escape(s):
    return s.replace('</', '<\\/').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')


def main():
    doc = fitz.open(BANK_PDF)
    revised = None
    if REVISED_KEY_FILE.exists():
        revised = json.loads(REVISED_KEY_FILE.read_text(encoding='utf-8'))['printed']
    result_chapters = []
    all_questions = []
    problems = []
    for idx, (ch, name, start_page) in enumerate(CHAPTERS):
        stop_page = CHAPTERS[idx + 1][2] if idx + 1 < len(CHAPTERS) else len(doc) + 1
        qs, end_page = parse_chinese_questions(doc, start_page)
        key = parse_answer_key(doc, end_page - 1, stop_page)
        key = {n: v for n, v in key.items() if (ch, n) not in DELETED}

        # validate parse
        nums = [q['num'] for q in qs]
        if nums != list(range(1, len(qs) + 1)):
            problems.append(f'ch{ch}: 题号不连续 ({len(qs)} 题)')
        for q in qs:
            if (ch, q['num']) in DELETED:
                continue
            if len(q['options']) != 5:
                problems.append(f'ch{ch} q{q["num"]}: 选项数 {len(q["options"])}')
            stem = join_parts(q['stem_parts'])
            if not stem:
                problems.append(f'ch{ch} q{q["num"]}: 空题干')
            if q['num'] not in key:
                problems.append(f'ch{ch} q{q["num"]}: 答案缺失')
        missing_ans = sorted(set(key) - set(nums))
        extra_ans = sorted(set(nums) - set(key) - {n for (c, n) in DELETED if c == ch})
        if missing_ans:
            problems.append(f'ch{ch}: 答案题号不在题目中 {missing_ans[:10]}')
        if extra_ans:
            problems.append(f'ch{ch}: 题目无答案 {extra_ans[:10]}')

        kept = []
        for q in qs:
            n = q['num']
            if (ch, n) in DELETED:
                continue
            stem = clean_final(join_parts(q['stem_parts']))
            options = [clean_final(join_parts(o)) for o in q['options']]
            orig = key.get(n, '?')
            if revised is not None:
                rk = revised.get(str(ch), {}).get(str(n))
                if rk != orig:
                    problems.append(f'ch{ch} q{n}: 修正版印刷答案 {rk} 与题库答案 {orig} 不一致')
            answer = orig
            disputed = False
            note = ''
            corr = CORRECTIONS.get((ch, n))
            if corr:
                if orig != corr['orig']:
                    problems.append(
                        f'ch{ch} q{n}: 订正表原答案 {corr["orig"]} 与解析出的题库答案 {orig} 不一致')
                answer = corr['new']
                disputed = bool(corr.get('disputed'))
                note = corr.get('note', '')
            qid = f'c{ch:02d}-q{n:03d}'
            kept.append({
                'id': qid, 'ch': ch, 'num': n,
                'stem': stem, 'options': options,
                'answer': answer, 'orig': orig,
                'disputed': disputed, 'disputedNote': note,
            })
        if len(kept) != EXPECTED_COUNTS[ch]:
            problems.append(f'ch{ch}: 题数 {len(kept)} != 期望 {EXPECTED_COUNTS[ch]}')
        result_chapters.append({'id': ch, 'name': name, 'count': len(kept)})
        all_questions.extend(kept)
        print(f'ch{ch} {name}: {len(kept)} 题 (中文题至 PDF p{end_page})')

    # corrections must all hit a question
    qkeys = {(q['ch'], q['num']) for q in all_questions}
    for k in CORRECTIONS:
        if k not in qkeys:
            problems.append(f'订正表条目不存在: {k}')

    # detailed sanity checks on final strings
    for q in all_questions:
        for field, val in [('stem', q['stem'])] + [(f'opt{i}', o) for i, o in enumerate(q['options'])]:
            if not val:
                problems.append(f'{q["id"]} {field}: 空')
            if '\n' in val or '\xad' in val:
                problems.append(f'{q["id"]} {field}: 含换行/软连字符')
            if DOT_RE.search(val) or stray_dots(val):
                problems.append(f'{q["id"]} {field}: 残留点号: {val[:40]}')
            if re.match(r'^[，。；：、！？]', val):
                problems.append(f'{q["id"]} {field}: 以标点开头: {val[:40]}')
            if re.match(r'^[A-E][.．]', val):
                problems.append(f'{q["id"]} {field}: 疑含选项标记: {val[:40]}')
        if q['answer'] not in 'ABCDE':
            problems.append(f'{q["id"]}: 非法答案 {q["answer"]}')

    ids = [q['id'] for q in all_questions]
    if len(set(ids)) != len(ids):
        problems.append('存在重复 id')

    n_changed = sum(1 for q in all_questions if q['orig'] != q['answer'])
    n_disputed = sum(1 for q in all_questions if q['disputed'])
    n_deleted = len(DELETED)
    print(f'合计 {len(all_questions)} 题；改答案 {n_changed}；存疑 {n_disputed}；删除 {n_deleted}')
    if len(all_questions) != 1217:
        problems.append(f'总题数 {len(all_questions)} != 1217')
    if n_changed != 20:
        problems.append(f'改答案题数 {n_changed} != 20')
    if n_disputed != 7:
        problems.append(f'存疑题数 {n_disputed} != 7')

    # merge explanations if present
    expl = {}
    for ch, _, _ in CHAPTERS:
        f = EXPL_DIR / f'ch{ch:02d}.json'
        if f.exists():
            data = json.loads(f.read_text(encoding='utf-8'))
            for k, v in data.items():
                if isinstance(v, str) and v.strip():
                    expl[k] = v.strip()
    covered = 0
    for q in all_questions:
        e = expl.get(q['id'], '')
        q['explanation'] = e
        if e:
            covered += 1
    print(f'解析覆盖: {covered}/{len(all_questions)}')

    if problems:
        print('\n!!! 校验失败:', len(problems))
        for p in problems[:40]:
            print('  -', p)
        sys.exit(1)

    payload = {
        'schemaVersion': 1,
        'chapters': result_chapters,
        'questions': all_questions,
    }
    js = 'window.PATHO_DATA = ' + json.dumps(payload, ensure_ascii=False, separators=(',', ':')) + ';\n'
    js = js_escape(js)
    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    OUT_FILE.write_text(js, encoding='utf-8')

    dist = Counter(q['answer'] for q in all_questions)
    print('答案分布:', dict(sorted(dist.items())))
    print(f'写入 {OUT_FILE} ({OUT_FILE.stat().st_size / 1024:.0f} KB)')


if __name__ == '__main__':
    main()
