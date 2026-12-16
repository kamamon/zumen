'use strict';
(function () {
  const KEY = 'zumen.v1';
  const view = document.getElementById('view');
  const $ = (s, e) => (e || document).querySelector(s);
  const $$ = (s, e) => Array.from((e || document).querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  const PASS = 0.8;

  /* ---------- 記録 ---------- */
  let st;
  function load() {
    try { st = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { st = {}; }
    st.q = st.q || {}; st.ch = st.ch || {}; st.rd = st.rd || {}; st.kz = st.kz || {}; st.df = st.df || {};
    st.days = st.days || []; st.rank = st.rank || 0;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* 保存できない環境でも遊べる */ } }
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  function touchDay() { const t = ymd(new Date()); if (st.days[st.days.length - 1] !== t) { st.days.push(t); if (st.days.length > 400) st.days.shift(); } }
  function streak() {
    const set = new Set(st.days), d = new Date(); let n = 0;
    if (!set.has(ymd(d))) d.setDate(d.getDate() - 1);
    while (set.has(ymd(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function record(id, ok) {
    if (!id) return;
    const r = st.q[id] || (st.q[id] = { c: 0, w: 0, b: 0 });
    if (ok) { r.c++; r.b = Math.min(r.b + 1, 3); } else { r.w++; r.b = 0; }
    touchDay(); save();
  }
  const learned = id => !!(st.q[id] && st.q[id].b >= 1);
  const weak = id => !!(st.q[id] && st.q[id].w > 0 && st.q[id].b < 2);

  /* ---------- 問題バンク ---------- */
  const BANK = {}, ALL = [];
  function norm(r, id) {
    if (r[0] === '#') return { id: id, type: 'order', q: r[1], items: r[2], exp: r[3] };
    if (typeof r[1] === 'boolean') return { id: id, type: 'tf', q: r[0], a: r[1], exp: r[2] };
    return { id: id, type: 'mc', q: r[0], opts: r.slice(1, 5), exp: r[5] };
  }
  function build() {
    CHAPTERS.forEach(function (ch) {
      const arr = (QUIZ[ch.id] || []).map((r, i) => norm(r, ch.id + '-' + i));
      (ch.sym || []).forEach(function (g) {
        const list = SYM.filter(s => s.g === g);
        list.forEach(function (s) {
          arr.push({ id: ch.id + '-s-' + s.id, type: 'sym', g: g, s: s });
          if (list.length >= 4 && g !== 'weld') arr.push({ id: ch.id + '-p-' + s.id, type: 'pic', g: g, s: s });
        });
      });
      arr.forEach(q => { q.ch = ch.id; ALL.push(q); });
      BANK[ch.id] = arr;
    });
  }
  function prep(q) {
    const o = { id: q.id, exp: q.exp, ch: q.ch };
    if (q.type === 'mc') {
      o.kind = 'choice'; o.q = esc(q.q);
      o.opts = shuffle(q.opts.map((t, i) => ({ h: q.html ? t : esc(t), ok: i === 0 })));
    } else if (q.type === 'tf') {
      o.kind = 'choice'; o.tf = true; o.q = esc(q.q);
      o.opts = [{ h: '◯ 正しい', ok: q.a === true }, { h: '× 誤り', ok: q.a === false }];
    } else if (q.type === 'sym' || q.type === 'pic') {
      const others = shuffle(SYM.filter(s => s.g === q.g && s.n !== q.s.n)).slice(0, 3);
      const set = shuffle([q.s].concat(others));
      o.kind = 'choice'; o.exp = q.s.e;
      if (q.type === 'sym') {
        o.q = esc(SYMG[q.g].q); o.fig = svgOf(q.s.v, q.s.vb);
        o.opts = set.map(s => ({ h: esc(s.n), ok: s === q.s }));
      } else {
        o.q = esc(SYMG[q.g].label) + '。「' + esc(q.s.n) + '」はどれ?'; o.pic = true;
        o.opts = set.map(s => ({ h: svgOf(s.v, s.vb), ok: s === q.s, label: s.n }));
      }
    } else if (q.type === 'order') {
      o.kind = 'order'; o.q = esc(q.q); o.items = q.items;
    } else if (q.type === 'num') {
      o.kind = 'num'; o.q = q.q; o.ans = q.ans; o.unit = q.unit;
    }
    return o;
  }
  /* 未習得・苦手を優先して n 問えらぶ */
  function choose(pool, n) {
    return shuffle(pool).sort((a, b) => ((st.q[a.id] || {}).b || 0) - ((st.q[b.id] || {}).b || 0)).slice(0, n);
  }
  const chStat = id => { const a = BANK[id]; return { n: a.length, ok: a.filter(q => learned(q.id)).length }; };

  /* ---------- 画面の土台 ---------- */
  let pending = null, heroShown = false, toastT;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200); }
  function go(h) { if (location.hash === '#' + h) route(); else location.hash = h; }
  function back() { if (history.length > 1) history.back(); else go('home'); }
  function setNav(k, focus) {
    document.body.classList.toggle('focus', !!focus);
    $$('#nav button').forEach(b => { if (b.dataset.go === k) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  }
  function head(title, sub) {
    return '<div class="pagehead"><button class="back" data-back aria-label="戻る">←</button><div><h1>' + title + '</h1>' + (sub ? '<p class="sub">' + sub + '</p>' : '') + '</div></div>';
  }
  function render(html, nav, focus) {
    view.innerHTML = html; setNav(nav, focus);
    $$('[data-back]', view).forEach(b => b.addEventListener('click', back));
    $$('[data-go]', view).forEach(b => b.addEventListener('click', () => go(b.dataset.go)));
    window.scrollTo(0, 0);
  }
  function fill(html) {
    html = html.replace(/(?:\{\{sym:[\w-]+\}\}\s*)+/g, function (run) {
      return '<div class="symgrid">' + run.match(/[\w-]+(?=\}\})/g).map(function (id) { const s = SYMBY[id]; return '<figure>' + svgOf(s.v, s.vb) + '<figcaption>' + esc(s.n) + '</figcaption></figure>'; }).join('') + '</div>';
    });
    return html.replace(/\{\{(fig|sym|ln):([\w-]+)\}\}/g, function (m, k, id) {
      if (k === 'ln') return lnSvg(id);
      if (k === 'fig') return '<figure class="fig">' + FIG[id][1] + '<figcaption>' + FIG[id][0] + '</figcaption></figure>';
      const s = SYMBY[id]; return '<figure class="fig">' + svgOf(s.v, s.vb) + '<figcaption>' + esc(s.n) + '</figcaption></figure>';
    });
  }
  function route() {
    const p = (location.hash || '#home').slice(1).split('/');
    const R = { home: vHome, learn: vLearn, ch: vChapter, lesson: vLesson, q: vQuiz, exam: vExam, draft: vDraft, board: vBoard, kenzu: vKenzu, kz: vKz, ref: vRef };
    (R[p[0]] || vHome)(p[1], p[2]);
  }

  /* ---------- ホーム ---------- */
  function rankName() { return st.rank ? RANKS[st.rank - 1].n + ' ' + RANKS[st.rank - 1].t : '無級'; }
  function vHome() {
    const tot = ALL.length, ok = ALL.filter(q => learned(q.id)).length;
    const wk = ALL.filter(q => weak(q.id)).length;
    const nextCh = CHAPTERS.find(c => !(st.ch[c.id] && st.ch[c.id].cleared));
    const d = new Date();
    const stamps = CHAPTERS.map((c, i) => '<span class="stamp' + (st.ch[c.id] && st.ch[c.id].cleared ? ' on' : '') + '" title="第' + (i + 1) + '章">' + (i + 1) + '</span>').join('');
    const steps = ['①基準線', '②壁', '③開口部', '④寸法', '⑤文字・図名'].map((s, i) => '<span style="animation-delay:' + (0.2 + i * 0.7) + 's">' + s + '</span>').join('');
    let nextBtn;
    if (nextCh) {
      const i = CHAPTERS.indexOf(nextCh) + 1;
      nextBtn = '<button class="btn pri" data-go="ch/' + nextCh.id + '">第' + i + '章「' + nextCh.title + '」を学ぶ<small>講義を読んで、確認テストで承認印をもらう</small></button>';
    } else if (st.rank < RANKS.length) {
      nextBtn = '<button class="btn pri" data-go="exam">' + RANKS[st.rank].n + 'の昇級試験を受ける<small>全章の承認印がそろいました</small></button>';
    } else {
      nextBtn = '<button class="btn pri" data-go="kenzu">検図で腕を保つ<small>1級合格、おめでとうございます</small></button>';
    }
    render(
      '<div class="drawing"><div class="frame"><i class="cm t"></i><i class="cm b"></i><i class="cm l"></i><i class="cm r"></i>' +
      '<div class="hero' + (heroShown ? ' still' : '') + '"><h1>図面道場</h1><p class="sub">JISと建築図面のきまりを、読める・引ける・見抜ける、まで。</p>' + HERO +
      '<div class="steps">' + steps + '</div></div>' +
      '<div class="titleblock">' +
      '<div class="k">工事名称</div><div class="v wide">図面マスター修行</div>' +
      '<div class="k">現在の級</div><div class="v">' + rankName() + '</div><div class="k">習得</div><div class="v num end">' + ok + ' / ' + tot + '問</div>' +
      '<div class="k">連続</div><div class="v num">' + streak() + '日</div><div class="k">日付</div><div class="v num end">' + d.getFullYear() + '.' + (d.getMonth() + 1) + '.' + d.getDate() + '</div>' +
      '<div class="k last">承認印</div><div class="v wide last"><div class="stamps">' + stamps + '</div></div>' +
      '</div></div></div>' +
      '<div class="stack" style="margin-top:14px">' + nextBtn +
      '<button class="btn" id="weakBtn"' + (wk ? '' : ' disabled') + '>間違えた問題を復習する<small>' + (wk ? '残り ' + wk + '問' : '今はありません') + '</small></button>' +
      '<button class="btn" data-go="exam">昇級試験<small>' + (st.rank < RANKS.length ? '次は ' + RANKS[st.rank].n + '(' + RANKS[st.rank].t + ')' : 'すべて合格済み') + '</small></button>' +
      '<div class="row"><button class="btn" data-go="draft">製図板で引く</button><button class="btn" data-go="kenzu">赤ペンで検図</button></div>' +
      '<button class="btn ghost" data-go="ref">現場ポケット辞典<small>記号・略語・早見表・計算。電波がなくても開けます</small></button>' +
      '</div>', 'home');
    if (heroShown) $$('.hero .st, .steps span', view).forEach(e => { e.style.animation = 'none'; e.style.opacity = 1; });
    heroShown = true;
    const wb = $('#weakBtn'); if (wk) wb.addEventListener('click', () => startQuiz({ title: '間違えた問題の復習', qs: shuffle(ALL.filter(q => weak(q.id))).slice(0, 10) }));
  }

  /* ---------- 学ぶ ---------- */
  function vLearn() {
    const items = CHAPTERS.map(function (c, i) {
      const s = chStat(c.id), cl = st.ch[c.id] && st.ch[c.id].cleared;
      return '<button class="item" data-go="ch/' + c.id + '"><span class="no">' + (i + 1) + '</span><span class="body"><b>' + c.title + '</b><span>' + c.sub + '</span>' +
        '<span class="meter"><i style="width:' + Math.round(s.ok / s.n * 100) + '%"></i></span></span>' +
        '<span class="state"><span class="stamp' + (cl ? ' on' : '') + '">' + (cl ? '済' : '') + '</span></span></button>';
    }).join('');
    render('<div class="pagehead"><div><h1>学ぶ</h1><p class="sub">全10章。講義を読み、確認テストで8割取ると承認印がつきます。</p></div></div><div class="list">' + items + '</div>', 'learn');
  }
  function vChapter(id) {
    const c = CHAPTERS.find(x => x.id === id); if (!c) return vLearn();
    const no = CHAPTERS.indexOf(c) + 1, s = chStat(id), rec = st.ch[id] || {};
    const ls = c.lessons.map((l, i) => '<button class="item" data-go="lesson/' + id + '/' + i + '"><span class="no" style="font-size:.95rem">' + (i + 1) + '</span><span class="body"><b>' + l.t + '</b></span>' +
      '<span class="state">' + (st.rd[id + '-' + i] ? '<span class="tag">読了</span>' : '') + '</span></button>').join('');
    render(head('第' + no + '章 ' + c.title, c.sub) +
      '<div class="list">' + ls + '</div>' +
      '<div class="stack" style="margin-top:14px">' +
      '<button class="btn pri" id="test">確認テストを受ける(10問)<small>' + (rec.cleared ? '承認印あり。最高 ' + rec.best + '/10' : '8問正解で承認印') + '</small></button>' +
      '<button class="btn" id="drill">この章の全問ドリル<small>' + s.n + '問中 ' + s.ok + '問を習得</small></button></div>', 'learn');
    $('#test').addEventListener('click', () => startQuiz({ title: '第' + no + '章 確認テスト', qs: choose(BANK[id], 10), chapter: id }));
    $('#drill').addEventListener('click', () => startQuiz({ title: '第' + no + '章 全問ドリル', qs: choose(BANK[id], BANK[id].length) }));
  }
  function vLesson(id, n) {
    const c = CHAPTERS.find(x => x.id === id); n = +n || 0; if (!c || !c.lessons[n]) return vLearn();
    const l = c.lessons[n], last = n === c.lessons.length - 1;
    if (!st.rd[id + '-' + n]) { st.rd[id + '-' + n] = 1; save(); }
    render(head(c.title, '講義 ' + (n + 1) + ' / ' + c.lessons.length) +
      '<article class="sheet lesson"><h2>' + l.t + '</h2>' + fill(l.h) + '</article>' +
      '<div class="pager">' + (n > 0 ? '<button class="btn" id="prev">前へ</button>' : '') +
      (last ? '<button class="btn pri" id="next">確認テストへ</button>' : '<button class="btn pri" id="next">次へ</button>') + '</div>', 'learn', true);
    const pv = $('#prev'); if (pv) pv.addEventListener('click', () => location.replace('#lesson/' + id + '/' + (n - 1)));
    $('#next').addEventListener('click', function () {
      if (last) { pending = { title: '第' + (CHAPTERS.indexOf(c) + 1) + '章 確認テスト', qs: choose(BANK[id], 10), chapter: id }; location.replace('#q'); }
      else location.replace('#lesson/' + id + '/' + (n + 1));
    });
  }

  /* ---------- クイズ ---------- */
  function startQuiz(cfg) { pending = cfg; go('q'); }
  function vQuiz() {
    const cfg = pending; if (!cfg || !cfg.qs.length) { location.replace('#home'); return; }
    const qs = cfg.qs.map(prep); let i = 0, okN = 0; const wrongs = [];
    function show() {
      const q = qs[i]; let body;
      if (q.kind === 'choice') {
        body = '<div class="opts' + (q.pic ? ' pic' : '') + (q.tf ? ' tf' : '') + '">' + q.opts.map((o, k) => '<button class="opt" data-k="' + k + '"' + (o.label ? ' aria-label="選択肢' + (k + 1) + '"' : '') + '>' + o.h + '</button>').join('') + '</div>';
      } else if (q.kind === 'order') {
        q.sh = shuffle(q.items.map((t, k) => ({ t: t, k: k })));
        body = '<div class="opts ord">' + q.sh.map((o, k) => '<button class="opt" data-k="' + k + '"><span class="n"></span><span>' + esc(o.t) + '</span></button>').join('') + '</div>' +
          '<div class="row" style="margin-top:10px"><button class="btn ghost" id="redo" style="text-align:center">選び直す</button><button class="btn pri" id="judgeBtn" disabled>判定する</button></div>';
      } else {
        body = '<form class="numin" id="nf"><input id="ni" type="number" inputmode="decimal" step="any" aria-label="答え" autocomplete="off"><span class="unit">' + esc(q.unit || '') + '</span><button class="btn pri" style="width:auto;flex:none">答える</button></form>';
      }
      render('<div class="qbar"><button class="back" data-back aria-label="やめる">×</button><div class="prog"><i style="width:' + (i / qs.length * 100) + '%"></i></div><span class="cnt num">' + (i + 1) + ' / ' + qs.length + '</span></div>' +
        '<section class="sheet"><p class="sub">' + esc(cfg.title) + '</p><p class="qtext">' + q.q + '</p>' + (q.fig ? '<figure class="fig">' + q.fig + '</figure>' : '') + body + '<div id="judge"></div></section>', '', true);
      if (q.kind === 'choice') {
        $$('.opt', view).forEach(b => b.addEventListener('click', function () {
          const k = +b.dataset.k, ok = q.opts[k].ok;
          $$('.opt', view).forEach(function (x, j) { x.disabled = true; if (q.opts[j].ok) x.classList.add('ok'); else if (j === k) x.classList.add('ng'); else x.classList.add('dim'); });
          const right = q.opts.find(o => o.ok);
          done(ok, right.label || right.h.replace(/<[^>]+>/g, ''));
        }));
      } else if (q.kind === 'order') {
        let seq = [];
        const paint = () => { $$('.ord .opt', view).forEach(function (b) { const p = seq.indexOf(+b.dataset.k); b.classList.toggle('sel', p >= 0); $('.n', b).textContent = p >= 0 ? p + 1 : ''; }); $('#judgeBtn').disabled = seq.length !== q.sh.length; };
        $$('.ord .opt', view).forEach(b => b.addEventListener('click', function () { const k = +b.dataset.k, p = seq.indexOf(k); if (p >= 0) seq = seq.slice(0, p); else seq.push(k); paint(); }));
        $('#redo').addEventListener('click', () => { seq = []; paint(); });
        $('#judgeBtn').addEventListener('click', function () {
          const ok = seq.every((k, p) => q.sh[k].k === p);
          $$('.ord .opt, #redo, #judgeBtn', view).forEach(x => { x.disabled = true; });
          done(ok, q.items.map((t, n) => (n + 1) + '. ' + t).join(' → '));
        });
      } else {
        $('#ni').focus();
        $('#nf').addEventListener('submit', function (e) {
          e.preventDefault(); const v = parseFloat($('#ni').value); if (isNaN(v)) return;
          $('#ni').disabled = true; $('#nf button').disabled = true;
          done(Math.abs(v - q.ans) < 1e-6 + Math.abs(q.ans) * 1e-6, q.ans + (q.unit || ''));
        });
      }
    }
    function done(ok, rightText) {
      const q = qs[i]; record(q.id, ok); if (ok) okN++; else wrongs.push({ q: q.q, a: rightText, e: q.exp });
      const lastQ = i === qs.length - 1;
      $('#judge').innerHTML = '<div class="judge' + (ok ? '' : ' ng') + '"><h3>' + (ok ? '正解' : '不正解') + '</h3>' +
        (ok ? '' : '<p><b>正しくは：</b>' + esc(rightText) + '</p>') + (q.exp ? '<p>' + esc(q.exp) + '</p>' : '') + '</div>' +
        '<button class="btn pri" id="nx" style="margin-top:12px">' + (lastQ ? '結果を見る' : '次の問題へ') + '</button>';
      const nx = $('#nx'); nx.addEventListener('click', () => { i++; if (i < qs.length) show(); else end(); });
      nx.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    function end() {
      pending = null;
      const n = qs.length, pass = okN / n >= PASS; let extra = '', stampNew = false;
      if (cfg.chapter) {
        const r = st.ch[cfg.chapter] || (st.ch[cfg.chapter] = { best: 0 });
        r.best = Math.max(r.best || 0, okN); if (pass && !r.cleared) { r.cleared = true; stampNew = true; } save();
        extra = pass ? '<p><span class="bigstamp">承認</span></p><p>' + (stampNew ? 'この章の承認印がつきました。' : '承認印は取得済みです。') + '</p>' : '<p>承認印まであと ' + (Math.ceil(n * PASS) - okN) + '問。講義を読み直して、もう一度。</p>';
      } else if (cfg.rank != null) {
        if (pass && st.rank < cfg.rank + 1) { st.rank = cfg.rank + 1; save(); }
        extra = pass ? '<p><span class="bigstamp">合格</span></p><p>' + RANKS[cfg.rank].n + '「' + RANKS[cfg.rank].t + '」に合格しました。</p>' : '<p>合格まであと ' + (Math.ceil(n * PASS) - okN) + '問。間違えた問題を復習して、もう一度。</p>';
      }
      render('<div class="pagehead"><div><h1>結果</h1><p class="sub">' + esc(cfg.title) + '</p></div></div>' +
        '<section class="sheet result"><p class="score num">' + okN + '<small> / ' + n + '問 正解</small></p>' + extra +
        (wrongs.length ? '<h3 style="margin-top:14px">間違えた問題</h3><ul class="wrongs">' + wrongs.map(w => '<li>' + w.q + '<br><b>正しくは：</b>' + esc(w.a) + (w.e ? '<br><span class="sub">' + esc(w.e) + '</span>' : '') + '</li>').join('') + '</ul>' : '<p style="margin-top:10px">全問正解です。</p>') +
        '</section><div class="stack" style="margin-top:14px"><button class="btn pri" data-back>戻る</button></div>', '', true);
    }
    show();
  }

  /* ---------- 昇級試験 ---------- */
  function vExam() {
    const items = RANKS.map(function (r, i) {
      const passed = st.rank > i, open = st.rank >= i;
      return '<button class="item" data-r="' + i + '"' + (open ? '' : ' disabled') + '><span class="no" style="font-size:1rem">' + r.n + '</span><span class="body"><b>' + r.t + '</b><span>第' + (CHAPTERS.findIndex(c => c.id === r.ch[0]) + 1) + '〜' + r.ch.length + '章から' + r.num + '問。8割で合格' + (open ? '' : '。前の級に合格すると受けられます') + '</span></span>' +
        '<span class="state">' + (passed ? '<span class="stamp on">合</span>' : '') + '</span></button>';
    }).join('');
    render(head('昇級試験', '5級から順に受けます。いまは「' + rankName() + '」。') + '<div class="list">' + items + '</div>', 'home');
    $$('.item[data-r]', view).forEach(b => b.addEventListener('click', function () {
      const i = +b.dataset.r, r = RANKS[i]; let pool = []; r.ch.forEach(c => { pool = pool.concat(BANK[c]); });
      startQuiz({ title: r.n + ' 昇級試験', qs: shuffle(pool).slice(0, r.num), rank: i });
    }));
  }

  /* ---------- 引く ---------- */
  function scaleQs(n) {
    const sc = [20, 50, 100, 200, 500], out = [];
    for (let i = 0; i < n; i++) {
      const s = sc[Math.floor(Math.random() * sc.length)], kind = Math.floor(Math.random() * 3);
      if (kind === 0) { const real = (Math.floor(Math.random() * 40) + 2) * s; out.push({ type: 'num', q: '尺度 1:' + s + ' の図面。実寸 ' + real + 'mm は、図上で何mm?', ans: real / s, unit: 'mm', exp: real + '÷' + s + '=' + (real / s) + 'mm。' }); }
      else if (kind === 1) { const pap = Math.floor(Math.random() * 60) + 5; out.push({ type: 'num', q: '尺度 1:' + s + ' の図面。図上 ' + pap + 'mm は、実寸で何mm?', ans: pap * s, unit: 'mm', exp: pap + '×' + s + '=' + (pap * s) + 'mm。' }); }
      else { const ws = [50, 100, 200].filter(x => x !== s), w = ws[Math.floor(Math.random() * ws.length)], read = (Math.floor(Math.random() * 9) + 1) * 2; const ans = read * s / w;
        out.push({ type: 'num', q: '尺度 1:' + s + ' の図面を、まちがえて三角スケールの 1/' + w + ' の目盛で読んだら「' + read + 'm」だった。正しい長さは何m?', ans: ans, unit: 'm', exp: '読み値に (' + s + '÷' + w + ') を掛ける。' + read + '×' + s + '÷' + w + '=' + ans + 'm。' }); }
    }
    return out;
  }
  function lineQs() {
    const names = Object.keys(LINE_NAMES);
    return shuffle(LINE_USES).slice(0, 10).map(function (u) {
      const others = shuffle(names.filter(k => k !== u[1])).slice(0, 3);
      return { type: 'mc', html: true, q: '「' + u[0] + '」を描く線は?', opts: [u[1]].concat(others).map(k => lnSvg(k) + ' ' + LINE_NAMES[k]), exp: u[0] + ' → ' + LINE_NAMES[u[1]] + '。' };
    });
  }
  function vDraft() {
    const doneN = DRAFT.filter(t => st.df[t.id]).length;
    const tasks = DRAFT.map((t, i) => '<button class="item" data-go="board/' + t.id + '"><span class="no">' + (i + 1) + '</span><span class="body"><b>' + t.t + '</b></span><span class="state"><span class="stamp' + (st.df[t.id] ? ' on' : '') + '">' + (st.df[t.id] ? '済' : '') + '</span></span></button>').join('');
    render('<div class="pagehead"><div><h1>引く</h1><p class="sub">線を選んで、方眼の上に平面図を引きます。正しい線種と順序が身につきます。</p></div></div>' +
      '<h2 style="margin-top:12px">製図板 <span class="tag">' + doneN + ' / ' + DRAFT.length + '</span></h2><div class="list" style="margin-top:8px">' + tasks + '</div>' +
      '<h2 style="margin-top:18px">ドリル</h2><div class="stack" style="margin-top:8px">' +
      '<button class="btn" id="dScale">尺度の換算<small>10問。数字を入力して答える</small></button>' +
      '<button class="btn" id="dLine">線の使い分け<small>10問。用途から線を選ぶ</small></button>' +
      '<button class="btn" id="dSym">記号の描き分け<small>10問。名前から正しい記号を選ぶ</small></button>' +
      '<button class="btn" id="dOrd">手順ならべ<small>作図・施工図・検図の順序</small></button></div>', 'draft');
    $('#dScale').addEventListener('click', () => startQuiz({ title: '尺度の換算', qs: scaleQs(10) }));
    $('#dLine').addEventListener('click', () => startQuiz({ title: '線の使い分け', qs: lineQs() }));
    $('#dSym').addEventListener('click', () => startQuiz({ title: '記号の描き分け', qs: choose(ALL.filter(q => q.type === 'pic'), 10) }));
    $('#dOrd').addEventListener('click', () => startQuiz({ title: '手順ならべ', qs: shuffle(ALL.filter(q => q.type === 'order')) }));
  }
  function vBoard(id) {
    const task = DRAFT.find(t => t.id === id); if (!task) return vDraft();
    const idx = DRAFT.indexOf(task), W = 9, H = 7, CS = 38, OX = 30, OY = 26, VW = OX + (W - 1) * CS + 16, VH = OY + (H - 1) * CS + 16;
    const TYPES = ['C', 'S', 'D', 'K'], CLS = { K: 'k', S: 's', D: 'm d', C: 'c' };
    const PENS = [['C', '一点鎖線'], ['K', '太い実線'], ['S', '細い実線'], ['D', '破線'], ['X', '消しゴム']];
    const blank = () => ({ K: {}, S: {}, D: {}, C: {} });
    const edges = function (x1, y1, x2, y2) { const r = []; if (y1 === y2) for (let x = Math.min(x1, x2); x < Math.max(x1, x2); x++) r.push('h' + x + ',' + y1); else for (let y = Math.min(y1, y2); y < Math.max(y1, y2); y++) r.push('v' + x1 + ',' + y); return r; };
    const expand = function (specs) { const m = blank(); specs.forEach(s => edges(s[1], s[2], s[3], s[4]).forEach(e => { m[s[0]][e] = 1; })); return m; };
    const given = expand(task.given), need = expand(task.need); let user = blank(), pen = 'C', start = null, hint = false, solved = false;
    const px = x => OX + x * CS, py = y => OY + y * CS;
    function paths(m, extra) {
      let s = '';
      TYPES.forEach(function (t) {
        let d = '';
        for (let y = 0; y < H; y++) { let a = -1; for (let x = 0; x <= W - 1; x++) { const on = x < W - 1 && m[t]['h' + x + ',' + y]; if (on && a < 0) a = x; if (!on && a >= 0) { d += 'M' + px(a) + ' ' + py(y) + 'H' + px(x); a = -1; } } }
        for (let x = 0; x < W; x++) { let a = -1; for (let y = 0; y <= H - 1; y++) { const on = y < H - 1 && m[t]['v' + x + ',' + y]; if (on && a < 0) a = y; if (!on && a >= 0) { d += 'M' + px(x) + ' ' + py(a) + 'V' + py(y); a = -1; } } }
        if (d) s += '<path class="' + CLS[t] + ' ' + extra + '" d="' + d + '"' + (t === 'C' ? ' style="stroke-width:1.4"' : '') + '/>';
      });
      return s;
    }
    function svg() {
      let g = '';
      for (let x = 0; x < W; x++) g += '<text x="' + px(x) + '" y="13" class="mid sm gt">' + (x + 1) + '</text>';
      for (let y = 0; y < H; y++) g += '<text x="10" y="' + (py(y) + 3.5) + '" class="mid sm gt">' + 'ABCDEFG'[y] + '</text>';
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) g += '<circle cx="' + px(x) + '" cy="' + py(y) + '" r="1.6" class="f" style="fill:var(--line)"/>';
      if (hint) { let d = ''; TYPES.forEach(t => Object.keys(need[t]).forEach(function (e) { const p = e.slice(1).split(','), x = +p[0], y = +p[1]; d += 'M' + px(x) + ' ' + py(y) + (e[0] === 'h' ? 'H' + px(x + 1) : 'V' + py(y + 1)); })); g += '<path d="' + d + '" style="stroke:var(--marker);stroke-width:9;stroke-linecap:round"/>'; }
      g += paths(given, '') + paths(user, 'bl');
      if (start) g += '<circle cx="' + px(start[0]) + '" cy="' + py(start[1]) + '" r="7" class="r" style="stroke-width:2.5"/>';
      return svgOf(g, '0 0 ' + VW + ' ' + VH);
    }
    function draw() { $('#bd').innerHTML = svg(); }
    render(head('製図板 ' + (idx + 1) + '：' + task.t, '線を選び、始点と終点の格子点を順にタップ(縦か横)') +
      '<section class="sheet" style="margin-top:10px"><p>' + task.h + '</p></section>' +
      '<div class="pens">' + PENS.map(p => '<button class="pen" data-p="' + p[0] + '" aria-pressed="' + (p[0] === pen) + '"><svg class="sv" viewBox="0 0 64 12">' + (p[0] === 'X' ? '<path class="s r" d="M22 2L42 10M42 2L22 10"/>' : LNS[p[0]]) + '</svg>' + p[1] + '</button>').join('') + '</div>' +
      '<div class="board" id="bd"></div><div id="msg"></div>' +
      '<div class="stack" style="margin-top:10px"><button class="btn pri" id="chk">判定する</button><div class="row"><button class="btn ghost" id="hintB" style="text-align:center">お手本を重ねる</button><button class="btn ghost" id="clr" style="text-align:center">全部消す</button></div></div>', 'draft', true);
    draw();
    $$('.pen', view).forEach(b => b.addEventListener('click', function () { pen = b.dataset.p; start = null; $$('.pen', view).forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); }));
    $('#bd').addEventListener('click', function (ev) {
      if (solved) return;
      const sv = $('svg', this), r = sv.getBoundingClientRect(), k = VW / r.width;
      const gx = Math.round(((ev.clientX - r.left) * k - OX) / CS), gy = Math.round(((ev.clientY - r.top) * k - OY) / CS);
      if (gx < 0 || gy < 0 || gx > W - 1 || gy > H - 1) return;
      if (!start) { start = [gx, gy]; draw(); return; }
      if (start[0] === gx && start[1] === gy) { start = null; draw(); return; }
      if (start[0] !== gx && start[1] !== gy) { toast('縦か横にまっすぐ引きます'); start = [gx, gy]; draw(); return; }
      edges(start[0], start[1], gx, gy).forEach(function (e) { if (pen === 'X') TYPES.forEach(t => { delete user[t][e]; }); else user[pen][e] = 1; });
      start = null; $('#msg').innerHTML = ''; draw();
    });
    $('#clr').addEventListener('click', () => { user = blank(); start = null; solved = false; $('#msg').innerHTML = ''; $('#chk').style.display = ''; draw(); });
    $('#hintB').addEventListener('click', function () { hint = !hint; this.textContent = hint ? 'お手本を隠す' : 'お手本を重ねる'; draw(); });
    $('#chk').addEventListener('click', function () {
      const out = []; let wrongType = 0; const missE = {}, extraE = {};
      TYPES.forEach(function (t) {
        Object.keys(need[t]).forEach(e => { if (!user[t][e]) (missE[e] = missE[e] || []).push(t); });
        Object.keys(user[t]).forEach(e => { if (!need[t][e]) (extraE[e] = extraE[e] || []).push(t); });
      });
      const mc = {}, xc = {};
      Object.keys(missE).forEach(function (e) { if (extraE[e]) { wrongType++; delete extraE[e]; } else missE[e].forEach(t => { mc[t] = (mc[t] || 0) + 1; }); });
      Object.keys(extraE).forEach(e => extraE[e].forEach(t => { xc[t] = (xc[t] || 0) + 1; }));
      const nm = { K: '太い実線', S: '細い実線', D: '破線', C: '一点鎖線' };
      if (wrongType) out.push('線の種類が違う所があります(' + wrongType + '区間)');
      Object.keys(mc).forEach(t => out.push(nm[t] + 'が足りません(' + mc[t] + '区間)'));
      Object.keys(xc).forEach(t => out.push(nm[t] + 'が余分です(' + xc[t] + '区間)'));
      if (out.length) { $('#msg').innerHTML = '<div class="msg ng"><b>まだ直す所があります</b><ul>' + out.map(o => '<li>' + o + '</li>').join('') + '</ul></div>'; }
      else {
        solved = true; st.df[task.id] = 1; touchDay(); save(); const nx = DRAFT[idx + 1];
        $('#msg').innerHTML = '<div class="msg"><b class="mk">正しく引けました</b><p>' + task.ok + '</p></div>' +
          '<button class="btn pri" id="nxt" style="margin-top:10px">' + (nx ? '次の課題「' + nx.t + '」へ' : '「引く」の一覧に戻る') + '</button>';
        $('#nxt').addEventListener('click', () => { if (nx) location.replace('#board/' + nx.id); else back(); });
        $('#chk').style.display = 'none';
      }
      $('#msg').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  }

  /* ---------- 検図 ---------- */
  const starStr = n => '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n);
  function vKenzu() {
    const items = KENZU.map((k, i) => '<button class="item" data-go="kz/' + k.id + '"><span class="no">' + (i + 1) + '</span><span class="body"><b>' + k.t + '</b><span>' + k.lead + '</span></span><span class="state stars">' + (st.kz[k.id] != null ? starStr(st.kz[k.id]) : '') + '</span></button>').join('');
    render('<div class="pagehead"><div><h1>検図</h1><p class="sub">図面の誤りを赤ペンで指摘します。おかしいと思う所をタップ。正しい所を指摘すると減点です。</p></div></div><div class="list">' + items + '</div>', 'kenzu');
  }
  function vKz(id) {
    const k = KENZU.find(x => x.id === id); if (!k) return vKenzu();
    const idx = KENZU.indexOf(k), errs = k.hot.filter(h => h.e), limit = errs.length + 2; const hit = []; let fin = false;
    const vb = k.vb.split(' ').map(Number);
    const mark = function (a, cls, extra) { return a.length === 3 ? '<circle cx="' + a[0] + '" cy="' + a[1] + '" r="' + a[2] + '" class="' + cls + '" ' + extra + '/>' : '<rect x="' + a[0] + '" y="' + a[1] + '" width="' + (a[2] - a[0]) + '" height="' + (a[3] - a[1]) + '" rx="4" class="' + cls + '" ' + extra + '/>'; };
    const center = a => a.length === 3 ? [a[0], a[1]] : [(a[0] + a[2]) / 2, (a[1] + a[3]) / 2];
    const inside = (a, x, y) => a.length === 3 ? Math.hypot(x - a[0], y - a[1]) <= a[2] : (x >= a[0] && x <= a[2] && y >= a[1] && y <= a[3]);
    function svg() {
      let o = '';
      k.hot.forEach(function (h, n) {
        const got = hit.indexOf(n) >= 0;
        if (got) { h.at.forEach(a => { o += mark(a, h.e ? 'r' : 'bl', 'style="stroke-width:2.4"'); }); if (h.e) { const c = h.at[0], p = c.length === 3 ? [c[0] + c[2] * 0.7, c[1] - c[2] * 0.7] : [c[2], c[1]]; o += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="7.5" style="fill:var(--red);stroke:none"/><text x="' + p[0] + '" y="' + (p[1] + 3.5) + '" class="mid" style="fill:#fff">' + (hit.filter(x => k.hot[x].e).indexOf(n) + 1) + '</text>'; } }
        else if (fin && h.e) h.at.forEach(a => { o += mark(a, 'r', 'style="stroke-width:2;stroke-dasharray:5 4"'); });
      });
      return svgOf(k.v + o, k.vb);
    }
    function paint() {
      const found = hit.filter(n => k.hot[n].e).length, miss = hit.length - found;
      $('#kzs').innerHTML = svg();
      $('#stat').innerHTML = fin ? '' : '見つけた誤り <b class="num">' + found + ' / ' + errs.length + '</b>　指摘はあと <b class="num">' + (limit - hit.length) + '</b> 回';
      let li = hit.map(n => { const h = k.hot[n]; return '<li class="' + (h.e ? 'err' : 'ok') + '"><b>' + (h.e ? '指摘どおり：' : 'ここは正しい：') + esc(h.t) + '</b><br>' + esc(h.d) + '</li>'; }).join('');
      if (fin) {
        k.hot.forEach(function (h, n) { if (h.e && hit.indexOf(n) < 0) li += '<li class="err"><b>見落とし：' + esc(h.t) + '</b><br>' + esc(h.d) + '</li>'; });
        const stars = found === errs.length ? (miss === 0 ? 3 : 2) : (found >= Math.ceil(errs.length * 0.5) ? 1 : 0);
        if (st.kz[k.id] == null || stars > st.kz[k.id]) st.kz[k.id] = stars; touchDay(); save();
        const nx = KENZU[idx + 1];
        $('#res').innerHTML = '<section class="sheet"><h2>検図結果 <span class="stars">' + starStr(stars) + '</span></h2><p>誤り ' + errs.length + 'か所のうち <b>' + found + 'か所</b>を指摘' + (miss ? '。正しい所への指摘が ' + miss + '回' : '') + '。</p>' +
          '<p class="sub">赤の実線＝指摘できた誤り、赤の点線＝見落とし、青＝正しい所への指摘。</p></section>' +
          '<div class="stack" style="margin-top:10px">' + (nx ? '<button class="btn pri" id="kn">次の図面「' + nx.t + '」へ</button>' : '') + '<button class="btn" id="kr" style="text-align:center">もう一度</button></div>';
        const kn = $('#kn'); if (kn) kn.addEventListener('click', () => location.replace('#kz/' + nx.id));
        $('#kr').addEventListener('click', () => vKz(id));
        $('#end').style.display = 'none';
      }
      $('#finds').innerHTML = li;
    }
    render(head('検図 ' + (idx + 1) + '：' + k.t, k.lead) +
      '<p id="stat" style="margin-top:8px"></p><div class="kz" id="kzs"></div><div id="res"></div><ul class="finds" id="finds"></ul>' +
      '<button class="btn" id="end" style="margin-top:12px;text-align:center">検図を終えて答え合わせ</button>', 'kenzu', true);
    paint();
    $('#kzs').addEventListener('click', function (ev) {
      if (fin) return;
      const r = $('svg', this).getBoundingClientRect(), x = (ev.clientX - r.left) * vb[2] / r.width, y = (ev.clientY - r.top) * vb[3] / r.height;
      let best = -1, bd = 1e9;
      k.hot.forEach(function (h, n) { h.at.forEach(function (a) { if (inside(a, x, y)) { const c = center(a), d = Math.hypot(x - c[0], y - c[1]) - (h.e ? 0.01 : 0); if (d < bd) { bd = d; best = n; } } }); });
      if (best < 0) { toast('そこに指摘する項目はありません'); return; }
      if (hit.indexOf(best) >= 0) { toast('すでに指摘済みです'); return; }
      hit.push(best);
      if (hit.filter(n => k.hot[n].e).length === errs.length || hit.length >= limit) fin = true;
      paint();
      (fin ? $('#res') : $('#finds')).scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    $('#end').addEventListener('click', () => { fin = true; paint(); $('#res').scrollIntoView({ block: 'start', behavior: 'smooth' }); });
  }

  /* ---------- 辞典 ---------- */
  let refCat = '';
  function vRef() {
    const cats = REF.map(r => r.c);
    const symHtml = Object.keys(SYMG).map(g => '<h3>' + SYMG[g].label + '</h3><div class="symgrid">' + SYM.filter(s => s.g === g).map(s => '<figure>' + svgOf(s.v, s.vb) + '<figcaption>' + esc(s.n) + '</figcaption></figure>').join('') + '</div>').join('');
    const scales = [1, 2, 5, 10, 20, 30, 50, 100, 200, 300, 500, 600, 1000];
    render('<div class="pagehead"><div><h1>現場ポケット辞典</h1><p class="sub">図面を見ていて迷ったら、ここで引く。</p></div></div>' +
      '<div class="search"><input id="sq" type="search" placeholder="用語・略語・記号をさがす(例：SL、かぶり、逃げ墨)" aria-label="用語をさがす" autocomplete="off">' +
      '<div class="chips"><button class="chip" data-c="" aria-pressed="true">すべて</button>' + cats.map(c => '<button class="chip" data-c="' + c + '" aria-pressed="false">' + c + '</button>').join('') + '</div></div>' +
      '<div id="dict"></div>' +
      '<div id="extras">' +
      '<details class="sheet"><summary>計算する(尺度・勾配・尺貫法)</summary><div class="in">' +
      '<div class="tool"><h3>尺度の換算</h3><label for="tS">尺度</label><select id="tS">' + scales.map(s => '<option value="' + s + '"' + (s === 100 ? ' selected' : '') + '>1:' + s + '</option>').join('') + '</select>' +
      '<div class="row"><div><label for="tR">実寸(mm)</label><input id="tR" type="number" inputmode="decimal"></div><div><label for="tP">図上(mm)</label><input id="tP" type="number" inputmode="decimal"></div></div><output id="tO">どちらかに数字を入れると、もう一方を計算します。</output></div>' +
      '<div class="tool" style="margin-top:18px"><h3>勾配</h3><div class="row"><div><label for="gA">勾配の分子</label><input id="gA" type="number" inputmode="decimal" value="1"></div><div><label for="gB">勾配の分母</label><input id="gB" type="number" inputmode="decimal" value="100"></div></div>' +
      '<label for="gL">水平距離(mm)</label><input id="gL" type="number" inputmode="decimal" value="5000"><output id="gO"></output></div>' +
      '<div class="tool" style="margin-top:18px"><h3>尺貫法</h3><div class="row"><div><label for="sM">長さ(mm)</label><input id="sM" type="number" inputmode="decimal" value="1820"></div><div><label for="sA">面積(㎡)</label><input id="sA" type="number" inputmode="decimal" value="100"></div></div><output id="sO"></output></div>' +
      '</div></details>' +
      '<details class="sheet"><summary>早見表(用紙・尺度・線)</summary><div class="in">' +
      '<table class="t"><tr><th>用紙</th><th>寸法(mm)</th><th>余白</th></tr><tr><td>A0</td><td>841×1189</td><td rowspan="2">20以上</td></tr><tr><td>A1</td><td>594×841</td></tr><tr><td>A2</td><td>420×594</td><td rowspan="3">10以上</td></tr><tr><td>A3</td><td>297×420</td></tr><tr><td>A4</td><td>210×297</td></tr></table>' +
      '<p class="sub" style="margin-top:6px">A1→A3は長さ1/2(1:100→1:200)。A1→A2は約71%。</p>' +
      '<table class="t"><tr><th>尺度</th><th>図上1mm</th><th>実寸1m</th><th>主な図</th></tr><tr><td>1:20</td><td>20mm</td><td>50mm</td><td>矩計・詳細</td></tr><tr><td>1:50</td><td>50mm</td><td>20mm</td><td>平面詳細・躯体図</td></tr><tr><td>1:100</td><td>100mm</td><td>10mm</td><td>平面・立面・断面</td></tr><tr><td>1:200</td><td>200mm</td><td>5mm</td><td>平面・配置</td></tr><tr><td>1:500</td><td>500mm</td><td>2mm</td><td>配置</td></tr></table>' +
      '<table class="t"><tr><th>線</th><th>使いみち</th></tr><tr><td>' + lnSvg('K') + '</td><td>太い実線：断面線</td></tr><tr><td>' + lnSvg('S') + '</td><td>細い実線：見え掛かり・寸法・引出・ハッチング</td></tr><tr><td>' + lnSvg('D') + '</td><td>破線：隠れ線</td></tr><tr><td>' + lnSvg('C') + '</td><td>一点鎖線：通り芯・中心線・切断線</td></tr><tr><td>' + lnSvg('C2') + '</td><td>二点鎖線：想像線</td></tr><tr><td>' + lnSvg('W') + '</td><td>破断線：省略の切り口</td></tr></table>' +
      '<p class="sub" style="margin-top:6px">太さは細:太:極太=1:2:4。重なったら 外形線→隠れ線→切断線→中心線 の順で優先。</p></div></details>' +
      '<details class="sheet"><summary>記号一覧</summary><div class="in symwrap"><p class="sub">代表的な描き方です。図面に凡例があれば、凡例を優先してください。</p>' + symHtml + '</div></details>' +
      '<details class="sheet"><summary>チェックリスト</summary><div class="in">' + CHECKLISTS.map(c => '<h3 style="margin-top:10px">' + c.t + '</h3><ul class="check">' + c.items.map(i => '<li><label><input type="checkbox"><span>' + i + '</span></label></li>').join('') + '</ul>').join('') + '<p class="sub" style="margin-top:8px">チェックは画面を閉じると消えます。</p></div></details>' +
      '<p class="sub" style="margin-top:16px">数値は一般的な基準・目安です。実際の工事では、その工事の設計図書・特記仕様書と最新の法令・規格を優先してください。</p>' +
      '<button class="btn ghost" id="reset" style="margin-top:12px;text-align:center">学習の記録をすべて消す</button></div>', 'ref');
    function list() {
      const q = $('#sq').value.trim().toLowerCase(); let html = '';
      REF.forEach(function (r) {
        if (!q && refCat && r.c !== refCat) return; if (!q && !refCat) return;
        const it = r.items.filter(i => !q || (i[0] + ' ' + i[1] + ' ' + (i[2] || '')).toLowerCase().indexOf(q) >= 0);
        if (it.length) html += '<h3>' + r.c + '</h3><dl>' + it.map(i => '<div class="e"><dt>' + esc(i[0]) + '</dt><dd>' + esc(i[1]) + '</dd></div>').join('') + '</dl>';
      });
      if (q) { const ss = SYM.filter(s => (s.n + ' ' + s.e).toLowerCase().indexOf(q) >= 0); if (ss.length) html += '<h3>記号</h3><div class="symgrid">' + ss.map(s => '<figure>' + svgOf(s.v, s.vb) + '<figcaption>' + esc(s.n) + '</figcaption></figure>').join('') + '</div>'; }
      if (!q && !refCat) html = REF.map(r => '<h3>' + r.c + '</h3><dl>' + r.items.map(i => '<div class="e"><dt>' + esc(i[0]) + '</dt><dd>' + esc(i[1]) + '</dd></div>').join('') + '</dl>').join('');
      $('#dict').innerHTML = html ? '<div class="dict">' + html + '</div>' : '<p class="sheet flat">「' + esc(q) + '」は見つかりませんでした。別の言い方(かな・略号)で試してください。</p>';
      $('#extras').style.display = q ? 'none' : '';
    }
    $('#sq').addEventListener('input', list);
    $$('.chip', view).forEach(b => b.addEventListener('click', function () { refCat = b.dataset.c; $$('.chip', view).forEach(x => x.setAttribute('aria-pressed', x === b)); $('#sq').value = ''; list(); }));
    $$('.chip', view).forEach(x => x.setAttribute('aria-pressed', x.dataset.c === refCat));
    list();
    const f = n => (Math.round(n * 100) / 100).toLocaleString('ja-JP');
    const scale = function (src) {
      const s = +$('#tS').value, r = parseFloat($('#tR').value), p = parseFloat($('#tP').value);
      if (src !== 'p' && !isNaN(r)) { $('#tP').value = Math.round(r / s * 1000) / 1000; $('#tO').textContent = '実寸 ' + f(r) + 'mm は、1:' + s + ' の図面で ' + f(r / s) + 'mm'; }
      else if (!isNaN(p)) { $('#tR').value = Math.round(p * s * 1000) / 1000; $('#tO').textContent = '図上 ' + f(p) + 'mm は、1:' + s + ' で実寸 ' + f(p * s) + 'mm(' + f(p * s / 1000) + 'm)'; }
    };
    $('#tR').addEventListener('input', () => scale('r')); $('#tP').addEventListener('input', () => scale('p')); $('#tS').addEventListener('change', () => scale('r'));
    const grad = function () { const a = parseFloat($('#gA').value), b = parseFloat($('#gB').value), L = parseFloat($('#gL').value); if (!(a > 0) || !(b > 0)) { $('#gO').textContent = '分子と分母に正の数を入れてください。'; return; }
      $('#gO').textContent = '勾配 ' + a + '/' + b + ' ＝ ' + f(a / b * 100) + '% ＝ ' + f(Math.atan(a / b) * 180 / Math.PI) + '°' + (isNaN(L) ? '' : '。水平 ' + f(L) + 'mm で高低差 ' + f(L * a / b) + 'mm'); };
    ['gA', 'gB', 'gL'].forEach(i => $('#' + i).addEventListener('input', grad)); grad();
    const shaku = function () { const m = parseFloat($('#sM').value), a = parseFloat($('#sA').value); let t = '';
      if (!isNaN(m)) t += f(m) + 'mm ＝ ' + f(m / 303.03) + '尺 ＝ ' + f(m / 1818.18) + '間'; if (!isNaN(a)) t += (t ? '。' : '') + f(a) + '㎡ ＝ ' + f(a / 3.30579) + '坪'; $('#sO').textContent = t; };
    ['sM', 'sA'].forEach(i => $('#' + i).addEventListener('input', shaku)); shaku();
    $('#reset').addEventListener('click', function () { if (confirm('承認印・級・習得した問題の記録をすべて消します。元に戻せません。消しますか?')) { try { localStorage.removeItem(KEY); } catch (e) { /* 何もしない */ } load(); toast('記録を消しました'); go('home'); } });
  }

  /* ---------- 起動 ---------- */
  load(); build();
  $$('#nav button').forEach(b => b.addEventListener('click', () => go(b.dataset.go)));
  window.addEventListener('hashchange', route);
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () { /* オフライン保存なしでも動く */ });
})();
