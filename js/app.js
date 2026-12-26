/* App: hash router, keyboard dispatch, boot. */
(function () {
  'use strict';

  var Store = window.Store, Views = window.Views;
  var root = document.getElementById('app');
  var current = null;
  var lastRoute = null;

  function parseHash() {
    var raw = location.hash || '';
    if (raw.charAt(0) === '#') raw = raw.slice(1);
    var qi = raw.indexOf('?');
    var path = qi >= 0 ? raw.slice(0, qi) : raw;
    var qs = qi >= 0 ? raw.slice(qi + 1) : '';
    var params = {};
    if (qs) {
      qs.split('&').forEach(function (pair) {
        if (!pair) return;
        var eq = pair.indexOf('=');
        var k = eq >= 0 ? pair.slice(0, eq) : pair;
        var v = eq >= 0 ? pair.slice(eq + 1) : '';
        try { k = decodeURIComponent(k); } catch (e) { /* keep raw */ }
        try { v = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e2) { /* keep raw */ }
        params[k] = v;
      });
    }
    var name = 'home';
    if (path && path !== '/') {
      var seg = path.replace(/^\/+|\/+$/g, '');
      if (Views[seg]) name = seg;
    }
    return { name: name, params: params };
  }

  function render() {
    var r = parseHash();
    if (current && typeof current.destroy === 'function') {
      try { current.destroy(); } catch (e) { /* ignore */ }
    }
    current = null;
    root.innerHTML = '';
    var view = Views[r.name] || Views.home;
    try {
      current = view.mount(root, r.params) || {};
    } catch (err) {
      root.appendChild(window.UI.h('div', { class: 'view' },
        window.UI.h('div', { class: 'empty' },
          window.UI.h('div', { class: 'big' }, '😵'),
          window.UI.h('div', null, '页面出错了：' + (err && err.message ? err.message : err)),
          window.UI.h('div', { style: { marginTop: '14px' } },
            window.UI.h('a', { class: 'btn btn-primary', href: '#/' }, '回首页'))
        )));
      if (window.console) console.error(err);
    }
    var routeKey = r.name + '?' + location.hash;
    if (routeKey !== lastRoute) {
      lastRoute = routeKey;
      window.scrollTo(0, 0);
    }
    var titles = {
      random: '随机练习', practice: '刷题', recite: '背题模式',
      wrong: '错题本', fav: '收藏夹', notes: '笔记', search: '搜索', stats: '统计',
      corrections: '订正说明', settings: '设置'
    };
    document.title = r.name === 'home' ? '病理学刷题' : ((titles[r.name] || '病理学刷题') + ' · 病理学刷题');
  }

  window.AppRender = render;

  function isTyping(e) {
    var t = e.target;
    if (!t || !t.tagName) return false;
    var tag = t.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable;
  }

  document.addEventListener('keydown', function (e) {
    if (isTyping(e)) return;
    if (!current || typeof current.onKey !== 'function') return;
    current.onKey(e);
  });

  window.addEventListener('hashchange', render);
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) render();
  });

  Store.load();
  if (!location.hash) {
    try { history.replaceState(null, '', '#/'); } catch (e) { location.hash = '#/'; }
  }
  render();
})();
