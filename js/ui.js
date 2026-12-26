/* DOM helpers: h() builds elements with textContent only (no HTML injection). */
(function () {
  'use strict';

  function append(el, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) { child.forEach(function (c) { append(el, c); }); return; }
    if (child instanceof Node) { el.appendChild(child); return; }
    el.appendChild(document.createTextNode(String(child)));
  }

  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'class') el.className = v;
        else if (k === 'dataset') Object.assign(el.dataset, v);
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, v);
      });
    }
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }

  var toastTimer = null;
  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 1800);
  }

  /* Build text nodes with <mark> around matches of `needle` (case-insensitive, plain string). */
  function highlight(text, needle) {
    var frag = document.createDocumentFragment();
    if (!needle) { frag.appendChild(document.createTextNode(text)); return frag; }
    var lower = text.toLowerCase();
    var n = needle.toLowerCase();
    var pos = 0;
    while (true) {
      var i = lower.indexOf(n, pos);
      if (i < 0) { frag.appendChild(document.createTextNode(text.slice(pos))); break; }
      if (i > pos) frag.appendChild(document.createTextNode(text.slice(pos, i)));
      frag.appendChild(h('mark', null, text.slice(i, i + n.length)));
      pos = i + n.length;
      if (!n.length) break;
    }
    return frag;
  }

  function excerpt(text, max) {
    if (text.length <= max) return text;
    return text.slice(0, max) + '…';
  }

  function fmtTime(ts) {
    if (!ts) return '';
    var d = new Date(ts);
    var p = function (x) { return x < 10 ? '0' + x : '' + x; };
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function pct(n) { return n + '%'; }

  window.UI = { h: h, toast: toast, highlight: highlight, excerpt: excerpt, fmtTime: fmtTime, pct: pct };
})();
