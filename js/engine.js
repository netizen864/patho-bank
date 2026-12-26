/* Queue building + session bookkeeping. */
(function () {
  'use strict';

  var Store = window.Store;
  var DATA = Store.data;

  var chapterById = {};
  DATA.chapters.forEach(function (c) { chapterById[c.id] = c; });

  function chapterName(ch) {
    return chapterById[ch] ? chapterById[ch].name : ('第 ' + ch + ' 章');
  }

  function isVisible(q) {
    return !(Store.settings().hideDisputed && q.disputed);
  }

  function visibleQuestions() {
    return DATA.questions.filter(isVisible);
  }

  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function sortByNum(list) {
    return list.slice().sort(function (a, b) { return a.ch - b.ch || a.num - b.num; });
  }

  function seen(qid) {
    var p = Store.progressOf(qid);
    return !!(p && p.seen > 0);
  }

  function buildPool(params) {
    var mode = params.mode || 'chapter';
    var qs = [], start = 0, title = '', ch = null;

    if (mode === 'chapter') {
      ch = parseInt(params.ch, 10);
      qs = visibleQuestions().filter(function (q) { return q.ch === ch; });
      var at = params.at ? qs.findIndex(function (q) { return q.id === params.at; }) : -1;
      if (at >= 0) start = at;
      else {
        var firstUnseen = qs.findIndex(function (q) { return !seen(q.id); });
        start = firstUnseen >= 0 ? firstUnseen : 0;
      }
      title = '第 ' + ch + ' 章 ' + chapterName(ch);
    } else if (mode === 'random') {
      var chs = (params.chs || '').split(',').filter(Boolean).map(Number);
      var pool = visibleQuestions().filter(function (q) { return !chs.length || chs.indexOf(q.ch) >= 0; });
      shuffle(pool);
      var n = params.n === 'all' ? pool.length : parseInt(params.n, 10);
      qs = pool.slice(0, n > 0 ? n : 20);
      title = '随机练习';
    } else if (mode === 'wrong') {
      ch = params.ch ? parseInt(params.ch, 10) : null;
      qs = sortByNum(Store.wrongIds().map(function (id) { return Store.byId.get(id); })
        .filter(function (q) { return q && isVisible(q) && (!ch || q.ch === ch); }));
      title = ch ? '错题重练 · ' + chapterName(ch) : '错题重练';
    } else if (mode === 'fav') {
      qs = sortByNum(Store.favIds().map(function (id) { return Store.byId.get(id); })
        .filter(function (q) { return q && isVisible(q); }));
      title = '收藏重练';
    } else if (mode === 'ids') {
      qs = (params.ids || '').split(',').map(function (id) { return Store.byId.get(id); })
        .filter(Boolean);
      title = '单题练习';
      if (qs.length === 1) {
        ch = qs[0].ch;
        title = '第 ' + ch + ' 章 · 第 ' + qs[0].num + ' 题';
      }
    }

    var atIdx = params.at ? qs.findIndex(function (q) { return q.id === params.at; }) : -1;
    if (atIdx >= 0 && mode !== 'chapter') start = atIdx;

    return { mode: mode, ch: ch, title: title, questions: qs, start: start };
  }

  function createSession(pool) {
    return {
      mode: pool.mode, ch: pool.ch, startedAt: Date.now(),
      choices: {}, answered: 0, correct: 0, finished: false
    };
  }

  function finishSession(session) {
    if (!session || session.finished) return;
    session.finished = true;
    if (session.answered > 0) {
      Store.addHistory({
        mode: session.mode, ch: session.ch || null,
        startedAt: session.startedAt, endedAt: Date.now(),
        answered: session.answered, correct: session.correct
      });
    }
  }

  window.Engine = {
    chapterName: chapterName,
    isVisible: isVisible,
    visibleQuestions: visibleQuestions,
    shuffle: shuffle,
    buildPool: buildPool,
    createSession: createSession,
    finishSession: finishSession,
    modeLabel: function (h) {
      var names = { chapter: '章节', random: '随机', wrong: '错题', fav: '收藏', ids: '单题' };
      var s = names[h.mode] || h.mode;
      if (h.ch) s += ' · 第' + h.ch + '章';
      return s;
    }
  };
})();
