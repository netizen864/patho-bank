/* Local progress store (localStorage) + derived stats. */
(function () {
  'use strict';

  var KEY = 'patho.state.v1';
  var APP = 'patho-bank';
  var VERSION = 1;

  var DATA = window.PATHO_DATA;
  var byId = new Map(DATA.questions.map(function (q) { return [q.id, q]; }));

  function fresh() {
    return {
      app: APP, version: VERSION,
      settings: { hideDisputed: false, autoNext: false },
      progress: {}, fav: {}, notes: {}, history: []
    };
  }

  var state = null;
  var memoryOnly = false;

  function sanitize(obj) {
    if (!obj || typeof obj !== 'object' || obj.app !== APP) throw new Error('bad state');
    var base = fresh();
    var out = base;
    out.settings = Object.assign({}, base.settings, obj.settings || {});
    out.settings.hideDisputed = !!out.settings.hideDisputed;
    out.settings.autoNext = !!out.settings.autoNext;
    out.progress = (obj.progress && typeof obj.progress === 'object') ? obj.progress : {};
    out.fav = (obj.fav && typeof obj.fav === 'object') ? obj.fav : {};
    out.notes = (obj.notes && typeof obj.notes === 'object') ? obj.notes : {};
    out.history = Array.isArray(obj.history) ? obj.history.slice(0, 50) : [];
    Object.keys(out.progress).forEach(function (id) {
      if (!byId.has(id)) { delete out.progress[id]; return; }
      var p = out.progress[id];
      if (!p || typeof p !== 'object') { delete out.progress[id]; }
    });
    Object.keys(out.fav).forEach(function (id) { if (!byId.has(id)) delete out.fav[id]; });
    Object.keys(out.notes).forEach(function (id) {
      if (!byId.has(id) || !out.notes[id] || typeof out.notes[id].text !== 'string' || !out.notes[id].text.trim()) {
        delete out.notes[id];
      }
    });
    return out;
  }

  function load() {
    if (state) return state;
    try {
      var raw = localStorage.getItem(KEY);
      state = raw ? sanitize(JSON.parse(raw)) : fresh();
    } catch (e) {
      try {
        var rawBackup = localStorage.getItem(KEY);
        if (rawBackup) localStorage.setItem(KEY + '.backup', rawBackup);
      } catch (e2) { /* ignore */ }
      state = fresh();
    }
    return state;
  }

  function save() {
    if (memoryOnly) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      memoryOnly = true;
    }
  }

  function progressOf(qid) {
    return state.progress[qid] || null;
  }

  function recordAnswer(qid, letter) {
    var q = byId.get(qid);
    if (!q) return false;
    var correct = letter === q.answer;
    var p = state.progress[qid] || { seen: 0, correct: 0, wrong: 0, lastCorrect: null, lastChoice: null, updatedAt: 0 };
    p.seen += 1;
    if (correct) p.correct += 1; else p.wrong += 1;
    p.lastCorrect = correct;
    p.lastChoice = letter;
    p.updatedAt = Date.now();
    state.progress[qid] = p;
    save();
    return correct;
  }

  function removeFromWrong(qid) {
    var p = state.progress[qid];
    if (p && p.lastCorrect === false) {
      p.lastCorrect = null;
      save();
    }
  }

  function isFav(qid) { return Object.prototype.hasOwnProperty.call(state.fav, qid); }

  function toggleFav(qid) {
    if (isFav(qid)) delete state.fav[qid];
    else state.fav[qid] = Date.now();
    save();
    return isFav(qid);
  }

  function noteOf(qid) {
    var n = state.notes[qid];
    return n ? n.text : '';
  }

  function setNote(qid, text) {
    text = (text || '').trim();
    if (text) state.notes[qid] = { text: text, updatedAt: Date.now() };
    else delete state.notes[qid];
    save();
  }

  function addHistory(entry) {
    state.history.unshift(entry);
    if (state.history.length > 50) state.history.length = 50;
    save();
  }

  function wrongIds() {
    return Object.keys(state.progress).filter(function (id) {
      return state.progress[id] && state.progress[id].lastCorrect === false;
    });
  }

  function favIds() {
    return Object.keys(state.fav);
  }

  function noteIds() {
    return Object.keys(state.notes);
  }

  function chapterStats(ch) {
    var total = 0, seen = 0, correct = 0, wrong = 0, wrongBook = 0;
    for (var i = 0; i < DATA.questions.length; i++) {
      var q = DATA.questions[i];
      if (q.ch !== ch) continue;
      total++;
      var p = state.progress[q.id];
      if (p) {
        if (p.seen > 0) seen++;
        correct += p.correct || 0;
        wrong += p.wrong || 0;
        if (p.lastCorrect === false) wrongBook++;
      }
    }
    return {
      total: total, seen: seen, correct: correct, wrong: wrong, wrongBook: wrongBook,
      accuracy: (correct + wrong) ? Math.round(correct * 100 / (correct + wrong)) : null
    };
  }

  function overallStats() {
    var total = DATA.questions.length, seen = 0, correct = 0, wrong = 0;
    DATA.questions.forEach(function (q) {
      var p = state.progress[q.id];
      if (!p) return;
      if (p.seen > 0) seen++;
      correct += p.correct || 0;
      wrong += p.wrong || 0;
    });
    return {
      total: total, seen: seen, correct: correct, wrong: wrong,
      wrongBook: wrongIds().length,
      accuracy: (correct + wrong) ? Math.round(correct * 100 / (correct + wrong)) : null
    };
  }

  function exportJSON() {
    return JSON.stringify(state, null, 1);
  }

  function importJSON(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: '不是合法的 JSON 文件' }; }
    try {
      var clean = sanitize(obj);
      state = clean;
      save();
      return { ok: true };
    } catch (e) {
      return { ok: false, error: '文件内容不是本站的备份数据' };
    }
  }

  function reset() {
    state = fresh();
    memoryOnly = false;
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    save();
  }

  window.Store = {
    data: DATA,
    byId: byId,
    load: load,
    get state() { return state; },
    get memoryOnly() { return memoryOnly; },
    save: save,
    settings: function () { return state.settings; },
    setSetting: function (k, v) { state.settings[k] = !!v; save(); },
    progressOf: progressOf,
    recordAnswer: recordAnswer,
    removeFromWrong: removeFromWrong,
    isFav: isFav,
    toggleFav: toggleFav,
    noteOf: noteOf,
    setNote: setNote,
    addHistory: addHistory,
    wrongIds: wrongIds,
    favIds: favIds,
    noteIds: noteIds,
    chapterStats: chapterStats,
    overallStats: overallStats,
    exportJSON: exportJSON,
    importJSON: importJSON,
    reset: reset
  };
})();
