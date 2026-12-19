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
    st.days = st.days || []; st.rank = st.rank || 0; st.cx = st.cx || {}; st.cmp = st.cmp || {}; st.rs = st.rs || {};
    st.job = st.job || {}; st.job.best = st.job.best || {}; if (st.job.trust == null) st.job.trust = 50;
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
    return { id: id, type: 'mc', q: r[0], opts: r.slice(1, r.length - 1), exp: r[r.length - 1] };
  }
  function build() {
    CHAPTERS.forEach(function (ch) {
      const arr = (ch.quiz || QUIZ[ch.id] || []).map((r, i) => norm(r, ch.id + '-' + i));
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
    if (q.type === 'raw') return q;
    const o = { id: q.id, exp: q.exp, ch: q.ch }; if (q.fig) o.fig = q.fig;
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
    return html.replace(/\{\{(fig|sym|ln|solid|roof):([\w-]+)\}\}/g, function (m, k, id) {
      if (k === 'ln') return lnSvg(id);
      if (k === 'solid') { const s = SOLIDS[+id]; return '<figure class="fig pair"><div>' + Solid.iso(s) + Solid.threeSvg(s) + '</div><figcaption>立体(左)と、その三面図(右)</figcaption></figure>'; }
      if (k === 'roof') { const r = Solid.roofs[+id]; return '<figure class="fig pair"><div>' + Solid.roofIso(r) + Solid.roofPlan(r) + '</div><figcaption>' + esc(r.n) + '(左)と、その屋根伏図(右)</figcaption></figure>'; }
      if (k === 'fig') return '<figure class="fig">' + FIG[id][1] + '<figcaption>' + FIG[id][0] + '</figcaption></figure>';
      const s = SYMBY[id]; return '<figure class="fig">' + svgOf(s.v, s.vb) + '<figcaption>' + esc(s.n) + '</figcaption></figure>';
    });
  }
  function route() {
    const p = (location.hash || '#home').slice(1).split('/');
    document.body.classList.toggle('injob', p[0] === 'jb'); closeDocs();
    const R = { jobs: vJobs, jb: vJob, course: vCourse, read: vRead, rd: vSet, cmp: vCmp, home: vHome, learn: vLearn, ch: vChapter, lesson: vLesson, q: vQuiz, exam: vExam, draft: vDraft, board: vBoard, kenzu: vKenzu, kz: vKz, ref: vRef };
    (R[p[0]] || vHome)(p[1], p[2]);
  }

  /* ---------- ホーム ---------- */
  const chOf = id => CHAPTERS.filter(c => c.course === id);
  function rankName() {
    const cd = COURSES.filter(c => c.id !== 'base' && st.cx[c.id]).length, all = COURSES.filter(c => c.id !== 'base' && chOf(c.id).length).length;
    if (st.rank >= RANKS.length && cd) return cd >= all ? '免許皆伝' : cd + '段';
    return st.rank ? RANKS[st.rank - 1].n + ' ' + RANKS[st.rank - 1].t : '無級';
  }
  function vHome() {
    const tot = ALL.length, ok = ALL.filter(q => learned(q.id)).length, wk = ALL.filter(q => weak(q.id)).length;
    let ordered = []; COURSES.forEach(co => { ordered = ordered.concat(chOf(co.id)); });
    const nextCh = ordered.find(c => !(st.ch[c.id] && st.ch[c.id].cleared)), clN = CHAPTERS.filter(c => st.ch[c.id] && st.ch[c.id].cleared).length;
    const stamps = COURSES.filter(c => chOf(c.id).length).map(c => '<span class="stamp' + (st.cx[c.id] ? ' on' : '') + '" title="' + c.t + '">' + c.t[0] + '</span>').join('');
    const steps = ['①通り芯', '②中心線', '③基礎・機器', '④寸法', '⑤文字・図名'].map((s, i) => '<span style="animation-delay:' + (0.2 + i * 0.7) + 's">' + s + '</span>').join('');
    const total = jobTotal(), nJob = Job.defs.filter(j => jobBest(j.id).s >= 1).length, nd = nextOf('d'), nw = nextOf('w'), gb = genbaInfo();
    let nextBtn;
    if (nextCh) { const co = COURSES.find(c => c.id === nextCh.course); nextBtn = '<button class="btn" data-go="ch/' + nextCh.id + '">' + co.t + '「' + nextCh.title + '」を学ぶ<small>講義を読んで、確認テストで承認印をもらう</small></button>'; }
    else nextBtn = '<button class="btn" data-go="read">図面を読んで腕を保つ<small>全章の承認印がそろいました</small></button>';
    render(
      '<div class="drawing"><div class="frame"><i class="cm t"></i><i class="cm b"></i><i class="cm l"></i><i class="cm r"></i>' +
      '<div class="hero"><h1>図面道場</h1><p class="sub">設計、据付工事、現場監督まで。図面どおりに描き、見抜き、段取りして、部の利益を出す。</p>' + Job.hero + '<div class="steps">' + steps + '</div></div>' +
      '<div class="titleblock"><div class="k">所属</div><div class="v wide">設計・工事部 機械据付課</div>' +
      '<div class="k">職位</div><div class="v">' + jobTitle() + '</div><div class="k">顧客の信頼</div><div class="v num end">' + st.job.trust + '</div>' +
      '<div class="k">部の利益</div><div class="v num">' + man(total) + '</div><div class="k">案件</div><div class="v num end">' + nJob + ' / ' + Job.defs.length + '</div>' +
      '<div class="k">今期の目標</div><div class="v wide"><div class="gauge"><i style="width:' + Math.max(0, Math.min(100, total / Job.goal * 100)) + '%"></i></div><span class="num">' + man(total) + ' / ' + man(Job.goal) + '</span></div>' +
      '<div class="k">現場監督</div><div class="v wide">経歴 <span class="num">' + gb.n + ' / 5</span> 現場(' + gb.title + ')</div>' +
      '<div class="k last">研修の印</div><div class="v wide last"><div class="stamps">' + stamps + '</div></div></div></div></div>' +
      '<div class="stack" style="margin-top:14px"><button class="btn' + (nd.all && !nw.all ? '' : ' pri') + '" data-go="jb/' + nd.def.id + '">' + (nd.all ? '設計の案件を、もう一度受ける' : '設計の案件を受ける') + '<small>' + nd.done + ' / ' + nd.n + '件　' + nd.def.t + '(客先：' + nd.def.c + ')</small></button>' +
      '<button class="btn' + (nd.all && !nw.all ? ' pri' : '') + '" data-go="jb/' + nw.def.id + '">' + (nw.all ? '据付工事の案件を、もう一度受ける' : '据付工事の案件を受ける') + '<small>' + nw.done + ' / ' + nw.n + '件　' + nw.def.t + '(元請け：' + nw.def.pc + ')</small></button>' +
      '<a class="btn" href="genba/index.html">現場監督として、建築の現場を回す<small>段取り八分　経歴 ' + gb.n + ' / 5 現場(' + gb.title + ')。着工前の準備から引渡しまで</small></a>' +
      '<button class="btn" data-go="jobs">案件の一覧<small>受けた案件の利益と評価</small></button></div>' +
      '<h2 style="margin-top:20px">研修</h2><p class="sub">仕事で使う知識と腕を、ここで鍛える。習得 ' + ok + ' / ' + tot + '問、章の印 ' + clN + ' / ' + CHAPTERS.length + '、' + rankName() + '、連続 ' + streak() + '日</p>' +
      '<div class="stack" style="margin-top:8px">' + nextBtn +
      '<button class="btn" id="weakBtn"' + (wk ? '' : ' disabled') + '>間違えた問題を復習する<small>' + (wk ? '残り ' + wk + '問' : '今はありません') + '</small></button>' +
      '<div class="row"><button class="btn" data-go="read">本格図面を読む</button><button class="btn" id="hSolid">形を当てる</button></div>' +
      '<div class="row"><button class="btn" data-go="draft">製図板・製図テスト</button><button class="btn" data-go="kenzu">検図・修正指示</button></div>' +
      '<button class="btn" data-go="exam">昇級試験<small>' + (st.rank < RANKS.length ? '次は ' + RANKS[st.rank].n + '(' + RANKS[st.rank].t + ')' : '1級合格済み。コース修了で段位が上がります') + '</small></button>' +
      '<button class="btn ghost" data-go="ref">ポケット辞典<small>記号・略語・早見表・計算。電波がなくても開けます</small></button></div>', 'home');
    if (heroShown) $$('.hero .st, .steps span', view).forEach(e => { e.style.animation = 'none'; e.style.opacity = 1; });
    heroShown = true;
    if (wk) $('#weakBtn').addEventListener('click', () => startQuiz({ title: '間違えた問題の復習', qs: shuffle(ALL.filter(q => weak(q.id))).slice(0, 10) }));
    $('#hSolid').addEventListener('click', () => startQuiz({ title: '形を当てる', qs: Solid.mix(8) }));
  }

  /* ---------- 仕事(案件) ---------- */
  let run = null;
  const man = v => (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, '') + '万円';
  const hrs = v => (Math.round(v * 10) / 10) + 'h';
  const jobBest = id => st.job.best[id] || {};
  const jobTotal = () => Math.round(Job.defs.reduce((a, j) => a + (jobBest(j.id).p || 0), 0) * 10) / 10;
  const jobOpen = i => { const d = Job.defs[i]; let p = null; for (let n = 0; n < i; n++) if (Job.defs[n].trk === d.trk) p = Job.defs[n]; return !p || jobBest(p.id).s >= 1; };
  const nextOf = trk => { const a = Job.defs.filter(j => j.trk === trk), n = a.find(j => !(jobBest(j.id).s >= 1)); return { def: n || a[a.length - 1], all: !n, done: a.filter(j => jobBest(j.id).s >= 1).length, n: a.length }; };
  /* 現場監督ゲーム(genba/)の記録を読む。同じ端末の保存分 */
  function genbaInfo() {
    let n = 0;
    try { const g = JSON.parse(localStorage.getItem('genba-note-v1') || 'null'), d = g && g.game && g.game.career && g.game.career.done; if (d) n = Object.keys(d).length; } catch (e) {}
    return { n: Math.min(5, n), title: ['新人', '担当', '主任', '工事主任', '所長'][Math.min(4, n)] };
  }
  const logT = l => l.t + (l.h ? '(' + (l.h > 0 ? '+' : '') + hrs(l.h) + ')' : '') + (l.y ? '(費用 ' + (l.y > 0 ? '+' : '−') + man(Math.abs(l.y)) + ')' : '');
  const logBad = l => !!l.bad || l.h > 0 || (l.y > 0 && !l.g);
  function jobTitle() { const t = jobTotal(); let r = Job.titles[0][1]; Job.titles.forEach(x => { if (t >= x[0]) r = x[1]; }); return r; }
  function setDocs() {
    const d = Job.docs(run);
    $('#doctabs').innerHTML = d.map((a, i) => '<button class="chip" data-d="' + i + '" aria-pressed="' + (i === 0) + '">' + a[0] + '</button>').join('');
    $('#docbody').innerHTML = d.map((a, i) => '<div data-d="' + i + '"' + (i ? ' hidden' : '') + '>' + a[1] + '</div>').join('');
    $('#docbtn').innerHTML = run.works ? '仕様書<br>歩掛表' : '仕様書<br>契約書'; $('#docbtn').setAttribute('aria-label', run.works ? '工事仕様書・歩掛表・注文書を開く' : '仕様書と契約書を開く');
  }
  function openDocs() {
    if (!run) return; $('#docpane').hidden = false; $('#docpane').scrollTop = 0;
    const b = $('#doctabs .chip[aria-pressed="true"]'); if (b && b.scrollIntoView) b.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
  const DOCTAB = { est: '歩掛・単価', shop: '据付図', coord: '仕様書', lift: '吊り計画', ra: 'RA基準', chem: '材料', legal: '手続き', tools: '仕様書', carry: '仕様書', sub: '注文書', exec: '仕様書' };
  function docTab(name) {
    const b = $$('#doctabs .chip').filter(x => x.textContent === name)[0]; if (!b) return;
    $$('#doctabs .chip').forEach(x => x.setAttribute('aria-pressed', x === b)); $$('#docbody > div').forEach(x => { x.hidden = x.dataset.d !== b.dataset.d; });
  }
  function closeDocs() { const p = $('#docpane'); if (p) p.hidden = true; }
  function vJobs() {
    if (run && run.done) run = null;
    const rowsOf = trk => Job.defs.map(function (j, i) {
      if (j.trk !== trk) return '';
      const b = jobBest(j.id), open = jobOpen(i), no = Job.defs.filter(x => x.trk === trk).indexOf(j) + 1;
      return '<button class="item"' + (open ? ' data-go="jb/' + j.id + '"' : ' disabled style="opacity:.5"') + '><span class="no">' + no + '</span><span class="body"><b>' + j.t + '</b><span>' +
        (open ? (trk === 'w' ? '元請け ' + j.pc + '　発注者 ' + j.c + '　計画利益 約' + j.pp + '万円' : '客先 ' + j.c + '　契約 ' + Job.feeOf(j) + '万円　計画利益 ' + man(Job.planP(j))) : '前の案件で利益を出すと、受けられます') + '</span></span><span class="state" style="text-align:right">' +
        (b.s != null ? '<span class="stars">' + starStr(b.s) + '</span><br><span class="tag' + (b.p > 0 ? '' : ' red') + '">' + man(b.p) + '</span>' : (open ? '<span class="tag">未着手</span>' : '')) + '</span></button>';
    }).join('');
    const gb = genbaInfo();
    render('<div class="pagehead"><div><h1>案件の一覧</h1><p class="sub">部の利益 ' + man(jobTotal()) + '(今期の目標 ' + man(Job.goal) + ')　職位：' + jobTitle() + '　顧客の信頼 ' + st.job.trust + '</p></div></div>' +
      '<section class="sheet flat"><p>同じ案件を受け直すと、仕様も誤りも変わります。記録は、利益のいちばん良かった回が残ります。</p></section>' +
      '<h2 style="margin-top:18px">設計の案件</h2><p class="sub">仕様書と契約書のとおりに描き、レビューし、後輩の図面を見る。<b>使った工数(h)×0.8万円が原価</b>。読み違い、描き直し、見落としは「手戻り」として工数に乗ります。</p><div class="list">' + rowsOf('d') + '</div>' +
      '<h2 style="margin-top:22px">据付工事の案件</h2><p class="sub">人工を拾って見積り、据付座標図と吊搬図を固め、道工具と搬入を手配し、元請け・下請けと調整して、施工を管理する。原価は、担当の工数に、<b>労務費・クレーン・道工具・運搬の直接工事費</b>が加わります。手配もれや調整の誤りは、手待ちや、やり直しの費用になります。</p><div class="list">' + rowsOf('w') + '</div>' +
      '<h2 style="margin-top:22px">現場監督</h2><p class="sub">建築工事の現場を、着工前の準備から引渡しまで回す。工程・安全・品質・原価の4つを見ながら、段取りを決める。</p>' +
      '<div class="list"><a class="item" href="genba/index.html"><span class="no">現</span><span class="body"><b>段取り八分　現場監督ゲーム</b><span>RC造・S造の建物 5現場。図面一式、用語、道具、現場の手帳つき</span></span><span class="state" style="text-align:right"><span class="tag">' + gb.n + ' / 5</span><br><span class="tag">' + gb.title + '</span></span></a></div>', 'home');
  }
  function vJob(id) {
    const n = Job.defs.findIndex(j => j.id === id), def = Job.defs[n]; if (!def || !jobOpen(n)) return vJobs();
    if (!run || run.id !== id) { run = Job.start(def, st.job.trust); run.spent = 0; setDocs(); }
    if (run.done) return jobLedger();
    const used = run.spent + run.extra + run.addH, room = run.limit + run.slack - used, last = run.i >= def.steps.length;
    const flow = def.steps.map(function (k, m) {
      const lg = run.log.filter(l => l.s === k).map(logT).join('、');
      return '<li class="' + (m < run.i ? 'done' : m === run.i ? 'cur' : '') + '"><b>' + (m + 1) + '. ' + Job.STEP[k] + '</b><span>標準 ' + hrs(Job.BASE[k] * def.size) + (m < run.i ? '　' + (lg || '手戻りなし') : '') + '</span></li>';
    }).join('') + '<li class="' + (last ? 'cur' : '') + '"><b>' + (def.steps.length + 1) + '. 検収・精算</b><span>売上と原価を締めて、利益を出す</span></li>';
    render(head(def.t, (run.works ? '元請け：' + run.con.c + '　発注者：' + def.c : '客先：' + run.con.c) + '　件名：' + run.con.w) +
      '<section class="sheet flat" style="margin-top:8px"><p>' + def.lead + (run.k > 1 ? ' <b>顧客の信頼が高いので、契約金額が5%上がっています。</b>' : run.k < 1 ? ' <b>顧客の信頼が低いので、契約金額を5%値引きされています。</b>' : '') + '</p></section>' +
      '<div class="kv"><div><small>契約金額</small><b class="num">' + man(run.con.fee + run.con.fee * run.add) + '</b></div><div><small>計画の工数(原価 0.8万円/h)</small><b class="num">' + hrs(run.plan) + '</b></div>' +
      '<div><small>使った工数</small><b class="num">' + hrs(used) + '</b></div><div><small>納期までの余裕</small><b class="num"' + (room < 0 ? ' style="color:var(--red)"' : '') + '>' + (room < 0 ? '遅れ ' + hrs(-room) : hrs(room)) + '</b></div>' +
      (run.works ? '<div><small>直接工事費(労務・クレーン・道工具・運搬)</small><b class="num">' + man(run.direct) + '</b></div><div><small>追加の費用(手待ち・やり直し)</small><b class="num"' + (run.xcost > 0 ? ' style="color:var(--red)"' : '') + '>' + man(run.xcost) + '</b></div>' : '') + '</div>' +
      '<ol class="flow">' + flow + '</ol>' +
      '<div class="stack" style="margin-top:14px"><button class="btn pri" id="jgo">' + (last ? '検収・精算へ' : (run.i + 1) + '. ' + Job.STEP[def.steps[run.i]]) + '</button>' +
      '<button class="btn ghost" id="jdoc" style="text-align:center">' + (run.works ? '工事仕様書・歩掛表・注文書を開く' : '仕様書・契約書を開く') + '</button></div>', 'home', true);
    $('#jgo').addEventListener('click', jobDo); $('#jdoc').addEventListener('click', openDocs);
  }
  function jobDo() {
    const def = run.def, k = def.steps[run.i], sz = def.size;
    if (!k) return jobClose();
    if (DOCTAB[k]) docTab(DOCTAB[k]);
    const add = function (h, t, y, bad) { if (h) run.extra += h; if (y) run.xcost = (run.xcost || 0) + y; run.log.push({ s: k, h: h, t: t, y: y || 0, bad: bad ? 1 : 0 }); };
    const quiz = function (title, qs, eh, ey, label, after) {
      pending = { title: title, qs: qs, onEnd: function (ok, n) { const ng = n - ok; if (ng) add(eh * sz * ng, label + ' ' + ng + '件', ey * ng, 1); (after || fin)(); } }; vQuiz();
    };
    const fin = function () { run.spent += Job.BASE[k] * sz; run.i++; touchDay(); save(); vJob(run.id); };
    if (k === 'read') {
      pending = { title: '仕様書と契約書を読む。右下のボタンで、いつでも見られます', qs: Job.readQs(run.sp, run.con, def.nq), onEnd: function (ok, n) { if (n - ok) add((n - ok) * sz, '読み違い ' + (n - ok) + '件'); fin(); } }; vQuiz();
    } else if (k === 'draft') {
      vBoard(Object.assign(Job.board(run.sp), { onDone: function (tries, hints) { if (tries > 1) add((tries - 1) * sz, '描き直し ' + (tries - 1) + '回'); if (hints) add(2 * sz, '先輩に手本を見せてもらった'); fin(); } }));
    } else if (k === 'client') {
      pending = { title: '客先に対応する。契約書に照らして決める', qs: Job.clientQs(run.sp, run.con, def.nc), onEnd: function (ok, n, wrongs, qs) {
        qs.forEach(function (q) {
          const bad = wrongs.some(w => w.ref === q), r = bad ? q.ev.loss : q.ev.gain;
          if (r.trust) run.trust += r.trust;
          if (r.slack) run.slack += r.slack * sz;
          if (bad) add((r.h || 0) * sz, r.t || '客先への対応を誤った', 0, 1);
          else { if (r.fee) run.add += r.fee; if (r.h) run.addH += r.h * sz; if (r.t) run.log.push({ s: k, h: 0, t: r.t + (r.fee ? '(売上 +' + man(run.con.fee * r.fee) + ')' : '') }); }
        });
        fin();
      } }; vQuiz();
    } else if (k === 'est') quiz('人工を拾って見積る。歩掛・単価表は、右下のボタンで見られます', Job.estQs(run), 1.5, 0, '見積の計算違い(やり直し)');
    else if (k === 'coord') quiz('据付座標を出す。通り芯と配置計画は、右下のボタンで見られます', Job.coordQs(run.site), 1, 0, '座標の計算違い', () => jobReview(k, add, fin));
    else if (k === 'lift') quiz('吊搬計画を立てる。性能表は、右下のボタンの「吊り計画」にあります', Job.liftQs(run.lp), 1, 0, '吊り計画の計算違い', () => jobReview(k, add, fin));
    else if (k === 'tools') jobPick({ list: run.tools, t: '道工具を手配する', s: '工事仕様書の「作業の条件」「機器表」を見て、この工事に要る物だけを選ぶ',
      intro: '手配する物をタップして選びます。<b>忘れ物は、当日の手待ち(1件 ' + man(Job.RATE) + ')</b>。要らない物を手配すると、損料と運搬の無駄(1件 0.5万円)。', unit: '手配する物', end: 'この内容で手配する',
      lostY: Job.RATE, extraY: 0.5, extraH: 0, lostT: '道工具の忘れ物', lostNote: '(当日の手待ち)', extraT: '要らない道工具の手配', okT: '過不足なく手配', tag: ['手配した', '忘れ物', '要らない', '手配しない'],
      head: (l, e) => (l || e ? '忘れ物 ' + l + '件、要らない手配 ' + e + '件' : '過不足なく手配できた'),
      body: (l, e) => (l ? '忘れた物は当日に取りに戻り、その間、作業員が待ちました。追加の費用 ' + man(l * Job.RATE) + '。' : '') + (e ? '使わない物の損料と運搬で ' + man(e * 0.5) + '。' : '') + (!l && !e ? '追加の費用はありません。' : '') + '道工具は、作業の手順を1つずつ思い浮かべて拾います。' }, add, fin);
    else if (k === 'ra') quiz('リスクアセスメントの考え方。基準は、右下のボタンの「RA基準」で見られます', Job.raQs(), 1, 0, 'RAの考え方の誤り', () => jobRA(add, fin));
    else if (k === 'chem') quiz('危険物・化学物質の取扱いを決める。持込み材料とSDSは、右下のボタンの「材料」にあります', Job.chemQs(run, def.nh), 1, Job.RATE, '危険物・化学物質の扱いの誤り(是正と手待ち)');
    else if (k === 'legal') jobPick({ list: run.legal, t: '法令の手続きを段取りする', s: '右下のボタンの「手続き」「材料」で工事の条件を確かめ、この工事に要る手続きだけを選ぶ',
      intro: '段取りする手続きをタップして選びます。<b>もれた手続きは、作業の中止と是正(1件 ' + man(Job.RATE * 2) + ')</b>になり、信頼も下がります。要らない書類づくりは、1件 ' + hrs(sz) + ' の無駄。', unit: '段取りする手続き', end: 'この内容で段取りする',
      lostY: Job.RATE * 2, extraY: 0, extraH: sz, lostTrust: -1, lostT: '手続きのもれ', lostNote: '(作業の中止と是正)', extraT: '要らない手続きの書類づくり', okT: '要る手続きを、もれなく段取り', tag: ['段取りした', 'もれ', '要らない', '対象外'],
      head: (l, e) => (l || e ? '手続きのもれ ' + l + '件、要らない手続き ' + e + '件' : '要る手続きを、もれなく段取りできた'),
      body: (l, e) => (l ? 'もれた手続きは、当日に元請けや役所から指摘され、作業が止まりました。追加の費用 ' + man(l * Job.RATE * 2) + '。' : '') + (e ? '対象外の書類づくりに ' + hrs(e * sz) + '。' : '') + (!l && !e ? '追加の費用はありません。' : '') + '手続きは、見積と計画の段階で一覧にして、期限から逆算します。' }, add,
      () => quiz('手続きの出し先と期限', Job.legalQs(), 1, 0, '出し先・期限の誤り'));
    else if (k === 'carry') quiz('搬入・搬出を計画する。搬入口と機器の外形は、工事仕様書にあります', Job.carryQs(run, def.ncq), 0, Job.RATE, '搬入計画の誤り(当日の手待ち)');
    else if (k === 'exec') quiz('施工を管理する', Job.execQs(run, def.nx), 1, Job.RATE, '施工管理の判断の誤り');
    else if (k === 'sub') {
      pending = { title: '元請け・下請けと調整する。注文書の条件に照らして決める', qs: Job.subQs(def.ns), onEnd: function (ok, n, wrongs, qs) {
        qs.forEach(function (q) {
          const bad = wrongs.some(w => w.ref === q), r = bad ? q.ev.loss : q.ev.gain;
          if (r.trust) run.trust += r.trust;
          if (r.slack) run.slack += r.slack * sz;
          if (bad) add(0, r.t || '調整を誤った', r.y || 0, 1);
          else { if (r.fee) run.add += r.fee; if (r.y) run.xcost += r.y; if (r.t) run.log.push({ s: k, h: 0, y: r.y || 0, g: 1, t: r.t + (r.fee ? '(売上 +' + man(run.con.fee * r.fee) + ')' : '') }); }
        });
        fin();
      } }; vQuiz();
    } else jobReview(k, add, fin);
  }
  /* 要る物だけを選ぶ画面(道工具の手配、法令の手続き) */
  function jobPick(c, add, after) {
    const list = c.list, on = {}; let done = false;
    render(head(c.t, c.s) +
      '<section class="sheet flat" style="margin-top:8px"><p>' + c.intro + '</p></section>' +
      '<div class="chips" style="margin-top:8px"><button class="chip" id="dc">資料を開く</button></div><p id="stat" class="sub"></p>' +
      '<div class="list" id="tl">' + list.map((t, i) => '<button class="item pick" data-i="' + i + '" aria-pressed="false"><span class="no"></span><span class="body"><b>' + t.n + '</b></span></button>').join('') + '</div>' +
      '<div id="res"></div><ul class="finds" id="finds"></ul><button class="btn pri" id="end" style="margin-top:12px">' + c.end + '</button>', 'home', true);
    const stat = () => { $('#stat').innerHTML = c.unit + ' <b class="num">' + Object.keys(on).filter(i => on[i]).length + '</b>件'; };
    stat();
    $('#dc').addEventListener('click', openDocs);
    $('#tl').addEventListener('click', function (ev) {
      const b = ev.target.closest('.pick'); if (!b || done) return;
      const i = b.dataset.i; on[i] = !on[i]; b.setAttribute('aria-pressed', !!on[i]); stat();
    });
    $('#end').addEventListener('click', function () {
      done = true;
      const lost = list.filter((t, i) => t.need && !on[i]).length, extra = list.filter((t, i) => !t.need && on[i]).length;
      if (lost) { add(0, c.lostT + ' ' + lost + '件' + (c.lostNote || ''), lost * c.lostY, 1); if (c.lostTrust) run.trust += c.lostTrust * lost; }
      if (extra) add(extra * c.extraH, c.extraT + ' ' + extra + '件', extra * c.extraY, 1);
      if (!lost && !extra) add(0, c.okT);
      $('#tl').style.display = 'none'; $('#stat').innerHTML = ''; this.style.display = 'none';
      $('#finds').innerHTML = list.map(function (t, i) {
        const bad = (t.need && !on[i]) || (!t.need && on[i]);
        return [bad ? 0 : 1, '<li class="' + (bad ? 'err' : 'ok') + '"><b>' + c.tag[t.need ? (on[i] ? 0 : 1) : (on[i] ? 2 : 3)] + '：' + t.n + '</b><br>' + t.why + '</li>'];
      }).sort((a, b) => a[0] - b[0]).map(a => a[1]).join('');
      $('#res').innerHTML = '<section class="sheet"><h2>' + c.head(lost, extra) + '</h2><p>' + c.body(lost, extra) + '</p></section><button class="btn pri" id="rnx" style="margin-top:10px">次の工程へ</button>';
      $('#rnx').addEventListener('click', after);
      $('#res').scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
  }
  /* RA表のチェック。下請けが出したリスクアセスメント表の、誤りをタップで指摘する */
  function jobRA(add, fin) {
    const ra = run.ra, def = run.def, sz = def.size, keys = Object.keys(ra.errs), on = {}; let done = false;
    const cell = (k, t, wide) => '<button class="rf' + (wide ? ' txt' : '') + '" data-k="' + k + '" aria-pressed="false">' + t + '</button>';
    render(head('RA表をチェックする', '下請けが出した、リスクアセスメント表。「RA基準」に照らして、おかしい所をタップ') +
      '<section class="sheet flat" style="margin-top:8px"><p>点数、レベル、低減措置、対策後の見積りを見ます。<b>点数はかけ算</b>で確かめ、レベルⅢの危険に対策が足りているか、対策で下がらないものを下げていないかを見ます。見落としは元請けの安全担当に差し戻され、<b>1件につき ' + hrs(2 * sz) + '</b> の手戻り。誤りでない所への指摘は、1件 ' + hrs(0.5 * sz) + '。</p></section>' +
      '<div class="chips" style="margin-top:8px"><button class="chip" id="dc">RA基準を開く</button></div><p id="stat" class="sub"></p>' +
      '<div id="ras">' + ra.rows.map(function (r, i) {
        return '<section class="racard"><h3>' + (i + 1) + '. ' + r.h.w + '</h3><p class="hz">危険：' + r.h.hz + '</p>' +
          '<div class="rarow"><span>見積り</span><i>重篤度' + r.S + '×可能性' + r.P + '＝</i>' + cell('pt' + i, r.pt + '点') + cell('lv' + i, 'レベル' + r.lv) + '</div>' +
          '<div class="rarow"><span>低減措置</span>' + cell('ms' + i, r.ms, 1) + '</div>' +
          '<div class="rarow"><span>対策後</span>' + cell('af' + i, '重篤度 ' + r.S2 + ' × 可能性 ' + r.P2 + ' ＝ ' + r.pt2 + '点　レベル' + r.lv2, 1) + '</div></section>';
      }).join('') + '</div><div id="res"></div><ul class="finds" id="finds"></ul><button class="btn pri" id="end" style="margin-top:12px">指摘を終えて、下請けに戻す</button>', 'home', true);
    const marks = () => Object.keys(on).filter(k => on[k]);
    const stat = () => { $('#stat').innerHTML = '指摘 <b class="num">' + marks().length + '</b>件' + (def.showR ? '　(研修：この表の誤りは ' + keys.length + 'か所)' : '') + '　もう一度タップで取り消し'; };
    stat();
    $('#dc').addEventListener('click', openDocs);
    $('#ras').addEventListener('click', function (ev) {
      const b = ev.target.closest('.rf'); if (!b || done) return;
      const k = b.dataset.k; on[k] = !on[k]; b.setAttribute('aria-pressed', !!on[k]); stat();
    });
    $('#end').addEventListener('click', function () {
      done = true;
      const mk = marks(), hit = mk.filter(k => ra.errs[k]), fa = mk.filter(k => !ra.errs[k] && !ra.free[k]), miss = keys.filter(k => !on[k]);
      if (miss.length) { run.miss += miss.length; add(miss.length * 2 * sz, 'RA表の見落とし ' + miss.length + '件', 0, 1); }
      if (fa.length) add(fa.length * 0.5 * sz, '誤りでない所への指摘 ' + fa.length + '件', 0, 1);
      if (!miss.length && !fa.length) add(0, 'RA表の誤りをすべて指摘');
      $$('#ras .rf').forEach(function (b) { const k = b.dataset.k; b.disabled = true; if (ra.errs[k]) b.classList.add(on[k] ? 'hit' : 'miss'); });
      $('#finds').innerHTML = hit.map(k => '<li class="err"><b>指摘どおり：' + ra.names[k] + '</b><br>' + ra.errs[k] + '</li>').join('') +
        miss.map(k => '<li class="err"><b>見落とし：' + ra.names[k] + '</b><br>' + ra.errs[k] + '</li>').join('') +
        fa.map(k => '<li class="ok"><b>誤りではない：' + ra.names[k] + '</b><br>基準どおり。</li>').join('');
      this.style.display = 'none'; $('#stat').innerHTML = '';
      $('#res').innerHTML = '<section class="sheet"><h2>' + (miss.length ? '見落とし ' + miss.length + '件' : '誤り ' + keys.length + 'か所をすべて指摘') + '</h2><p>誤り ' + keys.length + 'か所のうち、' + hit.length + 'か所を指摘。' + (fa.length ? '誤りでない所への指摘が ' + fa.length + '件。' : '') +
        (miss.length ? '見落とした誤りは、元請けの安全担当に差し戻されました。手戻り ' + hrs(miss.length * 2 * sz) + '。' : '手戻りはありません。') + '</p></section><button class="btn pri" id="rnx" style="margin-top:10px">次の工程へ</button>';
      $('#rnx').addEventListener('click', fin);
      $('#res').scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
  }
  /* 図面のレビュー。誤りの数は分からない。指摘を終えるまで、当たり外れも分からない */
  function jobReview(kind, add, fin) {
    const jr = kind === 'junior', rv = jr ? run.jr : kind === 'coord' ? run.cs : kind === 'lift' ? run.ls : run.rv, vb = rv.vb || [400, 560], def = run.def, sz = def.size, keys = Object.keys(rv.errs), marks = []; let done = false;
    const C = {
      review: { t: '自分の図面をレビューする', s: run.sp.tag + ' の据付図。仕様書と照合する。', m: '', ok: '仕様書どおり。', end: '指摘を終えて、提出する', out: '客先の検査で指摘されました。', y: 0 },
      junior: { t: '後輩の図面をチェックする', s: '後輩が描いた ' + (run.sp2 ? run.sp2.tag : '') + ' の据付図。「仕様書(後輩の担当)」と照合する。', m: '後輩の図面は、<b>製図のきまり</b>(線の種類、線の太さ、寸法の抜け)も見ます。', ok: '仕様書どおり。きまりにも合っている。', end: '指摘を終えて、後輩に戻す', out: 'そのまま客先へ出て、指摘されました。', y: 0 },
      shop: { t: '据付の施工図をチェックする', s: '設計担当が描いた ' + run.sp.tag + ' の据付図。右下のボタンの「据付図」の仕様と照合する。', m: 'この図面で基礎の墨を出し、アンカーを打ちます。<b>製図のきまり</b>(線の種類、線の太さ、寸法の抜け)も見ます。', ok: '仕様どおり。きまりにも合っている。', end: '指摘を終えて、施工図を承認する', out: '現場で墨を出してから見つかり、やり直しになりました。', y: Job.RATE },
      coord: { t: '据付座標図をチェックする', s: '仕様書の「通り芯」「配置計画」と照合する。', m: '座標表の数字は、通り芯までの距離を足して確かめます。図の寸法と表が合っているかも見ます。', ok: '配置計画どおり。', end: '指摘を終えて、座標図を出す', out: '機器を据えてから見つかり、据え直しになりました。', y: Job.RATE },
      lift: { t: '吊搬図をチェックする', s: '右下のボタンの「吊り計画」の条件・性能表と照合する。', m: '表の数字は、計算し直して確かめます。図に描くべき物(敷板、立入禁止、合図者)の抜けも見ます。', ok: '吊り計画の条件どおり。', end: '指摘を終えて、吊搬図を元請けに出す', out: '元請けの安全担当に指摘され、クレーンの日を取り直しました。', y: Job.CRANE_DAY / 2 }
    }[kind];
    const shape = (it, cls, dash) => (it.w ? '<rect x="' + (it.x - it.w / 2) + '" y="' + (it.y - it.h / 2) + '" width="' + it.w + '" height="' + it.h + '" rx="4"' : '<circle cx="' + it.x + '" cy="' + it.y + '" r="' + it.r + '"') + ' class="' + cls + '" style="stroke-width:2.2;fill:none' + (dash ? ';stroke-dasharray:5 4' : '') + '"/>';
    function paint() {
      let o = ''; marks.forEach(it => { o += shape(it, done && rv.errs[it.k] ? 'r' : 'bl'); });
      if (done) rv.items.forEach(it => { if (rv.errs[it.k] && marks.indexOf(it) < 0) o += shape(it, 'r', 1); });
      $('#kzs').innerHTML = rv.svg.replace('</svg>', o + '</svg>');
      $('#stat').innerHTML = done ? '' : '指摘 <b class="num">' + marks.length + '</b>件' + (def.showN ? '　(研修：この図面の誤りは ' + keys.length + 'か所)' : '') + '　もう一度タップで取り消し';
    }
    render(head(C.t, C.s + '違う所をタップ') +
      '<section class="sheet flat" style="margin-top:8px"><p>寸法・文字・線をタップして指摘します。' + C.m + '見落としは後で見つかり、<b>1件につき ' + hrs(3 * sz) + '</b> の手戻り' + (C.y ? 'と、やり直しの費用 ' + man(C.y) : '') + '。誤りでない所への指摘は、1件 ' + hrs(0.5 * sz) + '。</p></section>' +
      '<div class="chips" style="margin-top:8px"><button class="chip" id="zm" aria-pressed="false">拡大</button><button class="chip" id="dc">仕様書を開く</button></div>' +
      '<p id="stat" class="sub"></p><div class="kz" id="kzs" style="margin-top:4px"></div><div id="res"></div><ul class="finds" id="finds"></ul>' +
      '<button class="btn pri" id="end" style="margin-top:12px">' + C.end + '</button>', 'home', true);
    paint();
    $('#zm').addEventListener('click', function () { const z = $('#kzs').classList.toggle('zoom'); this.setAttribute('aria-pressed', z); });
    $('#dc').addEventListener('click', openDocs);
    $('#kzs').addEventListener('click', function (ev) {
      if (done) return;
      const r = $('svg', this).getBoundingClientRect(), x = (ev.clientX - r.left) * vb[0] / r.width, y = (ev.clientY - r.top) * vb[1] / r.height; let best = null, bd = 1e9;
      rv.items.forEach(function (it) {
        const d = it.w ? (Math.abs(x - it.x) <= it.w / 2 + 3 && Math.abs(y - it.y) <= it.h / 2 + 2 ? Math.abs(y - it.y) / it.h : 9) : Math.hypot(x - it.x, y - it.y) / (it.r + 4);
        if (d <= 1 && d < bd) { bd = d; best = it; }
      });
      if (!best) { toast('寸法・文字・線をタップしてください'); return; }
      const at = marks.indexOf(best); if (at >= 0) marks.splice(at, 1); else marks.push(best);
      paint();
    });
    $('#end').addEventListener('click', function () {
      done = true; paint();
      const hit = marks.filter(it => rv.errs[it.k]), fa = marks.length - hit.length, miss = keys.length - hit.length;
      if (miss) { run.miss += miss; add(miss * 3 * sz, '見落とし ' + miss + '件', miss * C.y, 1); }
      if (fa) add(fa * 0.5 * sz, '誤りでない所への指摘 ' + fa + '件', 0, 1);
      if (!miss && !fa) add(0, '誤りをすべて指摘');
      let li = hit.map(it => '<li class="err"><b>指摘どおり：' + it.t + '</b><br>' + rv.errs[it.k] + '</li>').join('');
      rv.items.forEach(it => { if (rv.errs[it.k] && marks.indexOf(it) < 0) li += '<li class="err"><b>見落とし：' + it.t + '</b><br>' + rv.errs[it.k] + '</li>'; });
      marks.forEach(it => { if (!rv.errs[it.k]) li += '<li class="ok"><b>誤りではない：' + it.t + '</b><br>' + C.ok + '</li>'; });
      $('#finds').innerHTML = li; this.style.display = 'none';
      $('#res').innerHTML = '<section class="sheet"><h2>' + (miss ? '見落とし ' + miss + '件' : '誤り ' + keys.length + 'か所をすべて指摘') + '</h2><p>誤り ' + keys.length + 'か所のうち、' + hit.length + 'か所を指摘。' + (fa ? '誤りでない所への指摘が ' + fa + '件。' : '') +
        (miss ? '見落とした誤りは、' + C.out + '手戻り ' + hrs(miss * 3 * sz) + (C.y ? '、費用 ' + man(miss * C.y) : '') + '。' : '手戻りはありません。') + '</p></section>' +
        '<button class="btn pri" id="rnx" style="margin-top:10px">' + (jr ? '後輩に、直し方を伝える' : '次の工程へ') + '</button>';
      $('#rnx').addEventListener('click', function () {
        if (!jr) return fin();
        pending = { title: '後輩に、直し方を伝える', qs: [Job.coachQ(rv)], onEnd: function (ok) { if (!ok) add(1.5 * sz, '指示が伝わらず、直しが二度手間に'); fin(); } }; vQuiz();
      });
      $('#res').scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
  }
  function jobClose() {
    const r = Job.settle(run), b = jobBest(run.id), before = jobTitle();
    if (b.p == null || r.profit > b.p) st.job.best[run.id] = { p: r.profit, s: r.stars };
    st.job.trust = Math.max(0, Math.min(100, st.job.trust + r.trust)); st.job.n = (st.job.n || 0) + 1; touchDay(); save();
    run.done = true; run.res = r; run.up = jobTitle() !== before ? jobTitle() : '';
    jobLedger();
  }
  function jobLedger() {
    const r = run.res, def = run.def, n = Job.defs.indexOf(def), nx = Job.defs.slice(n + 1).find(d => d.trk === def.trk), nxOpen = !!nx && jobOpen(Job.defs.indexOf(nx)), wk = !!run.works, other = !nx ? (wk ? null : nextOf('w')) : null, row = (a, b, c, cls) => '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + a + '</td><td>' + b + '</td><td class="n">' + c + '</td></tr>';
    const lc = l => (l.h > 0 ? l.h * 0.8 : 0) + (l.y > 0 && !l.g ? l.y : 0), worst = run.log.filter(l => lc(l) > 0).sort((a, b) => lc(b) - lc(a))[0];
    const boss = r.stars === 3 ? '計画を上回る利益。手戻りを出さないことが、いちばんの原価低減だ。' : r.stars === 2 ? '利益は出たが、計画には届かなかった。' + (worst ? '「' + worst.t + '」が響いた。' : '') : r.stars === 1 ? 'かろうじて黒字。' + (worst ? '「' + worst.t + '」で工数を使いすぎた。' : '') + (wk ? '次は、手配と届けを、前の日までに1つずつ確かめよう。' : '次は、提出の前に仕様書をもう一度照合しよう。') : '赤字だ。' + (worst ? 'いちばん大きかったのは「' + worst.t + '」。' : '') + (wk ? '段取りの抜けは、当日の人工と損料になって返ってくる。' : '見落とし1件は、レビュー1回よりずっと高くつく。');
    render('<div class="pagehead"><div><h1>検収・精算</h1><p class="sub">' + def.t + '(' + (wk ? '元請け：' : '客先：') + run.con.c + ')</p></div></div>' +
      '<section class="sheet result"><p class="stars" style="font-size:1.5rem">' + starStr(r.stars) + '</p><p class="score num"' + (r.profit > 0 ? '' : ' style="color:var(--red)"') + '>' + man(r.profit).replace('万円', '') + '<small> 万円の' + (r.profit > 0 ? '利益' : '赤字') + '(利益率 ' + r.rate + '%)</small></p>' +
      (run.up ? '<p><span class="bigstamp">昇格</span></p><p>部の利益が伸びて、<b>' + run.up + '</b>になりました。</p>' : '') +
      '<table class="t ledger">' + row('売上', '契約金額', man(r.fee)) + (r.add ? row('', '変更・追加の契約', '+' + man(r.add)) : '') +
      row('原価', '標準の工数 ' + hrs(run.base), '') + (run.extra ? row('', '手戻り ' + hrs(run.extra), '') : '') + (run.addH ? row('', (run.addH > 0 ? '追加の仕事 ' : '流用による削減 ') + hrs(run.addH), '') : '') + row('', (wk ? '担当の工数 ' : '合計 ') + hrs(r.hours) + ' × 0.8万円', '−' + man(r.hours * 0.8)) +
      (wk ? row('', '直接工事費(労務 ' + man(run.est.A) + '、クレーン・道工具 ' + man(run.est.B) + '、運搬 ' + man(run.direct - run.est.A - run.est.B) + ')', '−' + man(r.direct)) : '') +
      (r.xcost ? row('', r.xcost > 0 ? '追加の費用(手待ち、やり直し、追加の作業)' : '費用の削減', (r.xcost > 0 ? '−' : '+') + man(Math.abs(r.xcost))) : '') +
      (r.late ? row('遅延損害金', r.late + '日の遅れ', '−' + man(r.ld)) : '') + row('利益', '計画は ' + man(r.planProfit), man(r.profit), 'sum') + '</table>' +
      '<p style="margin-top:10px"><b>上司より：</b>' + boss + '</p><p class="sub">顧客の信頼 ' + st.job.trust + '(' + (r.trust >= 0 ? '+' : '') + r.trust + ')　部の利益 ' + man(jobTotal()) + ' / 目標 ' + man(Job.goal) + '</p></section>' +
      '<h3 style="margin-top:14px">工程ごとの記録</h3><ul class="finds">' + run.log.map(l => '<li class="' + (logBad(l) ? 'err' : 'ok') + '"><b>' + Job.STEP[l.s] + '</b>　' + logT(l) + '</li>').join('') + '</ul>' +
      '<div class="stack" style="margin-top:14px">' + (nxOpen ? '<button class="btn pri" id="jn">次の案件「' + nx.t + '」へ</button>' : '') +
      (other && r.stars >= 1 ? '<button class="btn pri" id="jo">据付工事の案件へ<small>' + other.def.t + '</small></button>' : '') +
      (wk && !nx && r.stars >= 1 ? '<a class="btn pri" href="genba/index.html">現場監督として、建築の現場を回す<small>段取り八分 現場監督ゲームへ</small></a>' : '') +
      '<button class="btn' + (nxOpen || (!nx && r.stars >= 1) ? '' : ' pri') + '" id="jr">この案件を、もう一度受ける<small>仕様も誤りも変わります</small></button><button class="btn ghost" data-go="jobs" style="text-align:center">案件の一覧へ</button></div>', 'home', true);
    const jn = $('#jn'); if (jn) jn.addEventListener('click', () => { run = null; go('jb/' + nx.id); });
    const jo = $('#jo'); if (jo) jo.addEventListener('click', () => { run = null; go('jb/' + other.def.id); });
    $('#jr').addEventListener('click', () => { run = null; vJob(def.id); });
  }

  /* ---------- 学ぶ ---------- */
  function vLearn() {
    const act = COURSES.filter(c => chOf(c.id).length), nl = CHAPTERS.reduce((a, c) => a + c.lessons.length, 0);
    const items = act.map(function (co) { const cs = chOf(co.id), cl = cs.filter(c => st.ch[c.id] && st.ch[c.id].cleared).length, ls = cs.reduce((a, c) => a + c.lessons.length, 0);
      return '<button class="item" data-go="course/' + co.id + '"><span class="body"><b>' + co.t + '</b><span>' + co.s + '</span><span>' + cs.length + '章・講義' + ls + '本・承認印 ' + cl + '/' + cs.length + '</span>' +
        '<span class="meter"><i style="width:' + Math.round(cl / cs.length * 100) + '%"></i></span></span><span class="state"><span class="stamp' + (st.cx[co.id] ? ' on' : '') + '">' + (st.cx[co.id] ? '修' : '') + '</span></span></button>'; }).join('');
    render('<div class="pagehead"><div><h1>学ぶ</h1><p class="sub">' + act.length + 'コース・' + CHAPTERS.length + '章・講義' + nl + '本。基礎から始めて、担当する現場のコースへ。</p></div></div><div class="list">' + items + '</div>', 'learn');
  }
  function vCourse(id) {
    const co = COURSES.find(c => c.id === id), cs = chOf(id); if (!co || !cs.length) return vLearn();
    const items = cs.map(function (c, i) { const s = chStat(c.id), cl = st.ch[c.id] && st.ch[c.id].cleared;
      return '<button class="item" data-go="ch/' + c.id + '"><span class="no">' + (i + 1) + '</span><span class="body"><b>' + c.title + '</b><span>' + c.sub + '</span>' +
        '<span class="meter"><i style="width:' + Math.round(s.ok / Math.max(s.n, 1) * 100) + '%"></i></span></span><span class="state"><span class="stamp' + (cl ? ' on' : '') + '">' + (cl ? '済' : '') + '</span></span></button>'; }).join('');
    render(head(co.t, co.s) + '<div class="list">' + items + '</div><div class="stack" style="margin-top:14px"><button class="btn pri" id="cx">コース修了試験(20問)<small>' + (st.cx[id] ? '修了印あり' : '8割で修了印') + '</small></button></div>', 'learn');
    $('#cx').addEventListener('click', function () { let pool = []; cs.forEach(c => { pool = pool.concat(BANK[c.id]); }); startQuiz({ title: co.t + ' 修了試験', qs: shuffle(pool).slice(0, 20), course: id }); });
  }
  function vChapter(id) {
    const c = CHAPTERS.find(x => x.id === id); if (!c) return vLearn();
    const no = chOf(c.course).indexOf(c) + 1, s = chStat(id), rec = st.ch[id] || {}, tn = Math.min(10, BANK[id].length);
    const ls = c.lessons.map((l, i) => '<button class="item" data-go="lesson/' + id + '/' + i + '"><span class="no" style="font-size:.95rem">' + (i + 1) + '</span><span class="body"><b>' + l.t + '</b></span>' +
      '<span class="state">' + (st.rd[id + '-' + i] ? '<span class="tag">読了</span>' : '') + '</span></button>').join('');
    render(head('第' + no + '章 ' + c.title, c.sub) +
      '<div class="list">' + ls + '</div>' +
      '<div class="stack" style="margin-top:14px">' +
      '<button class="btn pri" id="test">確認テストを受ける(' + tn + '問)<small>' + (rec.cleared ? '承認印あり。最高 ' + rec.best + '/' + tn : Math.ceil(tn * PASS) + '問正解で承認印') + '</small></button>' +
      '<button class="btn" id="drill">この章の全問ドリル<small>' + s.n + '問中 ' + s.ok + '問を習得</small></button></div>', 'learn');
    $('#test').addEventListener('click', () => startQuiz({ title: '第' + no + '章 確認テスト', qs: choose(BANK[id], 10), chapter: id }));
    $('#drill').addEventListener('click', () => startQuiz({ title: '第' + no + '章 全問ドリル', qs: choose(BANK[id], BANK[id].length) }));
  }
  function vLesson(id, n) {
    const c = CHAPTERS.find(x => x.id === id); n = +n || 0; if (!c || !c.lessons[n]) return vLearn();
    const l = c.lessons[n], last = n === c.lessons.length - 1;
    if (!st.rd[id + '-' + n]) { st.rd[id + '-' + n] = 1; save(); }
    render(head(c.title, '講義 ' + (n + 1) + ' / ' + c.lessons.length) +
      '<article class="sheet lesson"><h2>' + l.t + '</h2>' + fill(l.h != null ? l.h : lessonBody(l.b)) + '</article>' +
      '<div class="pager">' + (n > 0 ? '<button class="btn" id="prev">前へ</button>' : '') +
      (last ? '<button class="btn pri" id="next">確認テストへ</button>' : '<button class="btn pri" id="next">次へ</button>') + '</div>', 'learn', true);
    const pv = $('#prev'); if (pv) pv.addEventListener('click', () => location.replace('#lesson/' + id + '/' + (n - 1)));
    $('#next').addEventListener('click', function () {
      if (last) { pending = { title: c.title + ' 確認テスト', qs: choose(BANK[id], 10), chapter: id }; location.replace('#q'); }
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
      const q = qs[i]; record(q.id, ok); if (ok) okN++; else wrongs.push({ q: q.q, a: rightText, e: q.exp, ref: q });
      const lastQ = i === qs.length - 1;
      $('#judge').innerHTML = '<div class="judge' + (ok ? '' : ' ng') + '"><h3>' + (ok ? '正解' : '不正解') + '</h3>' +
        (ok ? '' : '<p><b>正しくは：</b>' + esc(rightText) + '</p>') + (q.exp ? '<p>' + esc(q.exp) + '</p>' : '') + '</div>' +
        '<button class="btn pri" id="nx" style="margin-top:12px">' + (lastQ ? (cfg.onEnd ? '次の工程へ' : '結果を見る') : '次の問題へ') + '</button>';
      const nx = $('#nx'); nx.addEventListener('click', () => { i++; if (i < qs.length) show(); else end(); });
      nx.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    function end() {
      pending = null;
      if (cfg.onEnd) { cfg.onEnd(okN, qs.length, wrongs, qs); return; }
      const n = qs.length, pass = okN / n >= PASS; let extra = '', stampNew = false;
      if (cfg.chapter) {
        const r = st.ch[cfg.chapter] || (st.ch[cfg.chapter] = { best: 0 });
        r.best = Math.max(r.best || 0, okN); if (pass && !r.cleared) { r.cleared = true; stampNew = true; } save();
        extra = pass ? '<p><span class="bigstamp">承認</span></p><p>' + (stampNew ? 'この章の承認印がつきました。' : '承認印は取得済みです。') + '</p>' : '<p>承認印まであと ' + (Math.ceil(n * PASS) - okN) + '問。講義を読み直して、もう一度。</p>';
      } else if (cfg.rank != null) {
        if (pass && st.rank < cfg.rank + 1) { st.rank = cfg.rank + 1; save(); }
        extra = pass ? '<p><span class="bigstamp">合格</span></p><p>' + RANKS[cfg.rank].n + '「' + RANKS[cfg.rank].t + '」に合格しました。</p>' : '<p>合格まであと ' + (Math.ceil(n * PASS) - okN) + '問。間違えた問題を復習して、もう一度。</p>';
      }
      if (cfg.sheet) { st.rs[cfg.sheet] = Math.max(st.rs[cfg.sheet] || 0, okN); save(); }
      if (cfg.course) { if (pass) { st.cx[cfg.course] = 1; save(); }
        extra = pass ? '<p><span class="bigstamp">修了</span></p><p>「' + COURSES.find(c => c.id === cfg.course).t + '」コースを修了しました。</p>' : '<p>修了まであと ' + (Math.ceil(n * PASS) - okN) + '問。章の確認テストで固めてから、もう一度。</p>'; }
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
  function dimQs(n) {
    const r = (a, b, st) => a + Math.floor(Math.random() * ((b - a) / st + 1)) * st, out = [], N = (q, ans, unit, exp) => ({ type: 'num', q: q, ans: ans, unit: unit, exp: exp });
    const gen = [
      function () { const a = r(2700, 7200, 300), b = r(2700, 7200, 300), c = r(1800, 6000, 300); return N('全体寸法 ' + (a + b + c) + '。3スパンのうち2つは ' + a + ' と ' + b + '。残りの1スパンは?', c, 'mm', (a + b + c) + '−' + a + '−' + b + '=' + c + '。'); },
      function () { const g = r(200, 600, 50), h1 = r(3000, 4200, 100), h2 = r(2800, 3800, 100); return N('1FL=GL+' + g + '、1階の階高 ' + h1 + '、2階の階高 ' + h2 + '。3FLは GL+いくつ?', g + h1 + h2, 'mm', g + '+' + h1 + '+' + h2 + '=' + (g + h1 + h2) + '。'); },
      function () { const s = r(2730, 6370, 910), t = r(120, 200, 10); return N('通り芯間 ' + s + '。両側の壁は厚さ ' + t + ' で芯振分け。壁の内法寸法(躯体面から躯体面)は?', s - t, 'mm', '両側で半分ずつ(' + t / 2 + '×2)引く。' + s + '−' + t + '=' + (s - t) + '。'); },
      function () { const f = r(3500, 7800, 100), k = r(30, 150, 10); return N('2FL=GL+' + f + '、床仕上げの厚さ ' + k + '。2階スラブ天端(2SL)は GL+いくつ?', f - k, 'mm', 'SL=FL−仕上げ厚。' + f + '−' + k + '=' + (f - k) + '。コンクリートを打つ高さはこちら。'); },
      function () { const a = r(455, 1820, 455), w = r(780, 2600, 130); return N('通り芯から窓の手前の端まで ' + a + '、窓の幅 ' + w + '。通り芯から窓の奥の端までは?', a + w, 'mm', a + '+' + w + '=' + (a + w) + '。追い出し寸法は足し算で確かめる。'); },
      function () { const k = r(170, 210, 5), n2 = r(13, 18, 1); return N('蹴上げ ' + k + '、段数 ' + n2 + '段の階段。階高はいくつ?', k * n2, 'mm', k + '×' + n2 + '=' + (k * n2) + '。階高と段数・蹴上げのつじつまは検図の定番。'); },
      function () { const d = [50, 75, 100, 150, 200][Math.floor(Math.random() * 5)], L = r(2000, 12000, 500) ; const h = L / d; return Number.isInteger(h) ? N('勾配 1/' + d + ' で ' + L + 'mm 流す。高低差は?', h, 'mm', L + '÷' + d + '=' + h + '。') : gen[0](); },
      function () { const H = r(3200, 4200, 100), D = r(600, 900, 50), c = r(2400, 2800, 100), a = H - D - c; return N('階高 ' + H + '、梁せい ' + D + '(梁天端=上階スラブ天端、床仕上げは無視)。天井高を ' + c + ' にすると、梁下から天井までの余裕は?(足りなければマイナス)', a, 'mm', H + '−' + D + '−' + c + '=' + a + '。' + (a < 200 ? 'ダクトや配管を通す余裕がほとんどない。' : 'この余裕に、ダクト・配管・照明・天井下地が入る。')); }
    ];
    for (let i = 0; i < n; i++) out.push(gen[Math.floor(Math.random() * gen.length)]()); return out;
  }
  function vDraft() {
    const sec = function (kind, title, sub) { const ts = DRAFT.filter(t => (t.kind || '') === kind);
      return '<h2 style="margin-top:18px">' + title + ' <span class="tag">' + ts.filter(t => st.df[t.id]).length + ' / ' + ts.length + '</span></h2><p class="sub">' + sub + '</p><div class="list" style="margin-top:8px">' +
        ts.map((t, i) => '<button class="item" data-go="board/' + t.id + '"><span class="no">' + (i + 1) + '</span><span class="body"><b>' + t.t + '</b></span><span class="state">' + (t.test ? '<span class="stars">' + (st.df[t.id] ? starStr(st.df[t.id]) : '') + '</span>' : '<span class="stamp' + (st.df[t.id] ? ' on' : '') + '">' + (st.df[t.id] ? '済' : '') + '</span>') + '</span></button>').join('') + '</div>'; };
    render('<div class="pagehead"><div><h1>引く</h1><p class="sub">線を選んで方眼に図面を引く。基本、修正指示への対応、お手本なしのテスト。</p></div></div>' +
      sec('', '製図板の基本', '線種の使い分けと作図の順序を、1つずつ。') + sec('fix', '修正指示どおりに直す', '描いてある図面を、赤入れの指示に合わせて直す。') + sec('test', '製図テスト', 'お手本なし。1回目の判定で合格すると★3つ。') +
      '<h2 style="margin-top:18px">ドリル</h2><div class="stack" style="margin-top:8px">' +
      '<button class="btn" id="dDim">寸法を追う<small>10問。通り芯・レベル・内法・階段・梁下の計算</small></button>' +
      '<button class="btn" id="dScale">尺度の換算<small>10問。数字を入力して答える</small></button>' +
      '<button class="btn" id="dLine">線の使い分け<small>10問。用途から線を選ぶ</small></button>' +
      '<button class="btn" id="dSym">記号の描き分け<small>10問。名前から正しい記号を選ぶ</small></button>' +
      '<button class="btn" id="dOrd">手順ならべ<small>作図・施工図・検図の順序</small></button></div>', 'draft');
    $('#dDim').addEventListener('click', () => startQuiz({ title: '寸法を追う', qs: dimQs(10) }));
    $('#dScale').addEventListener('click', () => startQuiz({ title: '尺度の換算', qs: scaleQs(10) }));
    $('#dLine').addEventListener('click', () => startQuiz({ title: '線の使い分け', qs: lineQs() }));
    $('#dSym').addEventListener('click', () => startQuiz({ title: '記号の描き分け', qs: choose(ALL.filter(q => q.type === 'pic'), 10) }));
    $('#dOrd').addEventListener('click', () => startQuiz({ title: '手順ならべ', qs: shuffle(ALL.filter(q => q.type === 'order')) }));
  }
  function vBoard(id) {
    const task = typeof id === 'object' ? id : DRAFT.find(t => t.id === id); if (!task) return vDraft();
    const group = task.onDone ? [task] : DRAFT.filter(t => (t.kind || '') === (task.kind || '')), idx = group.indexOf(task), gs = task.g || [9, 7];
    const W = gs[0], H = gs[1], CS = Math.floor(304 / (W - 1)), OX = 30, OY = 26, VW = OX + (W - 1) * CS + 16, VH = OY + (H - 1) * CS + 16;
    const TYPES = ['C', 'N', 'S', 'D', 'K'], CLS = { K: 'k', S: 's', D: 'm d', C: 'c', N: 'c2' }, nm = { K: '太い実線', S: '細い実線', D: '破線', C: '一点鎖線', N: '二点鎖線' };
    const PENS = [['C', '一点鎖線', 'C'], ['K', '太い実線', 'K'], ['S', '細い実線', 'S'], ['D', '破線', 'D'], ['N', '二点鎖線', 'C2'], ['X', '消しゴム', '']];
    const blank = () => ({ K: {}, S: {}, D: {}, C: {}, N: {} });
    const edges = function (x1, y1, x2, y2) { const r = []; if (y1 === y2) for (let x = Math.min(x1, x2); x < Math.max(x1, x2); x++) r.push('h' + x + ',' + y1); else for (let y = Math.min(y1, y2); y < Math.max(y1, y2); y++) r.push('v' + x1 + ',' + y); return r; };
    const expand = function (specs) { const m = blank(); specs.forEach(s => edges(s[1], s[2], s[3], s[4]).forEach(e => { m[s[0]][e] = 1; })); return m; };
    const given = expand(task.given), need = expand(task.need); let user = expand(task.init || []), pen = task.init ? 'X' : 'C', start = null, hint = false, solved = false, tries = 0, hintN = 0;
    const px = x => OX + x * CS, py = y => OY + y * CS;
    function paths(m, extra) {
      let s = '';
      TYPES.forEach(function (t) {
        let d = '';
        for (let y = 0; y < H; y++) { let a = -1; for (let x = 0; x <= W - 1; x++) { const on = x < W - 1 && m[t]['h' + x + ',' + y]; if (on && a < 0) a = x; if (!on && a >= 0) { d += 'M' + px(a) + ' ' + py(y) + 'H' + px(x); a = -1; } } }
        for (let x = 0; x < W; x++) { let a = -1; for (let y = 0; y <= H - 1; y++) { const on = y < H - 1 && m[t]['v' + x + ',' + y]; if (on && a < 0) a = y; if (!on && a >= 0) { d += 'M' + px(x) + ' ' + py(a) + 'V' + py(y); a = -1; } } }
        if (d) s += '<path class="' + CLS[t] + ' ' + extra + '" d="' + d + '"' + (t === 'C' || t === 'N' ? ' style="stroke-width:1.4"' : '') + '/>';
      });
      return s;
    }
    function svg() {
      let g = '';
      for (let x = 0; x < W; x++) g += '<text x="' + px(x) + '" y="13" class="mid sm gt">' + (x + 1) + '</text>';
      for (let y = 0; y < H; y++) g += '<text x="10" y="' + (py(y) + 3.5) + '" class="mid sm gt">' + 'ABCDEFGHIJKL'[y] + '</text>';
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) g += '<circle cx="' + px(x) + '" cy="' + py(y) + '" r="1.6" class="f" style="fill:var(--line)"/>';
      if (hint) { let d = ''; TYPES.forEach(t => Object.keys(need[t]).forEach(function (e) { const p = e.slice(1).split(','), x = +p[0], y = +p[1]; d += 'M' + px(x) + ' ' + py(y) + (e[0] === 'h' ? 'H' + px(x + 1) : 'V' + py(y + 1)); })); g += '<path d="' + d + '" style="stroke:var(--marker);stroke-width:9;stroke-linecap:round"/>'; }
      g += paths(given, '') + paths(user, 'bl');
      if (start) g += '<circle cx="' + px(start[0]) + '" cy="' + py(start[1]) + '" r="7" class="r" style="stroke-width:2.5"/>';
      return svgOf(g, '0 0 ' + VW + ' ' + VH);
    }
    function draw() { $('#bd').innerHTML = svg(); }
    render(head(task.t, '線を選び、始点と終点の格子点を順にタップ(縦か横)。青い線が自分で描いた線') +
      '<section class="sheet" style="margin-top:10px"><p>' + task.h + '</p></section>' +
      '<div class="pens">' + PENS.map(p => '<button class="pen" data-p="' + p[0] + '" aria-pressed="' + (p[0] === pen) + '"><svg class="sv" viewBox="0 0 64 12">' + (p[0] === 'X' ? '<path class="s r" d="M22 2L42 10M42 2L22 10"/>' : LNS[p[2]]) + '</svg>' + p[1] + '</button>').join('') + '</div>' +
      '<div class="board" id="bd"></div><div id="msg"></div>' +
      '<div class="stack" style="margin-top:10px"><button class="btn pri" id="chk">' + (task.onDone ? '上司に見せる(判定)' : '判定する') + '</button><div class="row">' + (task.test && !task.onDone ? '' : '<button class="btn ghost" id="hintB" style="text-align:center">' + (task.onDone ? '先輩に手本を見せてもらう' : 'お手本を重ねる') + '</button>') + '<button class="btn ghost" id="clr" style="text-align:center">' + (task.init ? 'はじめの状態に戻す' : '全部消す') + '</button></div></div>', 'draft', true);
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
    $('#clr').addEventListener('click', () => { user = expand(task.init || []); start = null; solved = false; $('#msg').innerHTML = ''; $('#chk').style.display = ''; draw(); });
    const hb = $('#hintB'); if (hb) hb.addEventListener('click', function () { hint = !hint; if (hint) hintN++; this.textContent = hint ? 'お手本を隠す' : (task.onDone ? '先輩に手本を見せてもらう' : 'お手本を重ねる'); draw(); });
    $('#chk').addEventListener('click', function () {
      const out = []; let wrongType = 0; const missE = {}, extraE = {}; tries++;
      TYPES.forEach(function (t) {
        Object.keys(need[t]).forEach(e => { if (!user[t][e]) (missE[e] = missE[e] || []).push(t); });
        Object.keys(user[t]).forEach(e => { if (!need[t][e]) (extraE[e] = extraE[e] || []).push(t); });
      });
      const mc = {}, xc = {};
      Object.keys(missE).forEach(function (e) { if (extraE[e]) { wrongType++; delete extraE[e]; } else missE[e].forEach(t => { mc[t] = (mc[t] || 0) + 1; }); });
      Object.keys(extraE).forEach(e => extraE[e].forEach(t => { xc[t] = (xc[t] || 0) + 1; }));
      if (wrongType) out.push('線の種類が違う所があります(' + wrongType + '区間)');
      Object.keys(mc).forEach(t => out.push(nm[t] + 'が足りません(' + mc[t] + '区間)'));
      Object.keys(xc).forEach(t => out.push(nm[t] + 'が余分です(' + xc[t] + '区間)'));
      if (out.length) { $('#msg').innerHTML = '<div class="msg ng"><b>まだ直す所があります' + (task.test ? '(判定 ' + tries + '回目)' : '') + '</b><ul>' + out.map(o => '<li>' + o + '</li>').join('') + '</ul></div>'; }
      else {
        const stars = tries === 1 ? 3 : (tries <= 3 ? 2 : 1); solved = true; touchDay(); if (!task.onDone) st.df[task.id] = task.test ? Math.max(st.df[task.id] || 0, stars) : 1; save(); const nx = group[idx + 1];
        $('#msg').innerHTML = '<div class="msg"><b class="mk">' + (task.test ? '合格 ' + starStr(stars) + '(判定 ' + tries + '回目)' : '正しく引けました') + '</b><p>' + task.ok + '</p></div>' +
          '<button class="btn pri" id="nxt" style="margin-top:10px">' + (task.onDone ? '次の工程へ' : nx ? '次の課題「' + nx.t + '」へ' : '「引く」の一覧に戻る') + '</button>';
        $('#nxt').addEventListener('click', () => { if (task.onDone) task.onDone(tries, hintN); else if (nx) location.replace('#board/' + nx.id); else back(); });
        $('#chk').style.display = 'none';
      }
      $('#msg').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  }

  /* ---------- 検図 ---------- */
  const starStr = n => '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n);
  function vKenzu() {
    const items = KENZU.map((k, i) => '<button class="item" data-go="kz/' + k.id + '"><span class="no">' + (i + 1) + '</span><span class="body"><b>' + k.t + '</b><span>' + k.lead + '</span></span><span class="state stars">' + (st.kz[k.id] != null ? starStr(st.kz[k.id]) : '') + '</span></button>').join('');
    const cmp = MODELS.map(m => '<button class="item" data-go="cmp/' + m.id + '"><span class="body"><b>' + m.name + '</b><span>設計図と施工図を見比べ、食い違いを指摘</span></span><span class="state stars">' + (st.cmp[m.id] != null ? starStr(st.cmp[m.id]) : '') + '</span></button>').join('');
    render('<div class="pagehead"><div><h1>検図</h1><p class="sub">図面の誤りを見抜く。指示の良し悪しを見分ける。</p></div></div>' +
      '<h2 style="margin-top:12px">赤ペン検図</h2><p class="sub">おかしいと思う所をタップ。正しい所を指摘すると減点。</p><div class="list" style="margin-top:8px">' + items + '</div>' +
      '<h2 style="margin-top:18px">照合チェック</h2><p class="sub">設計図(正)と施工図を照らし合わせる。開くたびに、誤りの場所が変わります。</p><div class="list" style="margin-top:8px">' + cmp + '</div>' +
      '<h2 style="margin-top:18px">修正指示</h2><div class="stack" style="margin-top:8px">' +
      '<button class="btn" id="sjFind">指示ミスを見抜く<small>10問。あいまいな指示の、どこが問題か</small></button>' +
      '<button class="btn" id="sjGive">よい修正指示を選ぶ<small>8問。伝わる赤入れ・伝わらない赤入れ</small></button></div>', 'kenzu');
    $('#sjGive').addEventListener('click', () => startQuiz({ title: 'よい修正指示を選ぶ', qs: shuffle(SHIJI_GIVE).slice(0, 8).map(r => ({ type: 'mc', q: r[0], opts: r.slice(1, 5), exp: r[5] })) }));
    $('#sjFind').addEventListener('click', () => startQuiz({ title: '指示ミスを見抜く', qs: shuffle(SHIJI_FIND).slice(0, 10).map(r => ({ type: 'mc', q: 'この指示の、いちばんの問題は?', fig: '<div class="memo">' + esc(r[0]) + '</div>', opts: r.slice(1, 5), exp: r[5] })) }));
  }
  function vCmp(id) {
    const m = MODELS.find(x => x.id === id); if (!m) return vKenzu();
    const g = Dwg.compare(m), keys = Object.keys(g.errs), limit = keys.length + 2, hit = [], vb = g.work.match(/viewBox="0 0 (\d+) (\d+)"/).slice(1).map(Number); let fin = false;
    const ring = (it, cls, dash) => '<circle cx="' + it.x.toFixed(1) + '" cy="' + it.y.toFixed(1) + '" r="' + it.r + '" class="' + cls + '" style="stroke-width:2.2' + (dash ? ';stroke-dasharray:5 4' : '') + '"/>';
    function paint() {
      const found = hit.filter(it => g.errs[it.k]).length, miss = hit.length - found; let o = '';
      hit.forEach(it => { o += ring(it, g.errs[it.k] ? 'r' : 'bl'); });
      if (fin) g.items.forEach(it => { if (g.errs[it.k] && hit.indexOf(it) < 0) o += ring(it, 'r', 1); });
      $('#kzs').innerHTML = g.work.replace('</svg>', o + '</svg>');
      $('#stat').innerHTML = fin ? '' : '見つけた食い違い <b class="num">' + found + ' / ' + keys.length + '</b>　指摘はあと <b class="num">' + (limit - hit.length) + '</b> 回';
      let li = hit.map(it => '<li class="' + (g.errs[it.k] ? 'err' : 'ok') + '"><b>' + (g.errs[it.k] ? '指摘どおり：' : '設計図どおり：') + it.t + '</b>' + (g.errs[it.k] ? '<br>' + g.errs[it.k] : '') + '</li>').join('');
      if (fin) {
        g.items.forEach(it => { if (g.errs[it.k] && hit.indexOf(it) < 0) li += '<li class="err"><b>見落とし：' + it.t + '</b><br>' + g.errs[it.k] + '</li>'; });
        const stars = found === keys.length ? (miss === 0 ? 3 : 2) : (found >= Math.ceil(keys.length * 0.5) ? 1 : 0);
        if (st.cmp[id] == null || stars > st.cmp[id]) st.cmp[id] = stars; touchDay(); save();
        $('#res').innerHTML = '<section class="sheet"><h2>照合結果 <span class="stars">' + starStr(stars) + '</span></h2><p>食い違い ' + keys.length + 'か所のうち <b>' + found + 'か所</b>を指摘' + (miss ? '。設計図どおりの所への指摘が ' + miss + '回' : '') + '。</p></section>' +
          '<div class="stack" style="margin-top:10px"><button class="btn pri" id="kr">別の誤りで、もう一度</button></div>';
        $('#kr').addEventListener('click', () => vCmp(id)); $('#end').style.display = 'none';
      }
      $('#finds').innerHTML = li;
    }
    render(head('照合：' + m.name, '上が設計図(正)。下の施工図で、設計図と違う所をタップ') +
      '<h3 style="margin-top:10px">設計図(正)</h3><div class="kz" style="margin-top:4px">' + g.design + '</div>' +
      '<h3 style="margin-top:14px">施工図(チェックする図)</h3><p id="stat" class="sub"></p><div class="kz" id="kzs" style="margin-top:4px"></div><div id="res"></div><ul class="finds" id="finds"></ul>' +
      '<button class="btn" id="end" style="margin-top:12px;text-align:center">照合を終えて答え合わせ</button>', 'kenzu', true);
    paint();
    $('#kzs').addEventListener('click', function (ev) {
      if (fin) return;
      const r = $('svg', this).getBoundingClientRect(), x = (ev.clientX - r.left) * vb[0] / r.width, y = (ev.clientY - r.top) * vb[1] / r.height; let best = null, bd = 1e9;
      g.items.forEach(function (it) { const d = Math.hypot(x - it.x, y - it.y); if (d <= it.r + 3 && d < bd) { bd = d; best = it; } });
      if (!best) { toast('符号・寸法・梁の位置をタップしてください'); return; }
      if (hit.indexOf(best) >= 0) { toast('すでに指摘済みです'); return; }
      hit.push(best); if (hit.filter(it => g.errs[it.k]).length === keys.length || hit.length >= limit) fin = true;
      paint(); (fin ? $('#res') : $('#finds')).scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    $('#end').addEventListener('click', () => { fin = true; paint(); $('#res').scrollIntoView({ block: 'start', behavior: 'smooth' }); });
  }
  /* ---------- 読む ---------- */
  function vRead() {
    const sets = MODELS.map(m => '<button class="item" data-go="rd/' + m.id + '"><span class="body"><b>' + m.name + '</b><span>' + Dwg.sheets(m).map(s => s[0]).join('・') + '</span></span></button>').join('');
    render('<div class="pagehead"><div><h1>読む</h1><p class="sub">本格的な図面を行き来して読み解く。図面から立体を思い描く。</p></div></div>' +
      '<h2 style="margin-top:12px">図面セットを読む</h2><p class="sub">伏図で符号を読み、リストで断面を引き、軸組図で高さを確かめる。問題は毎回変わります。</p><div class="list" style="margin-top:8px">' + sets + '</div>' +
      '<h2 style="margin-top:18px">詳細図・設備図・配置図を読む</h2><p class="sub">矩計図、平面詳細図、給排水、電気、配置図。1枚ずつ、凡例や表と行き来して読む。</p><div class="list" style="margin-top:8px">' + SHEETSETS.map(m => '<button class="item" data-go="rd/' + m.id + '"><span class="body"><b>' + m.name + '</b><span>' + m.sheets.map(s => s[0]).join('・') + '</span></span><span class="state">' + (st.rs && st.rs[m.id] ? '<span class="tag">最高 ' + st.rs[m.id] + '問</span>' : '') + '</span></button>').join('') + '</div>' +
      '<h2 style="margin-top:18px">図面から形を当てる</h2><div class="stack" style="margin-top:8px">' +
      '<button class="btn" data-so="three">三面図から立体を当てる<small>平面図・正面図・側面図 → 立体</small></button>' +
      '<button class="btn" data-so="view">立体から図を当てる<small>立体 → 平面図・正面図・側面図</small></button>' +
      '<button class="btn" data-so="section">断面を当てる<small>切断線で切ると、どんな断面図になるか</small></button>' +
      '<button class="btn" data-so="roof">屋根を当てる<small>屋根伏図 ⇔ 建物の形</small></button>' +
      '<button class="btn pri" data-so="mix">ミックス10問</button></div>', 'read');
    const tt = { three: '三面図から立体', view: '立体から図', section: '断面を当てる', roof: '屋根を当てる', mix: '形を当てる' };
    $$('[data-so]', view).forEach(b => b.addEventListener('click', () => startQuiz({ title: tt[b.dataset.so], qs: Solid[b.dataset.so](b.dataset.so === 'mix' ? 10 : 8) })));
  }
  function vSet(id) {
    const m = MODELS.find(x => x.id === id) || SHEETSETS.find(x => x.id === id); if (!m) return vRead();
    const fixed = !!m.qs, n = fixed ? Math.min(10, m.qs.length) : 10;
    render(head(m.name, '図面セット。タブで図面を切り替え、「拡大」で細部を見る') + '<section class="sheet flat" style="margin-top:8px"><p>' + m.note + '</p></section>' + Dwg.viewer(m, 0) +
      '<div class="stack" style="margin-top:14px"><button class="btn pri" id="rq">読解ドリル(' + n + '問)<small>' + (fixed ? '図面と表を行き来して答える。' + m.qs.length + '問から出題' : '伏図・軸組図・リストを行き来して答える') + '</small></button>' +
      (fixed ? '' : '<button class="btn" data-go="cmp/' + m.id + '">この建物で照合チェック</button>') + '</div>', 'read');
    $('#rq').addEventListener('click', () => startQuiz({ title: '読解：' + m.name, qs: Dwg.readQs(m, n), sheet: fixed ? m.id : null }));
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
    render(head('検図 ' + (idx + 1) + '：' + k.t, k.lead) + (k.inst ? '<section class="sheet flat" style="margin-top:8px"><h3>修正指示 △1</h3><ol class="inst">' + k.inst.map(t => '<li>' + t + '</li>').join('') + '</ol></section>' : '') +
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
    $('#reset').addEventListener('click', function () { if (confirm('案件の利益・職位・承認印・級・習得した問題の記録をすべて消します。元に戻せません。消しますか?')) { try { localStorage.removeItem(KEY); } catch (e) { /* 何もしない */ } load(); run = null; toast('記録を消しました'); go('home'); } });
  }

  /* ---------- 起動 ---------- */
  load(); build();
  $$('#nav button').forEach(b => b.addEventListener('click', () => go(b.dataset.go)));
  view.addEventListener('click', function (e) {
    const b = e.target.closest ? e.target.closest('[data-sh],[data-zoom]') : null; if (!b) return; const box = b.closest('.sheets');
    if (b.hasAttribute('data-zoom')) { box.classList.toggle('zoom'); b.setAttribute('aria-pressed', box.classList.contains('zoom')); return; }
    $$('[data-sh]', box).forEach(x => x.setAttribute('aria-pressed', x === b)); $$('.sh', box).forEach((x, i) => { x.hidden = i !== +b.dataset.sh; });
  });
  $('#docbtn').addEventListener('click', openDocs); $('#docx').addEventListener('click', closeDocs);
  $('#doctabs').addEventListener('click', function (e) {
    const b = e.target.closest ? e.target.closest('[data-d]') : null; if (!b) return;
    $$('#doctabs .chip').forEach(x => x.setAttribute('aria-pressed', x === b)); $$('#docbody > div').forEach(x => { x.hidden = x.dataset.d !== b.dataset.d; }); $('#docpane').scrollTop = 0;
  });
  if (location.search.indexOf('debug') >= 0) window.__zumen = { run: () => run, quiz: () => pending };   // 動作確認用
  window.addEventListener('hashchange', route);
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () { /* オフライン保存なしでも動く */ });
})();
