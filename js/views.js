/* Views: home, random setup, practice, recite, wrong, fav, notes, search, stats, corrections, settings. */
(function () {
  'use strict';

  var h = window.UI.h, toast = window.UI.toast, hl = window.UI.highlight;
  var excerpt = window.UI.excerpt, fmtTime = window.UI.fmtTime;
  var Store = window.Store, Engine = window.Engine;
  var DATA = Store.data;
  var LETTERS = ['A', 'B', 'C', 'D', 'E'];

  var Views = {};

  /* ---------- shared bits ---------- */

  function topbar(opts) {
    var backHash = opts.back === undefined ? '#/' : opts.back;
    return h('div', { class: 'topbar' },
      backHash ? h('button', { class: 'back', 'aria-label': '返回', onclick: function () { location.hash = backHash; } }, '‹') : null,
      h('div', { class: 'title' }, opts.title || ''),
      opts.right ? h('div', { class: 'meta' }, opts.right) : null
    );
  }

  function bannerIfMemory() {
    return Store.memoryOnly ? h('div', { class: 'banner' }, '浏览器无法保存进度（隐私模式或存储已满），本次记录仅在当前页面有效。') : null;
  }

  function emptyState(emoji, text, btnText, btnHash) {
    return h('div', { class: 'empty' },
      h('div', { class: 'big' }, emoji),
      h('div', null, text),
      btnText ? h('div', { style: { marginTop: '14px' } }, h('a', { class: 'btn btn-primary', href: btnHash || '#/' }, btnText)) : null
    );
  }

  function disputeBadge(q) {
    if (!q.disputed) return null;
    return h('span', { class: 'badge badge-warn', title: q.disputedNote || '答案存疑' }, '存疑');
  }

  function corrBadge(q) {
    if (q.orig === q.answer) return null;
    return h('span', { class: 'badge badge-muted', title: '修正版把答案从 ' + q.orig + ' 订正为 ' + q.answer }, '已订正');
  }

  function explainCard(q) {
    return h('div', { class: 'explain' },
      h('div', { class: 'e-head' },
        h('span', { class: 'e-title' }, '解析'),
        h('span', { class: 'e-tag' }, 'AI 生成，仅供参考')
      ),
      h('div', { class: 'e-body' }, q.explanation || '（暂无解析）')
    );
  }

  function corrNote(q) {
    if (q.orig === q.answer) return null;
    return h('div', { class: 'corr-note' }, '修正版订正：原答案 ' + q.orig + ' → ' + q.answer);
  }

  function chapterCards() {
    return DATA.chapters.map(function (c) {
      var cs = Store.chapterStats(c.id);
      var pct = cs.total ? Math.round(cs.seen * 100 / cs.total) : 0;
      var statText = cs.seen
        ? ('已做 ' + cs.seen + '/' + cs.total + ' · 正确率 ' + (cs.accuracy === null ? '—' : cs.accuracy + '%'))
        : '未开始';
      return h('div', { class: 'ch-card', onclick: function () { location.hash = '#/practice?mode=chapter&ch=' + c.id; } },
        h('div', { class: 'ch-row1' },
          h('div', { class: 'ch-name' }, c.id + '. ' + c.name),
          h('span', { class: 'ch-num' }, c.count + ' 题')
        ),
        h('div', { class: 'ch-row2' },
          h('div', { class: 'bar' + (cs.seen ? ' green' : '') }, h('i', { style: { width: pct + '%' } })),
          h('span', { class: 'ch-stat' }, statText)
        ),
        h('div', { class: 'ch-actions' },
          h('a', { class: 'btn btn-primary btn-sm', href: '#/practice?mode=chapter&ch=' + c.id,
            onclick: function (e) { e.stopPropagation(); } }, '刷题'),
          h('a', { class: 'btn btn-sm', href: '#/recite?ch=' + c.id,
            onclick: function (e) { e.stopPropagation(); } }, '背题模式')
        )
      );
    });
  }

  /* ---------- home ---------- */

  Views.home = {
    mount: function (root) {
      var st = Store.overallStats();
      var pctSeen = st.total ? Math.round(st.seen * 100 / st.total) : 0;
      var wrongN = st.wrongBook, favN = Store.favIds().length, noteN = Store.noteIds().length;

      function entry(ico, label, hash, cnt) {
        return h('a', { class: 'entry', href: hash },
          h('span', { class: 'e-ico' }, ico),
          h('span', { class: 'e-txt' }, label, cnt ? h('span', { class: 'e-cnt' }, ' ' + cnt) : null)
        );
      }

      var wrap = h('div', { class: 'view' },
        h('div', { class: 'home-head' },
          h('h1', null, '病理学刷题'),
          h('span', { class: 'muted small' }, '各论 · ' + DATA.chapters.length + ' 章 · ' + st.total + ' 题')
        ),
        bannerIfMemory(),
        h('section', { class: 'card overview' },
          h('div', { class: 'nums' },
            h('div', null, h('div', { class: 'num' }, st.seen), h('div', { class: 'lbl' }, '已做 / ' + st.total)),
            h('div', null, h('div', { class: 'num' }, st.accuracy === null ? '—' : st.accuracy + '%'), h('div', { class: 'lbl' }, '正确率')),
            h('div', null, h('div', { class: 'num' }, wrongN), h('div', { class: 'lbl' }, '错题本'))
          ),
          h('div', { class: 'bar' }, h('i', { style: { width: pctSeen + '%' } }))
        ),
        h('div', { class: 'grid-entries' },
          entry('🎲', '随机练习', '#/random'),
          entry('📕', '错题本', '#/wrong', wrongN || ''),
          entry('⭐', '收藏夹', '#/fav', favN || ''),
          entry('📝', '笔记', '#/notes', noteN || ''),
          entry('🔍', '搜索', '#/search'),
          entry('📊', '统计', '#/stats'),
          entry('✏️', '订正说明', '#/corrections'),
          entry('⚙️', '设置', '#/settings')
        ),
        h('div', { class: 'sec-title' }, '章节练习'),
        chapterCards(),
        h('div', { class: 'tiny muted', style: { textAlign: 'center', padding: '10px 0 4px' } },
          '题库：袁帅病理学题库（第 5–13 章中文题）· 答案：修正版 · 解析由 AI 生成，仅供参考')
      );
      root.appendChild(wrap);
      return {};
    }
  };

  /* ---------- random setup ---------- */

  Views['random'] = {
    mount: function (root) {
      var selected = {};
      DATA.chapters.forEach(function (c) { selected[c.id] = true; });
      var count = 20;
      var COUNTS = [10, 20, 50, 100, 'all'];

      var chRow = h('div', { class: 'chk-row' });
      var cntRow = h('div', { class: 'chk-row' });

      function renderChips() {
        chRow.innerHTML = '';
        DATA.chapters.forEach(function (c) {
          chRow.appendChild(h('label', { class: 'chk' + (selected[c.id] ? ' on' : '') },
            h('input', { type: 'checkbox', checked: selected[c.id],
              onchange: function () { selected[c.id] = !selected[c.id]; renderChips(); } }),
            c.id + ' ' + c.name));
        });
        cntRow.innerHTML = '';
        COUNTS.forEach(function (n) {
          cntRow.appendChild(h('button', { class: 'chk' + (count === n ? ' on' : ''),
            onclick: function () { count = n; renderChips(); } }, n === 'all' ? '全部' : n + ' 题'));
        });
      }
      renderChips();

      function start() {
        var chs = DATA.chapters.filter(function (c) { return selected[c.id]; }).map(function (c) { return c.id; });
        if (!chs.length) { toast('至少选一章'); return; }
        location.hash = '#/practice?mode=random&n=' + count + '&chs=' + chs.join(',');
      }

      root.appendChild(h('div', { class: 'view' },
        topbar({ back: '#/', title: '随机练习' }),
        h('section', { class: 'card' },
          h('div', { class: 'small muted', style: { marginBottom: '4px' } }, '选择章节（可多选）'),
          chRow
        ),
        h('section', { class: 'card' },
          h('div', { class: 'small muted', style: { marginBottom: '4px' } }, '题量'),
          cntRow
        ),
        h('button', { class: 'btn btn-primary', style: { width: '100%', minHeight: '46px' }, onclick: start }, '开始随机练习')
      ));
      return {};
    }
  };

  /* ---------- practice ---------- */

  Views.practice = {
    mount: function (root, params) {
      var pool = Engine.buildPool(params);
      var qs = pool.questions;

      if (!qs.length) {
        var emoji = pool.mode === 'wrong' ? '📕' : pool.mode === 'fav' ? '⭐' : '📭';
        var msg = pool.mode === 'wrong' ? '错题本是空的，先去刷题吧' :
          pool.mode === 'fav' ? '还没有收藏题目' : '这里没有题目';
        root.appendChild(h('div', { class: 'view' },
          topbar({ back: '#/', title: pool.title }),
          emptyState(emoji, msg, '回首页', '#/')
        ));
        return {};
      }

      var idx = Math.min(pool.start, qs.length - 1);
      var session = Engine.createSession(pool);
      var noteOpen = false;
      var timer = null;

      function q() { return qs[idx]; }

      function clearTimer() { if (timer) { clearTimeout(timer); timer = null; } }

      function answer(letter) {
        var cur = q();
        if (session.choices[cur.id]) return;
        var correct = Store.recordAnswer(cur.id, letter);
        session.choices[cur.id] = letter;
        session.answered += 1;
        if (correct) session.correct += 1;
        noteOpen = false;
        render();
        if (correct && Store.settings().autoNext && idx < qs.length - 1) {
          clearTimer();
          timer = setTimeout(function () { timer = null; next(); }, 600);
        }
      }

      function press(letter) {
        if (session.completed) return;
        if (session.choices[q().id]) return;
        answer(letter);
      }

      function next() {
        clearTimer();
        noteOpen = false;
        if (session.completed) return;
        if (idx < qs.length - 1) { idx += 1; render(true); }
        else { session.completed = true; Engine.finishSession(session); render(true); }
      }

      function prev() {
        clearTimer();
        if (session.completed) { session.completed = false; render(); return; }
        if (idx > 0) { idx -= 1; noteOpen = false; render(true); }
      }

      function jump(i) {
        clearTimer();
        if (i === idx && !session.completed) return;
        session.completed = false;
        idx = i;
        noteOpen = false;
        render(true);
      }

      function toggleFav() {
        var on = Store.toggleFav(q().id);
        toast(on ? '已收藏' : '已取消收藏');
        render();
      }

      function doneCard() {
        var acc = session.answered ? Math.round(session.correct * 100 / session.answered) : 0;
        return h('section', { class: 'card done-card' },
          h('div', { class: 'done-emoji' }, '🎉'),
          h('div', { class: 'done-title' }, '本轮完成'),
          h('div', { class: 'done-nums' }, '作答 ' + session.answered + ' 题 · 答对 ' + session.correct + ' 题 · 正确率 ' + acc + '%'),
          h('div', { class: 'done-btns' },
            h('a', { class: 'btn', href: '#/' }, '回首页'),
            h('button', { class: 'btn btn-primary', onclick: function () {
              session = Engine.createSession(pool);
              idx = 0;
              render(true);
            } }, '再刷一轮')
          )
        );
      }

      function build() {
        var cur = q();
        var chosen = session.choices[cur.id] || null;
        var answered = !!chosen;
        var isLast = idx === qs.length - 1;
        var fav = Store.isFav(cur.id);
        var noteText = Store.noteOf(cur.id);

        var frag = h('div', { class: 'view' });

        var right = [h('b', null, (idx + 1) + '/' + qs.length)];
        if (pool.mode === 'chapter') {
          right.push(h('a', { class: 'chip-link', href: '#/recite?ch=' + cur.ch + '&at=' + cur.id }, '背题'));
        }
        frag.appendChild(topbar({ back: '#/', title: pool.title, right: right }));

        if (session.completed) {
          frag.appendChild(doneCard());
          return frag;
        }

        var card = h('section', { class: 'card' });
        card.appendChild(h('div', { class: 'q-meta' },
          h('span', { class: 'q-no' }, '第 ' + cur.num + ' 题'),
          disputeBadge(cur), corrBadge(cur)
        ));
        if (cur.disputed && cur.disputedNote) {
          card.appendChild(h('div', { class: 'dispute-note' }, '⚠ ' + cur.disputedNote));
        }
        card.appendChild(h('div', { class: 'stem' }, cur.stem));

        var opts = h('div', { class: 'opts' });
        cur.options.forEach(function (optText, i) {
          var letter = LETTERS[i];
          var cls = 'opt';
          if (answered) {
            if (letter === cur.answer) cls += ' is-correct';
            else if (letter === chosen) cls += ' is-wrong';
            else cls += ' is-dim';
          }
          opts.appendChild(h('button', { class: cls, disabled: answered, onclick: function () { answer(letter); } },
            h('span', { class: 'k' }, letter),
            h('span', { class: 't' }, optText)));
        });
        card.appendChild(opts);

        if (answered) {
          var correct = chosen === cur.answer;
          card.appendChild(h('div', { class: 'feedback' },
            h('div', { class: 'fb-line ' + (correct ? 'fb-ok' : 'fb-bad') },
              correct ? '✔ 回答正确' : '✘ 回答错误',
              h('span', { class: 'fb-detail' },
                '正确答案：' + cur.answer + (correct ? '' : '（你的答案：' + chosen + '）'))
            ),
            corrNote(cur),
            explainCard(cur)
          ));
        }

        if (noteOpen) {
          var ta = h('textarea', { placeholder: '写下你的笔记，保存后可在「笔记」页汇总查看…' });
          ta.value = noteText;
          card.appendChild(h('div', { class: 'note-box' }, ta,
            h('div', { class: 'note-actions' },
              h('button', { class: 'btn btn-sm', onclick: function () { noteOpen = false; render(); } }, '取消'),
              h('button', { class: 'btn btn-sm btn-primary', onclick: function () {
                Store.setNote(cur.id, ta.value);
                noteOpen = false;
                toast('笔记已保存');
                render();
              } }, '保存笔记')
            )
          ));
          setTimeout(function () { ta.focus(); ta.selectionStart = ta.value.length; }, 0);
        } else if (noteText) {
          card.appendChild(h('div', { class: 'note-saved' }, '我的笔记：' + noteText));
        }

        frag.appendChild(card);

        var palette = h('details', { class: 'palette-wrap', open: false },
          h('summary', null, '题号导航（共 ' + qs.length + ' 题）'),
          h('div', { class: 'palette' }, qs.map(function (item, i) {
            var ch = session.choices[item.id];
            var cls = 'pbtn';
            if (ch) cls += (ch === item.answer) ? ' st-right' : ' st-wrong';
            if (i === idx) cls += ' st-cur';
            var label = pool.mode === 'chapter' ? item.num : (i + 1);
            return h('button', { class: cls, onclick: function () { jump(i); } }, String(label));
          }))
        );
        frag.appendChild(palette);

        frag.appendChild(h('div', { class: 'bottom-bar' },
          h('div', { class: 'bottom-inner' },
            h('button', { class: 'btn icon-btn' + (fav ? ' icon-on' : ''), title: '收藏 (F)', onclick: toggleFav }, fav ? '★' : '☆'),
            h('button', { class: 'btn icon-btn' + ((noteOpen || noteText) ? ' icon-on' : ''), title: '笔记 (N)', onclick: function () { noteOpen = !noteOpen; render(); } }, '✎'),
            h('button', { class: 'btn', disabled: idx === 0 && !session.completed, onclick: prev }, '上一题'),
            h('button', { class: 'btn btn-primary', onclick: next }, isLast ? '完成本轮' : '下一题')
          )
        ));

        return frag;
      }

      function render(scrollTop) {
        root.innerHTML = '';
        root.appendChild(build());
        if (scrollTop) window.scrollTo(0, 0);
      }

      render(true);

      return {
        onKey: function (e) {
          if (e.metaKey || e.ctrlKey || e.altKey) return;
          var k = e.key;
          if (/^[1-5]$/.test(k)) { press(LETTERS[+k - 1]); e.preventDefault(); }
          else if (/^[a-eA-E]$/.test(k)) { press(k.toUpperCase()); e.preventDefault(); }
          else if (k === 'ArrowRight') { next(); e.preventDefault(); }
          else if (k === 'ArrowLeft') { prev(); e.preventDefault(); }
          else if (k === 'Enter' || k === ' ') {
            if (!session.completed && session.choices[q().id]) { next(); e.preventDefault(); }
          } else if (k === 'f' || k === 'F') { if (!session.completed) toggleFav(); }
          else if (k === 'n' || k === 'N') { if (!session.completed) { noteOpen = !noteOpen; render(); } }
        },
        destroy: function () {
          clearTimer();
          Engine.finishSession(session);
        }
      };
    }
  };

  /* ---------- recite ---------- */

  Views.recite = {
    mount: function (root, params) {
      var ch = params.ch ? parseInt(params.ch, 10) : null;
      if (!ch) {
        root.appendChild(h('div', { class: 'view' },
          topbar({ back: '#/', title: '背题模式' }),
          h('div', { class: 'sec-title' }, '选择章节'),
          DATA.chapters.map(function (c) {
            return h('div', { class: 'ch-card', onclick: function () { location.hash = '#/recite?ch=' + c.id; } },
              h('div', { class: 'ch-row1' },
                h('div', { class: 'ch-name' }, c.id + '. ' + c.name),
                h('span', { class: 'ch-num' }, c.count + ' 题')
              ));
          })
        ));
        return {};
      }

      var qs = Engine.visibleQuestions().filter(function (q) { return q.ch === ch; });
      if (!qs.length) {
        root.appendChild(h('div', { class: 'view' }, topbar({ back: '#/', title: '背题模式' }),
          emptyState('📭', '本章没有题目', '回首页', '#/')));
        return {};
      }
      var idx = 0;
      if (params.at) {
        var i0 = qs.findIndex(function (q) { return q.id === params.at; });
        if (i0 >= 0) idx = i0;
      }

      function next() { if (idx < qs.length - 1) { idx += 1; render(true); } }
      function prev() { if (idx > 0) { idx -= 1; render(true); } }

      function build() {
        var cur = qs[idx];
        var frag = h('div', { class: 'view' });
        frag.appendChild(topbar({
          back: '#/practice?mode=chapter&ch=' + ch + '&at=' + cur.id,
          title: '背题 · ' + Engine.chapterName(ch),
          right: [h('b', null, (idx + 1) + '/' + qs.length)]
        }));

        var card = h('section', { class: 'card' });
        card.appendChild(h('div', { class: 'q-meta' },
          h('span', { class: 'q-no' }, '第 ' + cur.num + ' 题'),
          disputeBadge(cur), corrBadge(cur)
        ));
        if (cur.disputed && cur.disputedNote) {
          card.appendChild(h('div', { class: 'dispute-note' }, '⚠ ' + cur.disputedNote));
        }
        card.appendChild(h('div', { class: 'stem' }, cur.stem));

        var opts = h('div', { class: 'opts' });
        cur.options.forEach(function (optText, i) {
          var letter = LETTERS[i];
          var isAns = letter === cur.answer;
          opts.appendChild(h('div', { class: 'opt ' + (isAns ? 'is-correct' : 'is-dim') },
            h('span', { class: 'k' }, letter),
            h('span', { class: 't' }, optText)));
        });
        card.appendChild(opts);
        card.appendChild(h('div', { class: 'feedback' },
          h('div', { class: 'fb-line fb-ok' }, '正确答案：' + cur.answer),
          corrNote(cur),
          explainCard(cur)
        ));
        frag.appendChild(card);

        frag.appendChild(h('div', { class: 'bottom-bar' },
          h('div', { class: 'bottom-inner' },
            h('button', { class: 'btn', disabled: idx === 0, onclick: prev }, '上一题'),
            h('button', { class: 'btn btn-primary', disabled: idx === qs.length - 1, onclick: next }, '下一题')
          )
        ));
        return frag;
      }

      function render(scrollTop) {
        root.innerHTML = '';
        root.appendChild(build());
        if (scrollTop) window.scrollTo(0, 0);
      }

      render(true);

      return {
        onKey: function (e) {
          if (e.metaKey || e.ctrlKey || e.altKey) return;
          var k = e.key;
          if (k === 'ArrowRight' || k === ' ' || k === 'Enter' || k === 'ArrowDown') { next(); e.preventDefault(); }
          else if (k === 'ArrowLeft' || k === 'ArrowUp') { prev(); e.preventDefault(); }
        }
      };
    }
  };

  /* ---------- wrong book ---------- */

  function groupByChapter(qs) {
    var map = {};
    qs.forEach(function (q) { (map[q.ch] = map[q.ch] || []).push(q); });
    return Object.keys(map).map(Number).sort(function (a, b) { return a - b; })
      .map(function (ch) { return { ch: ch, items: map[ch] }; });
  }

  Views.wrong = {
    mount: function (root) {
      var qs = Store.wrongIds().map(function (id) { return Store.byId.get(id); })
        .filter(function (q) { return q && Engine.isVisible(q); })
        .sort(function (a, b) { return a.ch - b.ch || a.num - b.num; });

      function render() {
        root.innerHTML = '';
        var wrap = h('div', { class: 'view' });
        wrap.appendChild(topbar({ back: '#/', title: '错题本', right: [h('b', null, String(qs.length))] }));
        if (!qs.length) {
          wrap.appendChild(emptyState('📕', '错题本是空的。答错的题会自动出现在这里；之后答对会自动移出。', '去刷题', '#/'));
          root.appendChild(wrap);
          return;
        }
        wrap.appendChild(h('div', { class: 'toolbar' },
          h('a', { class: 'btn btn-primary', href: '#/practice?mode=wrong' }, '重刷全部错题（' + qs.length + '）'),
          h('span', { class: 'spacer' }),
          h('span', { class: 'tiny muted' }, '答对一次即自动移出')
        ));
        groupByChapter(qs).forEach(function (g) {
          wrap.appendChild(h('div', { class: 'sec-title', style: { display: 'flex', alignItems: 'center' } },
            h('span', { style: { flex: 1 } }, '第 ' + g.ch + ' 章 ' + Engine.chapterName(g.ch) + ' · ' + g.items.length + ' 题'),
            h('a', { class: 'btn btn-sm btn-soft', href: '#/practice?mode=wrong&ch=' + g.ch }, '重刷本章')
          ));
          var card = h('section', { class: 'card' });
          g.items.forEach(function (q) {
            var p = Store.progressOf(q.id) || {};
            card.appendChild(h('div', { class: 'list-item' },
              h('div', { class: 'li-main', style: { cursor: 'pointer' },
                onclick: function () { location.hash = '#/practice?mode=ids&ids=' + q.id; } },
                h('div', { class: 'li-title' },
                  h('span', null, '第 ' + q.num + ' 题'), disputeBadge(q),
                  h('span', null, '上次选 ' + (p.lastChoice || '—') + ' · 答案 ' + q.answer + ' · 错 ' + (p.wrong || 1) + ' 次')
                ),
                h('div', { class: 'li-stem' }, excerpt(q.stem, 70))
              ),
              h('div', { class: 'li-side' },
                h('button', { class: 'btn btn-sm', onclick: function (e) {
                  e.stopPropagation();
                  Store.removeFromWrong(q.id);
                  qs = qs.filter(function (x) { return x.id !== q.id; });
                  render();
                  toast('已移出错题本');
                } }, '移出')
              )
            ));
          });
          wrap.appendChild(card);
        });
        root.appendChild(wrap);
      }

      render();
      return {};
    }
  };

  /* ---------- favourites ---------- */

  Views.fav = {
    mount: function (root) {
      function list() {
        return Store.favIds().map(function (id) { return Store.byId.get(id); })
          .filter(Boolean)
          .sort(function (a, b) { return a.ch - b.ch || a.num - b.num; });
      }
      function render() {
        root.innerHTML = '';
        var qs = list();
        var wrap = h('div', { class: 'view' });
        wrap.appendChild(topbar({ back: '#/', title: '收藏夹', right: [h('b', null, String(qs.length))] }));
        if (!qs.length) {
          wrap.appendChild(emptyState('⭐', '还没有收藏题目。刷题时点左下角 ☆ 即可收藏。', '去刷题', '#/'));
          root.appendChild(wrap);
          return;
        }
        wrap.appendChild(h('div', { class: 'toolbar' },
          h('a', { class: 'btn btn-primary', href: '#/practice?mode=fav' }, '重刷全部收藏（' + qs.length + '）')
        ));
        groupByChapter(qs).forEach(function (g) {
          wrap.appendChild(h('div', { class: 'sec-title' }, '第 ' + g.ch + ' 章 ' + Engine.chapterName(g.ch) + ' · ' + g.items.length + ' 题'));
          var card = h('section', { class: 'card' });
          g.items.forEach(function (q) {
            card.appendChild(h('div', { class: 'list-item' },
              h('div', { class: 'li-main', style: { cursor: 'pointer' },
                onclick: function () { location.hash = '#/practice?mode=ids&ids=' + q.id; } },
                h('div', { class: 'li-title' }, h('span', null, '第 ' + q.num + ' 题'), disputeBadge(q), corrBadge(q)),
                h('div', { class: 'li-stem' }, excerpt(q.stem, 70))
              ),
              h('div', { class: 'li-side' },
                h('button', { class: 'btn btn-sm', title: '取消收藏', onclick: function (e) {
                  e.stopPropagation();
                  Store.toggleFav(q.id);
                  render();
                  toast('已取消收藏');
                } }, '★ 取消')
              )
            ));
          });
          wrap.appendChild(card);
        });
        root.appendChild(wrap);
      }
      render();
      return {};
    }
  };

  /* ---------- notes ---------- */

  Views.notes = {
    mount: function (root, params) {
      var term = (params.q || '').trim();
      var all = Store.noteIds().map(function (id) { return Store.byId.get(id); })
        .filter(Boolean)
        .sort(function (a, b) { return a.ch - b.ch || a.num - b.num; });

      var listBox = h('div', null);

      function buildList(t) {
        listBox.innerHTML = '';
        var lt = t.toLowerCase();
        var items = all.filter(function (q) {
          if (!lt) return true;
          return q.stem.toLowerCase().indexOf(lt) >= 0 ||
            Store.noteOf(q.id).toLowerCase().indexOf(lt) >= 0;
        });
        if (!items.length) {
          listBox.appendChild(emptyState('📝', all.length ? '没有匹配的笔记' : '还没有笔记。刷题时点 ✎ 即可给题目记笔记。', all.length ? '' : '去刷题', '#/'));
          return;
        }
        groupByChapter(items).forEach(function (g) {
          listBox.appendChild(h('div', { class: 'sec-title' }, '第 ' + g.ch + ' 章 ' + Engine.chapterName(g.ch) + ' · ' + g.items.length + ' 条'));
          var card = h('section', { class: 'card' });
          g.items.forEach(function (q) {
            var n = Store.state.notes[q.id];
            card.appendChild(h('div', { class: 'list-item', style: { cursor: 'pointer' },
              onclick: function () { location.hash = '#/practice?mode=ids&ids=' + q.id; } },
              h('div', { class: 'li-main' },
                h('div', { class: 'li-title' },
                  h('span', null, '第 ' + q.num + ' 题'), disputeBadge(q),
                  h('span', null, fmtTime(n.updatedAt))
                ),
                h('div', { class: 'li-stem' }, hl(excerpt(q.stem, 60), t)),
                h('div', { class: 'li-sub' }, hl(n.text, t))
              )
            ));
          });
          listBox.appendChild(card);
        });
      }

      var input = h('input', { class: 'input', placeholder: '搜索笔记内容或题干…', type: 'search' });
      input.value = term;
      var debounce = null;
      input.addEventListener('input', function () {
        clearTimeout(debounce);
        debounce = setTimeout(function () { buildList(input.value.trim()); }, 120);
      });

      root.appendChild(h('div', { class: 'view' },
        topbar({ back: '#/', title: '笔记', right: [h('b', null, String(all.length))] }),
        h('div', { class: 'toolbar' }, input),
        listBox
      ));
      buildList(term);
      return {};
    }
  };

  /* ---------- search ---------- */

  Views.search = {
    mount: function (root, params) {
      var input = h('input', { class: 'input', placeholder: '输入关键词，搜索题干或选项…', type: 'search' });
      input.value = (params.q || '').trim();
      var resultBox = h('div', null);
      var debounce = null;

      function run(term) {
        resultBox.innerHTML = '';
        term = term.trim();
        if (!term) {
          resultBox.appendChild(h('div', { class: 'empty' }, '支持搜索题干和选项文字，例如：肝硬化、肾小球、结核'));
          return;
        }
        var lt = term.toLowerCase();
        var hits = [];
        for (var i = 0; i < DATA.questions.length; i++) {
          var q = DATA.questions[i];
          var matched = q.stem.toLowerCase().indexOf(lt) >= 0;
          var optHit = -1;
          if (!matched) {
            for (var j = 0; j < q.options.length; j++) {
              if (q.options[j].toLowerCase().indexOf(lt) >= 0) { optHit = j; matched = true; break; }
            }
          }
          if (matched) hits.push({ q: q, optHit: optHit });
          if (hits.length >= 100) break;
        }
        resultBox.appendChild(h('div', { class: 'tiny muted', style: { margin: '0 2px 8px' } },
          hits.length ? ('找到 ' + hits.length + ' 题' + (hits.length >= 100 ? '（仅显示前 100 条）' : '')) : '没有找到相关题目'));
        if (!hits.length) return;
        var card = h('section', { class: 'card' });
        hits.forEach(function (hr) {
          var q = hr.q;
          card.appendChild(h('div', { class: 'list-item', style: { cursor: 'pointer' },
            onclick: function () { location.hash = '#/practice?mode=ids&ids=' + q.id; } },
            h('div', { class: 'li-main' },
              h('div', { class: 'li-title' },
                h('span', null, '第 ' + q.ch + ' 章 · 第 ' + q.num + ' 题'), disputeBadge(q),
                h('span', null, '答案 ' + q.answer)
              ),
              h('div', { class: 'li-stem' }, hl(excerpt(q.stem, 130), term)),
              hr.optHit >= 0 ? h('div', { class: 'li-sub' },
                h('span', null, LETTERS[hr.optHit] + '. '), hl(excerpt(q.options[hr.optHit], 110), term)) : null
            )
          ));
        });
        resultBox.appendChild(card);
      }

      input.addEventListener('input', function () {
        clearTimeout(debounce);
        debounce = setTimeout(function () { run(input.value); }, 140);
      });

      root.appendChild(h('div', { class: 'view' },
        topbar({ back: '#/', title: '搜索题目' }),
        h('div', { class: 'toolbar' }, input),
        resultBox
      ));
      run(input.value);
      setTimeout(function () { input.focus(); }, 0);
      return {};
    }
  };

  /* ---------- stats ---------- */

  Views.stats = {
    mount: function (root) {
      var st = Store.overallStats();
      var pctSeen = st.total ? Math.round(st.seen * 100 / st.total) : 0;
      var hist = Store.state.history || [];
      var favN = Store.favIds().length, noteN = Store.noteIds().length;

      var rows = DATA.chapters.map(function (c) {
        var cs = Store.chapterStats(c.id);
        return h('tr', null,
          h('td', null, h('a', { href: '#/practice?mode=chapter&ch=' + c.id, style: { color: 'var(--primary)' } }, c.id + '. ' + c.name)),
          h('td', { class: 'r' }, cs.seen + '/' + cs.total),
          h('td', { class: 'r' }, cs.accuracy === null ? '—' : cs.accuracy + '%'),
          h('td', { class: 'r' }, String(cs.wrongBook))
        );
      });

      var histNode = hist.length ? h('section', { class: 'card' }, hist.map(function (e) {
        var acc = e.answered ? Math.round(e.correct * 100 / e.answered) : 0;
        return h('div', { class: 'hist-item' },
          h('span', { class: 'h-time' }, fmtTime(e.startedAt || e.endedAt)),
          h('span', { class: 'h-main' }, Engine.modeLabel(e)),
          h('span', { class: 'muted' }, e.correct + '/' + e.answered + ' · ' + acc + '%')
        );
      })) : h('div', { class: 'empty' }, '还没有练习记录');

      root.appendChild(h('div', { class: 'view' },
        topbar({ back: '#/', title: '统计' }),
        h('section', { class: 'card overview' },
          h('div', { class: 'nums' },
            h('div', null, h('div', { class: 'num' }, st.seen + '/' + st.total), h('div', { class: 'lbl' }, '已做')),
            h('div', null, h('div', { class: 'num' }, st.accuracy === null ? '—' : st.accuracy + '%'), h('div', { class: 'lbl' }, '总正确率')),
            h('div', null, h('div', { class: 'num' }, String(st.wrongBook)), h('div', { class: 'lbl' }, '错题本')),
            h('div', null, h('div', { class: 'num' }, favN + ' / ' + noteN), h('div', { class: 'lbl' }, '收藏 / 笔记'))
          ),
          h('div', { class: 'bar' }, h('i', { style: { width: pctSeen + '%' } }))
        ),
        h('div', { class: 'sec-title' }, '各章进度'),
        h('section', { class: 'card' },
          h('table', { class: 'stats-table' },
            h('thead', null, h('tr', null,
              h('th', null, '章节'), h('th', { class: 'r' }, '已做'), h('th', { class: 'r' }, '正确率'), h('th', { class: 'r' }, '错题'))),
            h('tbody', null, rows)
          )
        ),
        h('div', { class: 'sec-title' }, '最近练习记录'),
        histNode
      ));
      return {};
    }
  };

  /* ---------- corrections ---------- */

  Views.corrections = {
    mount: function (root) {
      var changed = DATA.questions.filter(function (q) { return q.orig !== q.answer; });
      var disputed = DATA.questions.filter(function (q) { return q.disputed; });

      function qline(q) {
        return h('div', { class: 'li-title' },
          h('span', null, '第 ' + q.ch + ' 章 · 第 ' + q.num + ' 题'),
          h('a', { href: '#/practice?mode=ids&ids=' + q.id, style: { color: 'var(--primary)' } }, '查看')
        );
      }

      var changedByCh = [];
      groupByChapter(changed).forEach(function (g) {
        changedByCh.push(h('div', { class: 'sec-title' }, '第 ' + g.ch + ' 章 ' + Engine.chapterName(g.ch) + ' · ' + g.items.length + ' 题'));
        changedByCh.push(h('section', { class: 'card' },
          g.items.map(function (q) {
            return h('div', { class: 'corr-item' },
              h('div', { class: 'ci-line' },
                h('b', null, '第 ' + q.num + ' 题'),
                h('span', { class: 'pill pill-orig' }, q.orig),
                h('span', { class: 'arrow' }, '→'),
                h('span', { class: 'pill pill-new' }, q.answer),
                h('a', { href: '#/practice?mode=ids&ids=' + q.id, style: { color: 'var(--primary)', marginLeft: 'auto', fontSize: '12.5px' } }, '查看题目')
              ),
              h('div', { class: 'li-stem', style: { marginTop: '2px' } }, excerpt(q.stem, 46))
            );
          })
        ));
      });

      root.appendChild(h('div', { class: 'view' },
        topbar({ back: '#/', title: '订正说明' }),
        h('section', { class: 'card' },
          h('div', { class: 'small', style: { lineHeight: 1.75 } },
            '答案以同学们的「病理题库答案 修正版」为准（蓝色手写订正已全部录入）。共 ',
            h('b', null, changed.length),
            ' 题被订正改答案，',
            h('b', null, disputed.length),
            ' 道题在修正版中被标注存疑（画问号/批注，其中 ' + changed.filter(function (q) { return q.disputed; }).length + ' 道同时改了答案），另有第 11 章第 77、78 题被标注「删除」，未收录。',
            h('span', { class: 'muted' }, '（解析为 AI 生成，仅供参考；如有疑问可在题目下用笔记补充。）')
          )
        ),
        h('div', { class: 'sec-title' }, '订正（答案与原印刷不同，共 ' + changed.length + ' 题）'),
        changedByCh,
        h('div', { class: 'sec-title' }, '存疑题（' + disputed.length + '）'),
        h('section', { class: 'card' },
          disputed.map(function (q) {
            return h('div', { class: 'corr-item' },
              h('div', { class: 'ci-line' },
                h('b', null, '第 ' + q.ch + ' 章 · 第 ' + q.num + ' 题'),
                h('span', { class: 'pill pill-new' }, '当前答案 ' + q.answer),
                h('a', { href: '#/practice?mode=ids&ids=' + q.id, style: { color: 'var(--primary)', marginLeft: 'auto', fontSize: '12.5px' } }, '查看题目')
              ),
              h('div', { class: 'li-sub' }, q.disputedNote),
              h('div', { class: 'li-stem', style: { marginTop: '2px' } }, excerpt(q.stem, 46))
            );
          })
        )
      ));
      return {};
    }
  };

  /* ---------- settings ---------- */

  Views.settings = {
    mount: function (root) {
      var s = Store.settings();

      function switchRow(title, sub, checked, onChange) {
        var cb = h('input', { type: 'checkbox', onchange: function () { onChange(cb.checked); } });
        cb.checked = checked;
        return h('div', { class: 'set-row' },
          h('div', { class: 's-main' }, h('div', { class: 's-title' }, title), h('div', { class: 's-sub' }, sub)),
          h('label', { class: 'switch' }, cb, h('span', { class: 'track' }), h('span', { class: 'thumb' }))
        );
      }

      var fileInput = h('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' } });
      fileInput.addEventListener('change', function () {
        var f = fileInput.files && fileInput.files[0];
        if (!f) return;
        var reader = new FileReader();
        reader.onload = function () {
          if (!confirm('导入会覆盖当前浏览器里的全部进度、错题、收藏和笔记，确定继续？')) { fileInput.value = ''; return; }
          var r = Store.importJSON(String(reader.result));
          if (r.ok) { toast('导入成功'); location.hash = '#/'; if (location.hash === '#/') render(); }
          else toast(r.error || '导入失败');
          fileInput.value = '';
        };
        reader.readAsText(f);
      });

      function doExport() {
        var d = new Date();
        var pad = function (x) { return x < 10 ? '0' + x : '' + x; };
        var name = 'patho-progress-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '.json';
        var blob = new Blob([Store.exportJSON()], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = h('a', { href: url, download: name });
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        toast('已导出 ' + name);
      }

      function doReset() {
        if (!confirm('确定重置全部进度吗？错题本、收藏、笔记都会清空（建议先导出备份）。')) return;
        Store.reset();
        toast('已重置');
        location.hash = '#/';
        if (location.hash === '#/') render();
      }

      // A tiny re-render helper bound to app's render (defined lazily to avoid load-order issues)
      function render() { window.AppRender(); }

      root.appendChild(h('div', { class: 'view' },
        topbar({ back: '#/', title: '设置' }),
        h('section', { class: 'card' },
          switchRow('隐藏存疑题', '练习与随机抽题时跳过修正版标注「存疑」的 ' + DATA.questions.filter(function (q) { return q.disputed; }).length + ' 道题', s.hideDisputed, function (v) {
            Store.setSetting('hideDisputed', v);
            toast(v ? '已隐藏存疑题' : '已显示存疑题');
          }),
          switchRow('答对自动下一题', '答对后自动跳到下一题（答错时停留，方便看解析）', s.autoNext, function (v) {
            Store.setSetting('autoNext', v);
            toast(v ? '已开启自动下一题' : '已关闭');
          })
        ),
        h('section', { class: 'card' },
          h('div', { class: 'set-row' },
            h('div', { class: 's-main' },
              h('div', { class: 's-title' }, '导出进度备份'),
              h('div', { class: 's-sub' }, '把进度、错题本、收藏、笔记导出为 JSON 文件，可用于换设备/换浏览器')
            ),
            h('button', { class: 'btn btn-sm', onclick: doExport }, '导出')
          ),
          h('div', { class: 'set-row' },
            h('div', { class: 's-main' },
              h('div', { class: 's-title' }, '导入进度备份'),
              h('div', { class: 's-sub' }, '从之前导出的 JSON 文件恢复（会覆盖当前数据）')
            ),
            h('button', { class: 'btn btn-sm', onclick: function () { fileInput.click(); } }, '导入'),
            fileInput
          )
        ),
        h('section', { class: 'card' },
          h('div', { class: 'set-row' },
            h('div', { class: 's-main' },
              h('div', { class: 's-title' }, '重置全部进度'),
              h('div', { class: 's-sub' }, '清空本机保存的做题记录、错题本、收藏与笔记')
            ),
            h('button', { class: 'btn btn-sm btn-danger', onclick: doReset }, '重置')
          )
        ),
        h('div', { class: 'tiny muted', style: { padding: '4px 4px 0', lineHeight: 1.7 } },
          '数据只保存在当前浏览器的 localStorage 中，不会上传到任何服务器。',
          '换设备或清理浏览器数据前，请先在这里导出备份。',
          '题库共 ' + DATA.questions.length + ' 道题（第 5–13 章中文题）。')
      ));
      return {};
    }
  };

  window.Views = Views;
})();
