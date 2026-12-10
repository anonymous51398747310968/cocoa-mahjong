// シナリオテキストのページの動き(scripts/text-export.ts が、1枚の HTML に入れる)。
// 1) 章の切り替え(上の選び口、前後のボタン、#章ID)と、読んでいた所を覚えること。
// 2) 直しの指示。行を押すと書く画面が開き、指示はこのブラウザにためる(localStorage)。
//    たまった指示は、コメントの「Claude に送る」(claude.use('comments') の sendToClaude)で送るか、コピーしてチャットに貼る。
// スクリプトが動かないときは、全部の章が縦に並ぶだけになる。
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('js');
  var COMMIT = root.getAttribute('data-commit') || '';
  var WHO = { cocoa: 'ココア', chino: 'チノ', rize: 'リゼ', chiya: '千夜', sharo: 'シャロ', tippy: 'ティッピー', narr: '地の文' };
  var TNAME = { msg: '', choice: '選択肢', quiz: '問題の選択肢', pick: '牌えらびの文' };
  var KNAME = { edit: '書きかえ', del: '消す', add: '足す', memo: 'メモ' };
  var $ = function (id) { return document.getElementById(id); };
  var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 覚えられなくても、読むことはできる */ } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { /* 同じ */ } },
  };

  // ---- 章の切り替え ----
  var secs = [].slice.call(document.querySelectorAll('.chapter'));
  var sel = $('chSel'), prev = $('prev'), next = $('next'), intro = document.querySelector('.intro');
  var POS = 'cocoa-text-pos-v1', cur = -1;
  function indexOf(id) { for (var i = 0; i < secs.length; i++) if (secs[i].id === id) return i; return -1; }
  function show(i, n) {
    if (i < 0 || i >= secs.length) i = 0;
    if (i !== cur) {
      secs.forEach(function (s, k) { s.classList.toggle('on', k === i); });
      cur = i; sel.value = secs[i].id; prev.disabled = i === 0; next.disabled = i === secs.length - 1; intro.hidden = i !== 0;
      document.title = secs[i].getAttribute('data-title') + ' | シナリオテキスト';
    }
    var m = n ? secs[i].querySelector('[data-n="' + n + '"]') : null;
    if (m) m.scrollIntoView({ block: 'start' }); else window.scrollTo(0, 0);
  }
  function go(i) {
    if (i < 0 || i >= secs.length) return;
    show(i, 0); store.set(POS, { ch: secs[i].id, n: 0 });
    try { location.hash = secs[i].id; } catch (e) { /* 番地を変えられなくても、章は切り替わっている */ }
    window.scrollTo(0, 0);
  }
  // 章を、番地を変えずに切り替えたとき(指示の「見る」、書きかけに戻る)に、番地を合わせる。読み直したときに、同じ章が開くように
  function sync() { try { if (location.hash.slice(1) !== secs[cur].id) history.replaceState(null, '', '#' + secs[cur].id); } catch (e) { /* 合わせられなくても、章は切り替わっている */ } }
  sel.addEventListener('change', function () { go(indexOf(sel.value)); });
  prev.addEventListener('click', function () { go(cur - 1); });
  next.addEventListener('click', function () { go(cur + 1); });
  window.addEventListener('hashchange', function () { var i = indexOf(location.hash.slice(1)); if (i >= 0 && i !== cur) show(i, 0); });
  var st = 0;
  window.addEventListener('scroll', function () {
    clearTimeout(st);
    st = setTimeout(function () {
      if (document.body.classList.contains('lock')) return;
      var ms = secs[cur].querySelectorAll('.msg'), n = 0;
      for (var k = 0; k < ms.length; k++) { if (ms[k].getBoundingClientRect().bottom > 70) { n = +ms[k].getAttribute('data-n'); break; } }
      store.set(POS, { ch: secs[cur].id, n: n });
    }, 300);
  }, { passive: true });

  // ---- 直しの指示 ----
  // 1件: { id, ch, t(msg/choice/quiz/pick), n(行の番号。行でないものは、直前の行の番号), who, src(もとの文), kind(edit/del/add/memo), text, addWho, commit }
  var EDITS = 'cocoa-text-edits-v1', DRAFT = 'cocoa-text-draft-v1';
  var edits = store.get(EDITS);
  if (!Array.isArray(edits)) edits = [];
  function saveEdits() { store.set(EDITS, edits); }
  function chapterTitle(id) { var i = indexOf(id); return i < 0 ? id : secs[i].getAttribute('data-title'); }
  function targetOf(node) {
    var e = node.closest ? node.closest('[data-src]') : null;
    if (!e) return null;
    var sec = e.closest('.chapter');
    if (!sec) return null;
    var t = e.getAttribute('data-t') || 'msg';
    return { el: e, ch: sec.id, t: t, n: +(e.getAttribute(t === 'msg' ? 'data-n' : 'data-near') || 0), who: e.getAttribute('data-who') || '', src: e.getAttribute('data-src') || '' };
  }
  /** 指示が指している行を、いまのページから探す。番号も文も同じもの → 文が同じもの(載せ直して番号がずれたとき) */
  function findEl(x) {
    var i = indexOf(x.ch);
    if (i < 0) return null;
    var list = secs[i].querySelectorAll(x.t === 'msg' ? '.msg' : '[data-t="' + x.t + '"]'), same = null;
    for (var k = 0; k < list.length; k++) {
      if (list[k].getAttribute('data-src') !== x.src) continue;
      if (+(list[k].getAttribute(x.t === 'msg' ? 'data-n' : 'data-near') || 0) === x.n) return list[k];
      if (!same) same = list[k];
    }
    return same;
  }
  function sameTarget(a, b) { return a.ch === b.ch && a.t === b.t && a.src === b.src && a.n === b.n; }
  function whereText(x) {
    return chapterTitle(x.ch) + ' ' + (x.t === 'msg' ? x.n + (x.who ? ' ' + (WHO[x.who] || x.who) : '') : TNAME[x.t] + '(' + x.n + ' のあと)');
  }
  function reqText(x) {
    if (x.kind === 'del') return 'この行を消す';
    if (x.kind === 'add') return (WHO[x.addWho] || x.addWho) + '「' + x.text + '」をこの後に足す';
    return x.text;
  }
  /** ページの行に、たまっている指示を出す */
  function paint() {
    [].forEach.call(document.querySelectorAll('.req'), function (r) { r.remove(); });
    [].forEach.call(document.querySelectorAll('.has-del'), function (r) { r.classList.remove('has-del'); });
    edits.forEach(function (x) {
      var e = findEl(x);
      if (!e) return;
      var r = el('div', 'req');
      r.appendChild(el('b', '', KNAME[x.kind]));
      r.appendChild(document.createTextNode(reqText(x)));
      e.appendChild(r);
      if (x.kind === 'del') e.classList.add('has-del');
    });
    $('reqN').textContent = String(edits.length);
    $('reqBtn').classList.toggle('some', edits.length > 0);
  }

  // 行の長さ(check:text と同じ数え方。{n} は、いちばん長い呼び方で数える)
  function plain(s) { return s.replace(/\{n\}/g, 'ＮＮＮＮＮＮちゃん').replace(/\{name\}/g, 'ＮＮＮＮＮＮ').replace(/\[([^|\]]+)\|[^\]]+\]/g, '$1').replace(/\*/g, ''); }
  function lengths(text) { return plain(text).split('\n').map(function (l) { return Array.from(l).length; }); }

  // ---- 書く画面 ----
  var ed = el('div', 'panel'); ed.id = 'ed'; ed.hidden = true; ed.setAttribute('role', 'dialog'); ed.setAttribute('aria-modal', 'true'); ed.setAttribute('aria-labelledby', 'edT');
  ed.innerHTML = '<div class="ph"><div class="pt" id="edT"></div><button type="button" class="px" id="edX" aria-label="とじる">×</button></div>'
    + '<div class="pb"><div class="tabs" id="edK">'
    + '<button type="button" data-k="edit">書きかえる</button><button type="button" data-k="del">消す</button><button type="button" data-k="add">後に足す</button><button type="button" data-k="memo">メモ</button></div>'
    + '<div class="row" id="edWhoRow"><label for="edWho">話す人</label><select id="edWho"></select></div>'
    + '<label class="sr" for="edTx" id="edTxL">文</label><textarea id="edTx" rows="5" maxlength="600" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>'
    + '<div class="cnt" id="edC"></div><div class="help" id="edH"></div>'
    + '<div class="acts"><button type="button" class="b1" id="edS">指示に入れる</button></div>'
    + '<div class="sub">もとの文</div><div class="orig" id="edO"></div>'
    + '<div class="sub" id="edML">この行に入れた指示</div><div id="edM"></div></div>';
  document.body.appendChild(ed);
  Object.keys(WHO).forEach(function (w) { var o = el('option', '', WHO[w]); o.value = w; $('edWho').appendChild(o); });
  var now = null, kind = 'edit';
  var HELP = {
    edit: '[字|よみ] はふりがな、*字* は強調、{n} は主人公の呼び方。改行は、ゲームの改行になる。',
    del: 'この行を消す指示を入れる。理由があれば、メモにも書ける。',
    add: 'この行の後ろに、新しい行を足す。話す人をえらんで、文を書く。',
    memo: '「もっとやわらかく」「この説明は前に出したい」のように、してほしいことを書く。',
  };
  var LIMIT = { msg: [26, 26, 24], choice: [18], quiz: [13] };
  function mine() { return edits.filter(function (x) { return now && sameTarget(x, now); }); }
  function setKind(k) {
    kind = k;
    [].forEach.call($('edK').children, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-k') === k)); });
    var old = mine().filter(function (x) { return x.kind === k; })[0];
    $('edWhoRow').hidden = k !== 'add';
    $('edTx').hidden = k === 'del';
    $('edC').hidden = k === 'del' || k === 'memo';
    $('edH').textContent = HELP[k];
    $('edTx').placeholder = k === 'memo' ? 'してほしいこと' : k === 'add' ? '足す行の文' : '';
    $('edTx').value = k === 'edit' ? (old ? old.text : now.src) : k === 'memo' ? (old ? old.text : '') : '';
    if (k === 'add') $('edWho').value = now.who || 'cocoa';
    $('edS').textContent = k === 'del' ? '消す指示を入れる' : k === 'add' ? 'この行を足す指示を入れる' : old ? '指示を書きかえる' : '指示に入れる';
    count();
  }
  function count() {
    var box = $('edC'), lim = kind === 'add' ? LIMIT.msg : LIMIT[now.t];
    box.textContent = '';
    if (kind === 'del' || kind === 'memo' || !lim) return;
    var ls = lengths($('edTx').value);
    ls.forEach(function (len, i) {
      var max = lim[i];
      box.appendChild(el('span', max === undefined || len > max ? 'over' : '', (lim.length > 1 ? (i + 1) + '行目 ' : '') + len + (max === undefined ? '' : '/' + max)));
    });
    if (ls.length > lim.length) box.appendChild(el('span', 'over', lim.length + '行まで(いま' + ls.length + '行)'));
  }
  function listMine() {
    var box = $('edM'), list = mine();
    box.textContent = '';
    $('edML').hidden = !list.length;
    list.forEach(function (x) {
      var r = el('div', 'item');
      var t = el('div', 'it'); t.appendChild(el('b', '', KNAME[x.kind])); t.appendChild(document.createTextNode(reqText(x)));
      var b = el('button', 'b3', '取り消す'); b.type = 'button';
      b.addEventListener('click', function () { edits = edits.filter(function (y) { return y !== x; }); saveEdits(); paint(); listMine(); setKind(kind); });
      r.appendChild(t); r.appendChild(b); box.appendChild(r);
    });
  }
  // 重ねる画面を出しているあいだは、下の本文を動かさない。閉じたら、開く前に読んでいた所へ戻す(欄に入ると、下の本文が動く端末があるため)
  var lockY = -1;
  function lock(on) {
    if (on) { if (lockY < 0) lockY = window.scrollY; document.body.classList.add('lock'); return; }
    document.body.classList.remove('lock');
    var y = lockY; lockY = -1;
    if (y >= 0 && Math.abs(window.scrollY - y) > 1) window.scrollTo(0, y);
  }
  function unlockAt(e) { lockY = -1; lock(false); e.scrollIntoView({ block: 'center' }); }
  function openEd(t, k, draft) {
    now = { ch: t.ch, t: t.t, n: t.n, who: t.who, src: t.src };
    $('edT').textContent = whereText(now);
    $('edO').textContent = t.src;
    // 行でないもの(選択肢など)は、書きかえるとメモだけ
    [].forEach.call($('edK').children, function (b) { var kk = b.getAttribute('data-k'); b.hidden = t.t !== 'msg' && (kk === 'del' || kk === 'add'); });
    $('edK').classList.toggle('two', t.t !== 'msg');
    ed.hidden = false; lock(true);
    setKind(k || 'edit');
    if (draft) { $('edTx').value = draft.text; if (draft.who) $('edWho').value = draft.who; count(); }
    listMine();
    ed.querySelector('.pb').scrollTop = 0;
  }
  function closeEd() { ed.hidden = true; lock(false); now = null; store.del(DRAFT); }
  /** 書きかけを控える(スマホでは、ページがいつ読み直されるか分からない) */
  function keepDraft() { if (now) store.set(DRAFT, { at: now, kind: kind, text: $('edTx').value, who: $('edWho').value }); }
  $('edK').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { setKind(b.getAttribute('data-k')); keepDraft(); } });
  $('edTx').addEventListener('input', function () { count(); keepDraft(); });
  $('edWho').addEventListener('change', keepDraft);
  $('edX').addEventListener('click', closeEd);
  $('edS').addEventListener('click', function () {
    var text = $('edTx').value.replace(/\s+$/, '');
    if (kind !== 'del' && !text) { $('edH').textContent = '文が空です。消すときは「消す」をえらんでください。'; return; }
    if (kind === 'edit' && text === now.src) { $('edH').textContent = 'もとの文と同じです。'; return; }
    // 書きかえる・消す・メモは、1つの行に1つずつ(入れ直すと置きかわる)。足すは、いくつでも
    if (kind !== 'add') edits = edits.filter(function (x) { return !(sameTarget(x, now) && x.kind === kind); });
    edits.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ch: now.ch, t: now.t, n: now.n, who: now.who, src: now.src, kind: kind, text: kind === 'del' ? '' : text, addWho: kind === 'add' ? $('edWho').value : '', commit: COMMIT });
    saveEdits(); paint(); closeEd();
  });
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a.pg') : null;
    if (a) { e.preventDefault(); go(indexOf(a.getAttribute('href').slice(1))); return; }
    if (e.target.closest('.panel') || e.target.closest('.bar')) return;
    if (String(window.getSelection ? window.getSelection() : '')) return;
    var t = targetOf(e.target);
    if (t) openEd(t);
  });

  // ---- 一覧と、送る画面 ----
  var out = el('div', 'panel'); out.id = 'out'; out.hidden = true; out.setAttribute('role', 'dialog'); out.setAttribute('aria-modal', 'true'); out.setAttribute('aria-labelledby', 'outT');
  out.innerHTML = '<div class="ph"><div class="pt" id="outT"></div><button type="button" class="px" id="outX" aria-label="とじる">×</button></div>'
    + '<div class="pb"><div id="outL"></div>'
    + '<div class="acts"><button type="button" class="b1" id="outS">Claude に送る</button><button type="button" class="b2" id="outC">コピー</button></div>'
    + '<div class="status" id="outM" role="status"></div><div class="help" id="outH"></div>'
    + '<div class="sub">送る文</div><label class="sr" for="outTx">送る文</label><textarea id="outTx" rows="8" readonly></textarea>'
    + '<div class="acts"><button type="button" class="b3" id="outD">一覧を空にする</button></div></div>';
  document.body.appendChild(out);
  var CAP = 3500; // コメント1つは 4 KiB まで。少し余らせる
  var bytes = function (s) { try { return new TextEncoder().encode(s).length; } catch (e) { return unescape(encodeURIComponent(s)).length; } };
  var head = function (s) { var a = Array.from(s.replace(/\n/g, ' / ')); return a.length > 40 ? a.slice(0, 40).join('') + '…' : a.join(''); };
  function ordered() {
    return edits.slice().sort(function (a, b) { return indexOf(a.ch) - indexOf(b.ch) || a.n - b.n; });
  }
  function itemText(x, i) {
    var where = x.ch + ' ' + (x.t === 'msg' ? '#' + x.n + (x.who ? ' ' + (WHO[x.who] || x.who) : '') : TNAME[x.t] + '(#' + x.n + ' のあと)');
    var s = '■' + i + ' ' + where + ' [' + (x.kind === 'add' ? 'この後に足す: ' + (WHO[x.addWho] || x.addWho) : KNAME[x.kind]) + ']\n元: ' + head(x.src) + '\n';
    if (x.kind === 'edit' || x.kind === 'add') s += '新:\n' + x.text + '\n';
    else if (x.kind === 'memo') s += 'メモ: ' + x.text + '\n';
    return s;
  }
  /** 送る文を作る。1つのコメントに入るぶんだけ入れ、残りは次に送る */
  function compose() {
    var list = ordered(), took = [], body = '', commits = {};
    for (var i = 0; i < list.length; i++) {
      var s = itemText(list[i], took.length + 1);
      if (took.length && bytes(body + s) > CAP - 160) break;
      body += s; took.push(list[i]); commits[list[i].commit || '?'] = 1;
    }
    var rest = list.length - took.length;
    var text = '【シナリオテキストの直し】' + took.length + '件(本文 ' + Object.keys(commits).join('・') + ')' + (rest ? '。ほかに' + rest + '件、あとで送る' : '') + '\n' + body;
    return { text: text.replace(/\n$/, ''), items: took, rest: rest };
  }
  // コメント(Claude に送る)が使えるか。使えないときは、コピーだけ
  // 入口(window.claude)が最初に無くても、読み終わったときと、送る画面を開いたときに、もう一度見る
  var cm = null, cmState = 'none', canSend = '', hooked = false;
  function hook() {
    if (hooked || !window.claude || typeof window.claude.use !== 'function') return;
    hooked = true; cmState = 'wait';
    var end = function (c) { cm = c || null; cmState = cm ? 'ok' : 'none'; if (!out.hidden) refreshSend(); };
    try { window.claude.use('comments').then(end, function () { end(null); }); } catch (e) { end(null); }
  }
  hook();
  window.addEventListener('load', hook);
  var busy = false;
  function refreshSend() {
    var b = $('outS'), h = $('outH');
    b.disabled = true;
    if (!edits.length) { h.textContent = ''; return; }
    if (cmState === 'wait') { h.textContent = 'Claude に送れるか確かめています。「コピー」は、いまでも使えます。'; return; }
    if (cmState === 'none' || !cm) { h.textContent = 'この画面からは Claude に送れません。「コピー」を押して、チャットに貼ってください。'; return; }
    h.textContent = '「Claude に送る」は、指示をコメントとして送ります(はじめの1回は、許可を聞かれます)。送れないときは「コピー」を押して、チャットに貼ってください。';
    cm.canSendToClaude().then(function (v) {
      canSend = v;
      if (v === 'available') { b.disabled = busy || !edits.length; return; }
      h.textContent = (v === 'no_session' ? 'いま、受け取れる Claude のチャットがありません。' : 'この画面からは Claude に送れません。') + '「コピー」を押して、チャットに貼ってください。';
    }, function () { h.textContent = 'Claude に送れるか確かめられませんでした。「コピー」を押して、チャットに貼ってください。'; });
  }
  function refreshOut() {
    var box = $('outL'), list = ordered();
    $('outT').textContent = '直しの指示 ' + list.length + '件';
    box.textContent = '';
    if (!list.length) box.appendChild(el('p', 'empty', 'まだありません。本文の行を押すと、直しの指示を書けます。'));
    list.forEach(function (x) {
      var r = el('div', 'item');
      var t = el('div', 'it');
      t.appendChild(el('small', '', whereText(x) + (findEl(x) ? '' : '(いまのページに、この行が見つかりません)')));
      t.appendChild(el('b', '', KNAME[x.kind])); t.appendChild(document.createTextNode(reqText(x)));
      var see = el('button', 'b3', '見る'); see.type = 'button';
      see.addEventListener('click', function () { var e = findEl(x); if (!e) return; out.hidden = true; show(indexOf(x.ch), 0); sync(); unlockAt(e); });
      var b = el('button', 'b3', '取り消す'); b.type = 'button';
      b.addEventListener('click', function () { edits = edits.filter(function (y) { return y !== x; }); saveEdits(); paint(); refreshOut(); });
      r.appendChild(t); r.appendChild(see); r.appendChild(b); box.appendChild(r);
    });
    var c = compose();
    $('outTx').value = list.length ? c.text : '';
    $('outC').disabled = !list.length;
    $('outD').hidden = !list.length; armed = false; $('outD').textContent = '一覧を空にする';
    refreshSend();
  }
  function say(text, bad) { var m = $('outM'); m.textContent = text; m.classList.toggle('bad', !!bad); }
  function openOut() { hook(); out.hidden = false; lock(true); say(''); refreshOut(); out.querySelector('.pb').scrollTop = 0; }
  function closeOut() { out.hidden = true; lock(false); }
  $('reqBtn').addEventListener('click', openOut);
  $('outX').addEventListener('click', closeOut);
  $('outS').addEventListener('click', function () {
    if (busy || !cm || canSend !== 'available' || !edits.length) return;
    var c = compose(), anchorEl = document.querySelector('.chapter.on .chead h2') || document.body;
    busy = true; $('outS').disabled = true; say('送っています…');
    cm.anchorFor(anchorEl).then(function (anchor) { return cm.sendToClaude({ anchor: anchor, text: c.text }); }).then(function () {
      // 送れたと分かったときだけ、一覧から外す
      edits = edits.filter(function (x) { return c.items.indexOf(x) < 0; });
      saveEdits(); paint(); busy = false; refreshOut();
      say(c.items.length + '件を送りました。Claude の返事は、コメントに付きます。' + (edits.length ? '残りの' + edits.length + '件は、もう一度「Claude に送る」を押してください。' : ''));
    }, function (e) {
      busy = false; refreshSend();
      var code = e && e.code;
      if (code === 'consent_required') say('送られていません。コメントとして送る許可が、まだありません。もう一度押して、聞かれたら許可してください。聞かれないときは、「コピー」を押して、チャットに貼ってください。', true);
      else if (code === 'claude_unavailable') say('送られていません。いま、Claude に届けられません。「コピー」を押して、チャットに貼ってください。', true);
      else if (code === 'forbidden' || code === 'not_granted' || code === 'capability_disabled' || code === 'capability_removed') say('送られていません。この画面からは送れません。「コピー」を押して、チャットに貼ってください。', true);
      else if (code === 'invalid' || code === 'transform_error') say('送られていません。この文は、コメントとして送れませんでした。「コピー」を押して、チャットに貼ってください。', true);
      else if (code === 'rate_limited') say('送られていません。続けて送りすぎました。少し待ってから、もう一度押してください。', true);
      else say('送れたか確かめられませんでした。指示は消していません。コメントの一覧に無ければ、「コピー」を押して、チャットに貼ってください。', true);
    });
  });
  $('outC').addEventListener('click', function () {
    var tx = $('outTx');
    var done = function () { say('コピーしました。Claude のチャットに貼って送ってください。送ったら、「一覧を空にする」で消せます。'); };
    var pickAll = function () { tx.focus(); tx.select(); try { tx.setSelectionRange(0, tx.value.length); } catch (e) { /* 選べなくても、長押しで選べる */ } };
    var byHand = function () { pickAll(); tx.scrollIntoView({ block: 'nearest' }); say('コピーできませんでした。下の「送る文」を全部選んでコピーし、チャットに貼ってください。', true); };
    var old = function () { pickAll(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; } if (ok) done(); else byHand(); };
    try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(tx.value).then(done, old); else old(); } catch (e) { old(); }
  });
  var armed = false;
  $('outD').addEventListener('click', function () {
    if (!armed) { armed = true; $('outD').textContent = 'もう一度押すと、' + edits.length + '件を消します'; return; }
    edits = []; saveEdits(); paint(); refreshOut(); say('一覧を空にしました。');
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (!ed.hidden) closeEd(); else if (!out.hidden) closeOut(); } });

  // ---- はじめ ----
  var saved = store.get(POS), h = indexOf(location.hash.slice(1));
  if (h >= 0) show(h, saved && saved.ch === secs[h].id ? saved.n : 0);
  else if (saved && indexOf(saved.ch) >= 0) show(indexOf(saved.ch), saved.n);
  else show(0, 0);
  paint();
  // 書いている途中で読み直されたら、同じ行の書く画面に戻す
  var d = store.get(DRAFT);
  if (d && d.at) {
    var e0 = findEl(d.at);
    if (e0) { show(indexOf(d.at.ch), 0); sync(); e0.scrollIntoView({ block: 'center' }); openEd(targetOf(e0), d.kind, d); } else store.del(DRAFT);
  }
})();
