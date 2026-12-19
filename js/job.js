'use strict';
/* 仕事モード：機械・据付工事の設計会社の社員として、案件(仕様書と契約書)をこなし、部の利益を出す。
   Job.defs   … 案件の一覧
   Job.start  … 1回分の案件を作る(仕様・契約・図面・誤り・問題は毎回変わる)
   仕様書・契約書・客先名は、学習用の架空のもの */
const Job = (function () {
  const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)];
  const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  const f = v => +(+v).toFixed(1);
  const stl = s => (s ? ' style="' + s + '"' : '');
  const ln = (x1, y1, x2, y2, c, s) => '<path class="' + (c || 's') + '"' + stl(s) + ' d="M' + f(x1) + ' ' + f(y1) + 'L' + f(x2) + ' ' + f(y2) + '"/>';
  const pa = (d, c, s) => '<path class="' + (c || 's') + '"' + stl(s) + ' d="' + d + '"/>';
  const rc = (x, y, w, h, c, s) => '<rect class="' + (c || 's') + '"' + stl(s) + ' x="' + f(x) + '" y="' + f(y) + '" width="' + f(Math.max(0, w)) + '" height="' + f(Math.max(0, h)) + '"/>';
  const ci = (x, y, r, c, s) => '<circle class="' + (c || 's') + '"' + stl(s) + ' cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(r) + '"/>';
  const tx = (x, y, t, c, rot, s) => '<text x="' + f(x) + '" y="' + f(y) + '" class="' + (c == null ? 'sm' : c) + '"' + stl(s) + (rot ? ' transform="rotate(' + rot + ' ' + f(x) + ' ' + f(y) + ')"' : '') + '>' + t + '</text>';
  const dot = (x, y) => ci(x, y, 1.5, 'f');
  const dh = (x1, x2, y, t) => ln(x1, y, x2, y) + dot(x1, y) + dot(x2, y) + tx((x1 + x2) / 2, y - 3, t, 'sm mid');
  const dvt = (x, y1, y2, t, ty, right) => ln(x, y1, x, y2) + dot(x, y1) + dot(x, y2) + tx(x + (right ? 10 : -3), ty == null ? (y1 + y2) / 2 : ty, t, 'sm mid', -90);
  const bal = (x, y, t) => ci(x, y, 8, 's w') + tx(x, y + 3, t, 'sm mid');
  const THIN = 'stroke-width:.7', T1 = 'stroke-width:1', SIL = 'stroke-width:1.1;fill:none';

  /* ── 機器の種類 ── */
  const KINDS = {
    pump: { n: '渦巻ポンプ', p: 'P', u: [200, 300], Lc: [4, 6], Wc: [2], H: [150, 200, 300], a: ['吸込口', ['65A', '80A', '100A', '125A']], b: ['吐出口', ['50A', '65A', '80A', '100A']], mass: [320, 480, 650, 900], anc: ['M16', 'M20'] },
    tank: { n: '空気槽', p: 'T', u: [300, 400, 500], Lc: [4], Wc: [4], H: [150, 200, 300], a: ['入口 N1', ['40A', '50A', '65A', '80A']], b: ['出口 N2', ['25A', '40A', '50A', '65A']], mass: [600, 900, 1400, 2200], anc: ['M20', 'M24'] },
    fan: { n: '送風機', p: 'F', u: [300, 400], Lc: [4, 6], Wc: [4], H: [150, 200, 300], a: ['吸込口', ['φ300', 'φ400', 'φ500', 'φ630']], b: ['吐出口', ['300×250', '400×300', '500×400', '630×450']], mass: [250, 400, 700, 1100], anc: ['M16', 'M20'] },
    panel: { n: '制御盤', p: 'CP', u: [200, 300], Lc: [4, 6], Wc: [2], H: [100, 150], a: ['ケーブル引込', ['下部', '上部']], b: ['扉', ['前面 両開き', '前面 片開き']], mass: [180, 260, 350, 500], anc: ['M12', 'M16'] }
  };
  const SCALES = ['1:10', '1:20', '1:25', '1:50'];

  /* 仕様を1つ作る。寸法は「1マス＝u mm」の格子に乗るように決める(製図板でそのまま引けるように) */
  function mkSpec(kind, no) {
    const K = KINDS[kind], u = pick(K.u), Lc = pick(K.Lc), Wc = pick(K.Wc);
    const pxc = Lc === 6 ? 5 : pick([4, 5]), pyc = pick([4, 5]), mc = pick([2, 3]), n = Lc === 6 ? 6 : 4;
    const L = Lc * u, W = Wc * u;
    return { kind: kind, kn: K.n, tag: K.p + '-' + no, dwgNo: 'M-' + no, u: u, Lc: Lc, Wc: Wc, pxc: pxc, pyc: pyc, mc: mc,
      L: L, W: W, H: pick(K.H), n: n, P: n === 4 ? L - u : (L - u) / 2, Q: W - u,
      ancD: pick(K.anc), ancL: pick([300, 400, 500]), grout: pick([30, 40, 50]), fc: pick([21, 24]), acc: pick(['0.1', '0.2']), mass: pick(K.mass),
      posX: pxc * u, posY: pyc * u, mnt: mc * u, cA: K.a, cB: K.b, cAv: pick(K.a[1]), cBv: pick(K.b[1]),
      scale: u <= 300 ? '1:10' : '1:20', proj: '第三角法' };
  }

  /* ── 図面の項目(仕様書の項番つき) ── */
  const NAME = { L: '基礎の長さ', W: '基礎の幅', H: '基礎の高さ', P: 'アンカーピッチ(長手)', Q: 'アンカーピッチ(短手)', anc: 'アンカーボルトの仕様', grout: 'グラウトの厚さ', fc: '基礎コンクリートの強度', acc: '据付精度',
    cA: '', cB: '', mnt: '保守スペースの寸法', posX: 'X1からの配置寸法', posY: 'Y1からの配置寸法', tag: '機器番号', scale: '尺度', proj: '投影法', dwgNo: '図番',
    ctr: '中心線の線の種類', hid: 'アンカーボルト埋込み部の線', out: '基礎の外形線の太さ', mln: '保守スペースの線の種類' };
  const REF = { L: '4.1', W: '4.1', H: '4.1', P: '4.4', Q: '4.4', anc: '4.3', grout: '4.5', fc: '4.2', acc: '6.1', cA: '3.3', cB: '3.4', mnt: '5.2', posX: '5.1', posY: '5.1', tag: '3.1', scale: '2.1', proj: '2.2', dwgNo: '2.3' };
  const WHY = { L: '基礎の大きさは、建築・土木の側へ渡す寸法。違えば基礎を造り直すことになる。', W: '基礎の大きさは、建築・土木の側へ渡す寸法。違えば基礎を造り直すことになる。', H: '基礎の高さで、配管をつなぐ高さが決まる。',
    P: 'アンカーピッチは、機器のベースの孔と合わなければ据え付けられない。', Q: 'アンカーピッチは、機器のベースの孔と合わなければ据え付けられない。', anc: '径・長さ・本数が違えば、強度と箱抜きの寸法が変わる。',
    grout: 'グラウトの厚さは、据付レベルの調整代。', fc: 'コンクリートの強度は、基礎の設計の前提。', acc: '据付精度は、据付検査の合否の基準。', cA: '接続の指定は、配管・電気の側との取合い。違えば現地でつながらない。', cB: '接続の指定は、配管・電気の側との取合い。違えば現地でつながらない。',
    mnt: '保守スペースが足りないと、分解や点検ができない。', posX: '配置寸法は、現地の墨出しの元になる。', posY: '配置寸法は、現地の墨出しの元になる。', tag: '流用した図面の、機器番号の直し忘れに多い誤り。',
    scale: '表題欄は、客先の図面管理の入口。仕様書の指定どおりにする。', proj: '投影法が違うと、図の並びの読み方が逆になる。', dwgNo: '図番は、客先の図面管理の番号。仕様書の指定どおりにする。' };
  const other = (v, list) => pick(list.filter(x => x !== v));
  const bump = (v, steps) => { let w; do { w = v + pick(steps); } while (w <= 0 || w === v); return w; };
  const val = {   // 図面に書く文字
    L: d => d.L, W: d => d.W, H: d => d.H, P: d => d.P, Q: d => d.Q, anc: d => d.ancD + '×' + d.ancL + 'L ' + d.n + '本', grout: d => 't=' + d.grout, fc: d => 'Fc=' + d.fc, acc: d => d.acc + 'mm/m',
    cA: d => d.cAv, cB: d => d.cBv, mnt: d => d.mnt, posX: d => d.posX, posY: d => d.posY, tag: d => d.tag, scale: d => d.scale, proj: d => d.proj, dwgNo: d => d.dwgNo };
  const MUT = {   // 誤りの入れ方
    L: d => { d.L = bump(d.L, [-200, -100, 100, 200]); }, W: d => { d.W = bump(d.W, [-200, -100, 100, 200]); }, H: (d, sp) => { d.H = other(sp.H, [100, 150, 200, 250, 300]); },
    P: d => { d.P = bump(d.P, [-100, -50, 50, 100]); }, Q: d => { d.Q = bump(d.Q, [-100, -50, 50, 100]); },
    anc: (d, sp) => { const k = rnd(3); if (k === 0) d.ancD = other(sp.ancD, ['M12', 'M16', 'M20', 'M24']); else if (k === 1) d.ancL = other(sp.ancL, [300, 400, 500, 600]); else d.n = sp.n === 4 ? 6 : 4; },
    grout: (d, sp) => { d.grout = other(sp.grout, [20, 30, 40, 50]); }, fc: (d, sp) => { d.fc = other(sp.fc, [18, 21, 24, 27]); }, acc: (d, sp) => { d.acc = other(sp.acc, ['0.1', '0.2', '0.5', '1.0']); },
    cA: (d, sp) => { d.cAv = other(sp.cAv, sp.cA[1]); }, cB: (d, sp) => { d.cBv = other(sp.cBv, sp.cB[1]); }, mnt: (d, sp) => { d.mnt = bump(d.mnt, [-sp.u, sp.u]); },
    posX: (d, sp) => { d.posX = bump(d.posX, [-sp.u, sp.u / 2, sp.u]); }, posY: (d, sp) => { d.posY = bump(d.posY, sp.pyc === 5 ? [-sp.u, -sp.u / 2] : [-sp.u / 2, sp.u / 2, sp.u]); },
    tag: (d, sp) => { const m = sp.tag.split('-'); d.tag = m[0] + '-' + (+m[1] + pick([1, 2, 10, -1])); }, scale: (d, sp) => { d.scale = other(sp.scale, SCALES); }, proj: d => { d.proj = '第一角法'; },
    dwgNo: (d, sp) => { const m = sp.dwgNo.split('-'); d.dwgNo = m[0] + '-' + (+m[1] + pick([1, 10, -1])); } };
  const RULES = {   // 製図のきまりの誤り → タップする項目
    rc: ['ctr', '中心線が実線で引いてある。中心線は細い一点鎖線。実線だと、外形と見分けられない。'],
    rh: ['hid', '基礎の中にかくれるアンカーボルトが、実線で引いてある。見えない部分は破線(かくれ線)で引く。'],
    rk: ['out', '基礎の外形が細い線で引いてある。見える外形は太い実線。線の太さで、形と寸法線を見分ける。'],
    rm: ['mln', '保守スペースが実線で引いてある。物のない空間は、二点鎖線(想像線)で示す。仕様書 5.2 にも指定がある。'],
    wmiss: ['W', '基礎の幅の寸法が入っていない。長さだけでは基礎を造れない。寸法の抜けは、検図で必ず見る。'] };

  /* ── 機器の形(平面・正面) ── */
  function silPlan(kind, cx, cy, hl, hw) {
    let o = '', a, b;
    if (kind === 'pump') {
      const bw = hw * 0.62, r = Math.min(bw * 0.85, hl * 0.36), px = cx - hl * 0.5;
      o += rc(cx - hl + 6, cy - bw, 2 * hl - 12, 2 * bw, 's', SIL) + rc(cx, cy - bw * 0.72, hl * 0.85, bw * 1.44, 's', SIL) + ci(px, cy, r, 's', SIL) + ci(px, cy, r * 0.42, 's', SIL);
      o += rc(px + r, cy - 2.5, cx - px - r, 5, 's', SIL) + rc(cx - hl + 7, cy - r * 0.5, px - r - (cx - hl + 7), r, 's', SIL);
      a = [cx - hl + 9, cy - r * 0.5]; b = [px + 2, cy - r * 0.42];
    } else if (kind === 'tank') {
      const R = Math.min(hl, hw) - 7, k = 0.707;
      o += ci(cx, cy, R, 's', SIL) + ci(cx, cy, R - 3, 's', 'stroke-width:.6;fill:none');
      [[1, a = [cx + R * k + 5, cy - R * k - 5]], [-1, b = [cx - R * k - 5, cy - R * k - 5]]].forEach(function (q) {
        o += ln(cx + q[0] * R * k, cy - R * k, q[1][0], q[1][1], 's', 'stroke-width:3') + ln(q[1][0] - 3 * q[0], q[1][1] - 3, q[1][0] + 3 * q[0], q[1][1] + 3, 's', 'stroke-width:1.4');
      });
    } else if (kind === 'fan') {
      const x0 = cx - hl + 8, w = hl * 1.05, r = Math.min(w / 2, hw - 8) - 5, fx = x0 + w / 2;
      o += rc(x0, cy - hw + 8, w, 2 * hw - 16, 's', SIL) + ci(fx, cy, r, 's', SIL) + ci(fx, cy, r * 0.45, 's', 'stroke-width:.8;fill:none;stroke-dasharray:3 2');
      o += rc(cx + hl * 0.3, cy - hw * 0.34, hl * 0.55, hw * 0.68, 's', SIL) + rc(x0 + w, cy - 2.5, cx + hl * 0.3 - x0 - w, 5, 's', SIL) + ln(x0 + 4, cy - hw + 8, x0 + w * 0.55, cy - hw + 8, 's', 'stroke-width:3');
      a = [fx, cy - r * 0.45]; b = [x0 + 6, cy - hw + 8];
    } else {
      o += rc(cx - hl + 5, cy - hw + 5, 2 * hl - 10, 2 * hw - 10, 's', SIL) + ln(cx, cy + hw - 5, cx, cy + hw - 11, 's', T1) + ln(cx - hl + 5, cy + hw - 8, cx + hl - 5, cy + hw - 8, 's', THIN);
      o += rc(cx - hl + 10, cy - hw + 9, 12, 7, 's', 'stroke-width:.8;fill:none;stroke-dasharray:3 2');
      a = [cx - hl + 16, cy - hw + 9]; b = [cx + hl * 0.5, cy + hw - 8];
    }
    return { o: o, a: a, b: b };
  }
  function silElev(kind, cx, y0, hl, hw) {
    let o = '';
    if (kind === 'pump') {
      const px = cx - hl * 0.5, r = Math.min(15, hl * 0.34);
      o += rc(cx, y0 - 30, hl * 0.85, 30, 's', SIL) + ci(px, y0 - r - 2, r, 's', SIL) + rc(px - 4, y0 - 2 * r - 11, 8, 9, 's', SIL) + ln(px - 7, y0 - 2 * r - 11, px + 7, y0 - 2 * r - 11, 's', 'stroke-width:1.6') + rc(px + r, y0 - r - 4.5, cx - px - r, 5, 's', SIL);
    } else if (kind === 'tank') {
      const R = Math.min(hl, hw) - 7;
      o += pa('M' + f(cx - R) + ' ' + f(y0 - 6) + 'V' + f(y0 - 44) + 'Q' + f(cx) + ' ' + f(y0 - 62) + ' ' + f(cx + R) + ' ' + f(y0 - 44) + 'V' + f(y0 - 6) + 'Q' + f(cx) + ' ' + f(y0 + 4) + ' ' + f(cx - R) + ' ' + f(y0 - 6), 's', SIL);
      o += ln(cx - R * 0.8, y0 - 4, cx - R * 0.8, y0, 's', 'stroke-width:2') + ln(cx + R * 0.8, y0 - 4, cx + R * 0.8, y0, 's', 'stroke-width:2') + ln(cx + R, y0 - 34, cx + R + 8, y0 - 34, 's', 'stroke-width:3') + ln(cx - R, y0 - 20, cx - R - 8, y0 - 20, 's', 'stroke-width:3');
    } else if (kind === 'fan') {
      const fx = cx - hl * 0.4, r = Math.min(22, hl * 0.5);
      o += ci(fx, y0 - r - 2, r, 's', SIL) + ci(fx, y0 - r - 2, r * 0.4, 's', SIL) + rc(fx - r, y0 - 2 * r - 14, r * 0.9, 13, 's', SIL) + rc(cx + hl * 0.3, y0 - 22, hl * 0.55, 22, 's', SIL) + rc(fx + r, y0 - r - 4.5, cx + hl * 0.3 - fx - r, 5, 's', SIL);
    } else {
      o += rc(cx - hl + 5, y0 - 54, 2 * hl - 10, 54, 's', SIL) + ln(cx, y0 - 54, cx, y0, 's', THIN) + ln(cx - 5, y0 - 30, cx - 5, y0 - 22, 's', 'stroke-width:1.6') + ln(cx + 5, y0 - 30, cx + 5, y0 - 22, 's', 'stroke-width:1.6');
    }
    return o;
  }

  /* ── 据付図を描く。sp＝仕様、d＝図面に描かれた値(誤りを含む)、rules＝製図のきまりの誤り ── */
  function sheet(sp, d, rules, by, con) {
    const s = 26 / sp.u, X1 = 34, Y1 = 238, FL = 372;
    const cx = X1 + d.posX * s, cy = Y1 - d.posY * s, hl = d.L * s / 2, hw = d.W * s / 2, top = cy - hw, bot = cy + hw, lf = cx - hl, rt = cx + hl, mr = rt + d.mnt * s;
    const items = [], hot = (k, x, y, r, w, h) => items.push({ k: k, x: f(x), y: f(y), r: r || 14, w: w, h: h, t: NAME[k] || (k === 'cA' ? sp.cA[0] : sp.cB[0]) + 'の指定' });
    let o = rc(6, 6, 388, 548, 'm', 'fill:#fff');
    // 通り芯
    o += ln(X1, 27, X1, 256, 'c', T1) + bal(X1, 18, 'X1') + ln(12, Y1, 367, Y1, 'c', T1) + bal(376, Y1, 'Y1') + tx(384, 22, '平面図', 'end');
    // 保守スペース・中心線・機器・基礎
    o += pa('M' + f(rt) + ' ' + f(top) + 'H' + f(mr) + 'V' + f(bot) + 'H' + f(rt), rules.rm ? 's' : 'c2', 'stroke-width:1.2;fill:none') + tx((rt + mr) / 2, top - 4, '保守スペース', 'sm mid');
    const cl = rules.rc ? 's' : 'c';
    o += ln(15, cy, rt + 9, cy, cl, T1) + ln(cx, top - 9, cx, 254, cl, T1);
    const m = silPlan(sp.kind, cx, cy, hl, hw); o += m.o;
    o += rc(lf, top, 2 * hl, 2 * hw, rules.rk ? 's' : 'm', (rules.rk ? 'stroke-width:1' : 'stroke-width:2.6') + ';fill:none');
    hot('mln', mr, cy, 12); hot('out', cx - hl / 2, bot, 11); hot('ctr', cx, cy, 12);
    // アンカーボルト
    const span = (sp.n === 4 ? d.P : 2 * d.P) * s, xs = d.n === 4 ? [-span / 2, span / 2] : [-span / 2, 0, span / 2], qy = d.Q * s / 2;
    xs.forEach(x => [-qy, qy].forEach(y => { o += ci(cx + x, cy + y, 2.6, 's w', T1) + pa('M' + f(cx + x - 4.5) + ' ' + f(cy + y) + 'h9M' + f(cx + x) + ' ' + f(cy + y - 4.5) + 'v9', 's', THIN); }));
    // 寸法
    [lf, rt, mr].forEach(x => { o += ln(x, bot + 3, x, bot + 17, 's', THIN); });
    o += dh(lf, rt, bot + 14, d.L) + dh(rt, mr, bot + 14, d.mnt) + dh(X1, cx, 250, d.posX) + dvt(20, cy, Y1, d.posY);
    hot('L', cx, bot + 10); hot('mnt', (rt + mr) / 2, bot + 10); hot('posX', (X1 + cx) / 2, 246); hot('posY', 18, (cy + Y1) / 2);
    if (!rules.wmiss) o += ln(lf - 3, top, lf - 17, top, 's', THIN) + ln(lf - 3, bot, lf - 17, bot, 's', THIN) + dvt(lf - 14, top, bot, d.W, cy - hw / 2);
    hot('W', lf - 16, cy - hw / 2);
    const py = top - 12, qx = rt + 13;
    o += ln(cx + xs[0], cy - qy - 5, cx + xs[0], py - 3, 's', THIN) + ln(cx + xs[1], cy - qy - 5, cx + xs[1], py - 3, 's', THIN) + dh(cx + xs[0], cx + xs[1], py, d.P);
    o += ln(cx + xs[xs.length - 1] + 5, cy - qy, qx + 3, cy - qy, 's', THIN) + ln(cx + xs[xs.length - 1] + 5, cy + qy, qx + 3, cy + qy, 's', THIN) + dvt(qx, cy - qy, cy + qy, d.Q, cy, true);
    hot('P', cx + (xs[0] + xs[1]) / 2, py - 4, 12); hot('Q', qx + 6, cy, 12);
    // 接続の引出線・機器番号
    const ly = top - 28, two = m.a[0] <= m.b[0] ? [['cA', m.a], ['cB', m.b]] : [['cB', m.b], ['cA', m.a]], lab = k => (k === 'cA' ? sp.cA[0] + ' ' + d.cAv : sp.cB[0] + ' ' + d.cBv);
    o += ln(two[0][1][0], two[0][1][1], cx - 30, ly + 3, 's', THIN) + ci(two[0][1][0], two[0][1][1], 1.2, 'f') + tx(cx - 6, ly, lab(two[0][0]), 'sm end');
    o += ln(two[1][1][0], two[1][1][1], cx + 30, ly + 3, 's', THIN) + ci(two[1][1][0], two[1][1][1], 1.2, 'f') + tx(cx + 8, ly, lab(two[1][0]), 'sm');
    hot(two[0][0], cx - 34, ly - 3, 13); hot(two[1][0], cx + 38, ly - 3, 13);
    o += tx(rt + 4, top - 16, d.tag, '', 0, 'font-weight:900'); hot('tag', rt + 18, top - 19, 11);
    // 正面図
    const Hh = Math.max(12, d.H * s), ft = FL - Hh, y0 = ft - 8;
    o += tx(384, 274, '正面図', 'end') + ln(40, FL, 366, FL, 'm') + tx(44, FL - 4, '▽FL');
    for (let x = 48; x < 362; x += 18) o += pa('M' + x + ' ' + (FL + 2) + 'l-4 6m7 -6l-4 6', 's', THIN);
    o += ln(cx, y0 - 66, cx, FL + 9, 'c', T1) + silElev(sp.kind, cx, y0, hl, hw);
    o += rc(lf, ft, 2 * hl, Hh, rules.rk ? 's' : 'm', (rules.rk ? 'stroke-width:1' : 'stroke-width:2.2') + ';fill:none') + rc(lf + 5, ft - 4, 2 * hl - 10, 4, 's', 'fill:#D5DCE2;' + THIN) + rc(lf + 3, ft - 8, 2 * hl - 6, 4, 's', 'fill:#fff;' + T1);
    xs.forEach(function (x) { o += ln(cx + x, ft - 13, cx + x, ft - 8, 's', T1) + rc(cx + x - 2.5, ft - 11, 5, 3, 's w', THIN) + ln(cx + x, ft, cx + x, ft + Math.min(Hh - 3, Math.max(9, d.ancL * s)), 's', rules.rh ? T1 : 'stroke-width:1;stroke-dasharray:3.5 2.5'); });
    o += ln(rt + 2, ft, rt + 17, ft, 's', THIN) + dvt(rt + 14, ft, FL, d.H) + ln(rt - 8, ft - 2, rt + 24, ft - 14, 's', THIN) + ci(rt - 8, ft - 2, 1.2, 'f') + tx(rt + 26, ft - 11, 'グラウト t=' + d.grout);
    hot('H', rt + 12, (ft + FL) / 2, 12); hot('grout', rt + 56, ft - 14, 13); hot('hid', cx + xs[0], ft + Hh / 2, 10);
    // 注記
    o += tx(16, 400, '注記', '');
    [['anc', '1. アンカーボルト ' + d.ancD + '×' + d.ancL + 'L ' + d.n + '本(SS400)。箱抜き 100角', 230], ['fc', '2. 基礎コンクリート Fc=' + d.fc + 'N/mm²', 150], ['acc', '3. 据付精度：水平度 ' + d.acc + 'mm/m以内', 160], [null, '4. 寸法の単位は mm。保守スペースは二点鎖線で示す']]
      .forEach(function (a, i) { o += tx(22, 416 + i * 15, a[1]); if (a[0]) hot(a[0], 22 + a[2] / 2, 413 + i * 15, 0, a[2], 14); });
    // 表題欄
    const ty = 470, rh = 19.5, cell = (x, r, lw, w, k, v, cls) => rc(x, ty + r * rh, lw, rh, 's', 'fill:#EEF2F5;' + THIN) + rc(x + lw, ty + r * rh, w - lw, rh, 's', 'fill:#fff;' + THIN) + tx(x + lw / 2, ty + r * rh + 13, k, 'sm mid gt') + tx(x + lw + 5, ty + r * rh + 13.5, v, cls == null ? '' : cls);
    o += cell(16, 0, 36, 160, '客先', con.c) + cell(176, 0, 32, 208, '件名', con.w, 'sm') + cell(16, 1, 36, 368, '図名', sp.tag + ' ' + sp.kn + ' 据付図');
    o += cell(16, 2, 36, 96, '図番', d.dwgNo) + cell(112, 2, 32, 56, '改訂', '0') + cell(168, 2, 32, 76, '尺度', d.scale) + cell(244, 2, 40, 140, '投影法', d.proj, 'sm');
    o += cell(16, 3, 36, 96, '設計', by, 'sm') + cell(112, 3, 32, 92, '検図', '', 'sm') + cell(204, 3, 32, 86, '承認', '', 'sm') + cell(290, 3, 32, 94, '単位', 'mm');
    const sy = ty + 2.5 * rh, third = d.proj === '第三角法', cxs = third ? 346 : 366, tz = third ? 356 : 340;
    o += ci(cxs, sy, 4.6, 's', THIN) + ci(cxs, sy, 2.2, 's', THIN) + pa('M' + tz + ' ' + f(sy - 2.2) + 'L' + (tz + 12) + ' ' + f(sy - 4.6) + 'V' + f(sy + 4.6) + 'L' + tz + ' ' + f(sy + 2.2) + 'Z', 's', THIN + ';fill:none');
    o += rc(16, ty, 368, 4 * rh, 'm', 'stroke-width:1.6;fill:none');
    hot('dwgNo', 82, sy, 0, 60, 19); hot('scale', 222, sy, 0, 44, 19); hot('proj', 334, sy, 0, 100, 19);
    return { svg: svgOf(o, '0 0 400 560'), items: items };
  }

  /* ── レビュー用の図面(誤り入り)を作る ── */
  const FKEYS = ['L', 'W', 'H', 'P', 'Q', 'anc', 'grout', 'fc', 'acc', 'cA', 'cB', 'mnt', 'posX', 'posY', 'tag', 'scale', 'proj', 'dwgNo'];
  function mkReview(sp, con, nField, nRule, by, prefer) {
    const d = Object.assign({}, sp), errs = {}, rules = {};
    shuf(Object.keys(RULES)).slice(0, nRule).forEach(function (r) { rules[r] = 1; errs[RULES[r][0]] = RULES[r][1]; });
    let pool = shuf(FKEYS.filter(k => !(rules.wmiss && k === 'W')));
    if (prefer) pool = prefer.filter(k => pool.indexOf(k) >= 0).concat(pool.filter(k => prefer.indexOf(k) < 0));
    pool.slice(0, nField).forEach(function (k) {
      MUT[k](d, sp);
      errs[k] = '仕様書 ' + REF[k] + ' は「' + val[k](sp) + '」。図面は「' + val[k](d) + '」。' + WHY[k];
    });
    const sh = sheet(sp, d, rules, by, con);
    return { svg: sh.svg, items: sh.items, errs: errs };
  }

  /* ── 製図板の課題(仕様書の数字から、位置と大きさを起こす) ── */
  function board(sp) {
    const cx = 1 + sp.pxc, cy = 8 - sp.pyc, hl = sp.Lc / 2, hw = sp.Wc / 2, r = cx + hl + sp.mc;
    return { id: 'job', t: '製図：' + sp.tag + ' の基礎配置', g: [13, 10], test: true,
      h: '<b>1マス＝' + sp.u + 'mm</b>。左の縦の一点鎖線が通り芯X1、下の横の一点鎖線がY1。仕様書の「4 基礎」「5 配置」の数字を読んで、次の3つを引く。<ol class="inst"><li>機器の中心線(一点鎖線)。縦・横とも、基礎の外へ1マスずつ延ばす</li><li>基礎の外形(太い実線)</li><li>保守スペース(二点鎖線)。基礎と重なる辺は引かない</li></ol>',
      ok: '位置・大きさ・線の種類が、仕様書どおりです。これを清書して、据付図にします。',
      given: [['C', 1, 0, 1, 9], ['C', 0, 8, 12, 8]],
      need: [['C', cx - hl - 1, cy, cx + hl + 1, cy], ['C', cx, cy - hw - 1, cx, cy + hw + 1], ['K', cx - hl, cy - hw, cx + hl, cy - hw], ['K', cx - hl, cy + hw, cx + hl, cy + hw], ['K', cx - hl, cy - hw, cx - hl, cy + hw], ['K', cx + hl, cy - hw, cx + hl, cy + hw],
        ['N', cx + hl, cy - hw, r, cy - hw], ['N', cx + hl, cy + hw, r, cy + hw], ['N', r, cy - hw, r, cy + hw]] };
  }

  /* ── 仕様書・契約書 ── */
  function specDoc(sp, con, sub) {
    const sec = t => '<tr><th colspan="3" class="sec">' + t + '</th></tr>', row = (n, k, v) => '<tr><td class="no">' + n + '</td><td class="k">' + k + '</td><td>' + v + '</td></tr>';
    return '<p class="dochead">機器据付設計 仕様書' + (sub ? '(別紙：' + sp.tag + ')' : '') + '<br><small>' + con.c + '　' + con.w + '</small></p><table class="t doc">' +
      sec('1 一般') + row('1.1', '対象', sp.tag + ' ' + sp.kn + ' 1台') + row('1.2', '設計範囲', '据付図(機器配置、基礎、アンカーボルト)。<b>配管図・電気配線図は範囲外</b>') + row('1.3', '適用規格', 'JIS B 0001(機械製図)、JIS Z 8310(製図総則)') +
      sec('2 図面') + row('2.1', '尺度', sp.scale) + row('2.2', '投影法', sp.proj) + row('2.3', '図番・用紙', sp.dwgNo + '、A3') + row('2.4', '単位', 'mm') + row('2.5', '提出', '承認図(PDF)。承認後、完成図(PDF・DXF)') +
      sec('3 機器') + row('3.1', '機器番号', sp.tag + '(' + sp.kn + ')') + row('3.2', '質量', sp.mass + 'kg') + row('3.3', sp.cA[0], sp.cAv) + row('3.4', sp.cB[0], sp.cBv) +
      sec('4 基礎・アンカーボルト') + row('4.1', '基礎寸法', '長さ ' + sp.L + ' × 幅 ' + sp.W + ' × 高さ ' + sp.H + '(FLから)') + row('4.2', 'コンクリート', 'Fc=' + sp.fc + 'N/mm²') + row('4.3', 'アンカーボルト', sp.ancD + '×' + sp.ancL + 'L ' + sp.n + '本(SS400)') +
      row('4.4', 'アンカーピッチ', '長手 ' + sp.P + (sp.n === 6 ? '(となり合うボルトの間)' : '') + ' × 短手 ' + sp.Q) + row('4.5', 'グラウト', '無収縮モルタル t=' + sp.grout) +
      sec('5 配置') + row('5.1', '機器の中心', '通り芯X1から ' + sp.posX + '、通り芯Y1から ' + sp.posY) + row('5.2', '保守スペース', '基礎の右側(X1の反対側)に ' + sp.mnt + '。基礎と同じ幅。二点鎖線で図示する') +
      sec('6 据付精度') + row('6.1', '水平度', sp.acc + 'mm/m以内') + '</table>';
  }
  function conDoc(con) {
    const a = (n, t, b) => '<h4>第' + n + '条(' + t + ')</h4><p>' + b + '</p>';
    return '<p class="dochead">設計業務 請負契約書(抜粋)<br><small>発注者：' + con.c + '　受注者：当社</small></p><div class="con">' +
      a(1, '業務の内容', '受注者は、別添の仕様書に従い、「' + con.w + '」の機器据付設計を行い、成果物を納める。') +
      a(2, '契約金額', '金 ' + con.fee + '万円(消費税別)。') +
      a(3, '納期', '成果物の納期は、着手の日から<b>' + con.days + '日</b>とする。承認図は、着手の日から' + con.appr + '日以内に提出する。') +
      a(4, '検査・検収', '発注者は、成果物の提出から<b>' + con.insp + '日以内</b>に検査し、合否を通知する。期間内に通知がないときは、合格したものとみなす。') +
      a(5, '仕様の変更', '仕様を変更するときは、<b>書面</b>による。変更により金額または納期を変える必要があるときは、協議して定める。口頭の指示だけでは、変更は成立しない。') +
      a(6, '支給資料', '発注者は、機器外形図などの資料を、約束の期日までに支給する。支給が遅れたときは、受注者の申し出により、<b>遅れた日数だけ納期を延長</b>する。') +
      a(7, '契約不適合', '成果物が仕様書と違うときは、受注者は<b>無償で</b>修正する。この責任の期間は、検収の日から<b>' + con.warr + '</b>とする。') +
      a(8, '疑義', '仕様書に定めのない事項、または資料の間に食い違いがあるときは、受注者は<b>書面(質疑書)</b>で発注者に確認する。確認せずに進めた部分のやり直しは、受注者の負担とする。') +
      a(9, '遅延損害金', '受注者の責任で納期に遅れたときは、遅れ1日につき契約金額の<b>' + con.ld + '%</b>を支払う(上限 ' + con.cap + '%)。') +
      a(10, '秘密保持', '受注者は、業務で知った発注者の情報を、他の目的に使わず、第三者に漏らさない。') + '</div>';
  }

  /* ── 工程1：仕様書と契約書を読む(見ながら答える) ── */
  function readQs(sp, con, n) {
    const mk = (q, right, wrongs, exp) => ({ type: 'raw', kind: 'choice', q: q, opts: shuf([right].concat(wrongs).map((t, i) => ({ h: String(t), ok: i === 0 }))), exp: exp });
    const two = (v, list) => shuf(list.filter(x => x !== v)).slice(0, 2);
    const uniq = (right, cands) => { const o = []; cands.forEach(c => { if (c !== right && o.indexOf(c) < 0 && o.length < 2) o.push(c); }); return o; };
    const dim = d => d.L + '×' + d.W + '×' + d.H, anc = d => d.ancD + '×' + d.ancL + 'L ' + d.n + '本';
    const pool = [
      mk('この図面は、どの尺度で描く?', sp.scale, two(sp.scale, SCALES), '仕様書 2.1。尺度・投影法・図番は、描き始める前に決まっている。'),
      mk('アンカーボルトの指定は?', anc(sp), [anc(Object.assign({}, sp, { ancD: other(sp.ancD, ['M12', 'M16', 'M20', 'M24']) })), anc(Object.assign({}, sp, { ancL: other(sp.ancL, [300, 400, 500, 600]) }))], '仕様書 4.3。径と長さの両方を読む。'),
      mk('基礎の寸法(長さ×幅×高さ)は?', dim(sp), [dim(Object.assign({}, sp, { L: sp.L + sp.u })), dim(Object.assign({}, sp, { H: other(sp.H, [100, 150, 200, 300]) }))], '仕様書 4.1。'),
      mk('機器の中心は、通り芯X1からいくつ?', sp.posX + 'mm', uniq(sp.posX + 'mm', [sp.posY + 'mm', (sp.posX - sp.u) + 'mm', (sp.posX + sp.u) + 'mm']), '仕様書 5.1。X1からの寸法と、Y1からの寸法を取り違えない。'),
      mk('保守スペースの指定は?', '基礎の右側に ' + sp.mnt, ['基礎の左側に ' + sp.mnt, '基礎の右側に ' + (sp.mnt + sp.u)], '仕様書 5.2。'),
      mk(sp.cA[0] + 'の指定は?', sp.cAv, sp.cA[1].length > 2 ? two(sp.cAv, sp.cA[1]) : [other(sp.cAv, sp.cA[1])], '仕様書 3.3。'),
      mk('この案件の設計範囲に入らないものは?', '配管図', ['機器の配置', '基礎とアンカーボルトの図示'], '仕様書 1.2。範囲の外の仕事は、追加の見積りの対象になる。'),
      mk('成果物の納期は?', '着手から' + con.days + '日', ['着手から' + con.appr + '日', '着手から' + (con.days + 10) + '日'], '契約書 第3条。' + con.appr + '日は、承認図の提出期限。'),
      mk('納期に遅れたときの損害金は?', '1日につき契約金額の' + con.ld + '%', ['1日につき契約金額の' + (con.ld * 2) + '%', '遅れても損害金はない'], '契約書 第9条。上限は' + con.cap + '%。'),
      mk('客先から口頭で、仕様の変更を頼まれた。契約ではどう扱う?', '書面で合意し、金額と納期を協議して変える', ['口頭でも成立するので、すぐ対応する', '変更は一切できない'], '契約書 第5条。口頭の指示だけでは、変更は成立しない。'),
      mk('仕様書に書いていない事項があった。契約ではどう扱う?', '書面(質疑書)で客先に確認する', ['受注者が自由に決めてよい', '前の案件と同じにする'], '契約書 第8条。確認せずに進めた部分のやり直しは、受注者の負担。'),
      mk('検収後に仕様書との違いが見つかった。無償で直す責任がある期間は?', '検収の日から' + con.warr, ['検収の日から1か月', '期間の定めはない'], '契約書 第7条。'),
      mk('客先の検査の期間は?', '提出から' + con.insp + '日以内', ['提出から' + (con.insp + 20) + '日以内', '期限はない'], '契約書 第4条。期間内に通知がなければ、合格とみなす。')
    ];
    return shuf(pool).slice(0, n);
  }

  /* ── 客先への対応(契約書に照らして決める) ── */
  const EVENTS = [
    { q: (sp) => '打合せの席で、客先の担当者から口頭で言われた。「' + sp.cB[0] + 'を ' + sp.cBv + ' から変えたい。図面を直しておいて」。', ok: '変更の内容と、金額・納期への影響を書面にまとめ、合意してから直す', ng: ['その場で引き受けて、すぐ図面を直す', '仕様書と違うので、できないと断る'],
      exp: '契約書 第5条。仕様の変更は書面で行い、金額と納期を協議する。口頭のまま直すと、追加の費用を請求できない。断る必要もない。', gain: { fee: 0.08, h: 3, t: '変更契約を結んだ' }, loss: { h: 4, t: '口頭の変更を無償で直した' } },
    { q: (sp) => '承認図を出したところ、客先から「尺度が仕様書(' + sp.scale + ')と違う」と指摘された。確かめると、こちらの誤りだった。', ok: '無償で直して再提出し、同じ誤りが他の図面にないかも確かめる', ng: ['修正の費用を見積もって請求する', '読むのに支障はないので、このままで承認を求める'],
      exp: '契約書 第7条。仕様書と違う部分は、受注者が無償で直す。請求したり押し通したりすれば、信頼を失う。', gain: { trust: 1 }, loss: { h: 2, trust: -3, t: '自分の誤りへの対応を誤った' } },
    { q: () => '図面に塗装色を記入しようとしたが、仕様書に色の指定がない。', ok: '質疑書を出して、書面で回答をもらう', ng: ['前の案件と同じ色を記入しておく', '何も書かずに出し、聞かれたら答える'],
      exp: '契約書 第8条。定めのない事項は書面で確認する。自分で決めて進めると、違っていたときのやり直しはこちらの負担になる。', gain: {}, loss: { h: 3, trust: -1, t: '確認せずに進めて、やり直した' } },
    { q: (sp, con) => '客先から支給されるはずの機器外形図が、約束の日より7日遅れて届いた。納期(着手から' + con.days + '日)は変わっていない。', ok: '遅れた7日分の納期の延長を、書面で申し入れる', ng: ['残業で取り戻して、元の納期に納める', '何も言わずに進め、遅れたら支給が遅かったと説明する'],
      exp: '契約書 第6条。支給が遅れた日数だけ、申し出により納期を延ばせる。黙って無理をすれば原価が増え、黙って遅れれば遅延損害金の対象になる。', gain: { slack: 12, t: '納期の延長を取り付けた' }, loss: { h: 5, t: '支給の遅れを自分でかぶった' } },
    { q: (sp) => '支給された機器外形図では、アンカーピッチが ' + (sp.P + 50) + '。仕様書 4.4 は ' + sp.P + '。', ok: '質疑書で、どちらが正しいかを確認する', ng: ['新しい資料のほうが正しいはずなので、外形図に合わせる', '契約は仕様書なので、仕様書のまま描く'],
      exp: '契約書 第8条。資料の間の食い違いは、書面で確認する。どちらかに決めつけて進めると、外れたときのやり直しはこちらの負担。', gain: {}, loss: { h: 4, trust: -1, t: '食い違いを確認せずに進めた' } },
    { q: () => '客先の担当者から頼まれた。「ついでに、隣の機器の据付図も1枚描いておいてほしい」。仕様書 1.1 の対象には入っていない。', ok: '対象の外なので、追加の見積りを出し、注文をもらってから描く', ng: ['付き合いなので、サービスで描く', '対象の外なので描けないと断る'],
      exp: '仕様書 1.1・契約書 第1条。範囲の外の仕事は、新しい注文。無償で受ければ原価だけが増え、断れば仕事を逃す。', gain: { fee: 0.15, h: 6, t: '追加の注文をもらった' }, loss: { h: 6, t: '範囲外の仕事を無償で引き受けた' } },
    { q: (sp, con) => '検収から3か月後、現地から連絡が来た。「アンカーピッチが仕様書と違い、ベースの孔と合わない」。図面の誤りだった。責任の期間は、検収の日から' + con.warr + '。', ok: '期間内なので無償で図面を直し、原因と再発防止を報告する', ng: ['検収は済んでいるので、有償の修正として見積もる', '現地で孔をあけ直してもらうように頼む'],
      exp: '契約書 第7条。責任の期間内の契約不適合は、無償で直す。対応が早く、原因まで報告すれば、次の仕事につながる。', gain: { trust: 1 }, loss: { trust: -4, h: 2, t: '検収後の不適合への対応を誤った' } },
    { q: () => '後輩が、客先の担当者から電話で頼まれた変更を、もう描き始めていた。変更の書面は、まだない。', ok: '作業を止めさせ、変更の内容を書面にして、客先と合意してから再開させる', ng: ['もう始めているので、そのまま進めさせる', '後輩を注意して、元の図面に戻させるだけにする'],
      exp: '契約書 第5条。口頭の指示だけでは変更にならない。止めて、書面にして、合意する。元に戻すだけでは、客先の要望が宙に浮く。', gain: { fee: 0.05, h: 2, t: '変更契約を結んだ' }, loss: { h: 4, t: '書面のない変更を進めた' } },
    { q: (sp, con) => '成果物を提出して' + con.insp + '日が過ぎたが、客先から合否の連絡がない。', ok: '契約により合格とみなされることを書面で伝え、検収と請求の手続きを進める', ng: ['連絡が来るまで待つ', '念のため、もう一度見直して再提出する'],
      exp: '契約書 第4条。期間内に通知がなければ、合格とみなす。待つだけでは入金が遅れ、出し直せば工数が増える。黙って進めず、書面で伝える。', gain: { trust: 1 }, loss: { h: 2, t: '検収の手続きが遅れた' } },
    { q: () => '作業が遅れて、このままでは納期に2日届かない見込みになった。', ok: '分かった時点で上司に報告し、客先にも早めに見込みを伝えて、対策を相談する', ng: ['納期の当日までがんばり、だめなら当日に連絡する', 'レビューを省いて、納期に間に合わせる'],
      exp: '遅れは、早く伝えるほど手が打てる(応援、分割して納める、順番の入れ替え)。レビューを省けば、誤りが客先で見つかり、手戻りと信頼の低下で損が大きくなる。', gain: { slack: 6, trust: 1, t: '早めの報告で対策が取れた' }, loss: { h: 4, trust: -2, t: '遅れへの対応を誤った' } },
    { q: (sp) => '承認図に、客先のコメントが付いて戻ってきた。「保守スペースを ' + sp.mnt + ' から ' + (sp.mnt + sp.u) + ' に広げること」。仕様書 5.2 は ' + sp.mnt + '。', ok: '仕様書と違う要求なので、変更として扱うことを書面で確認し、金額と納期を協議する', ng: ['コメントなので、黙って直して再提出する', '仕様書どおりなので、直さずに再提出する'],
      exp: '契約書 第5条。承認図へのコメントでも、仕様書と違う要求は「変更」。黙って直せば無償になり、無視すれば承認が下りない。', gain: { fee: 0.06, h: 2, t: '変更契約を結んだ' }, loss: { h: 3, t: 'コメントによる変更を無償で直した' } },
    { q: () => '以前、別の客先向けに描いた、よく似た図面がある。流用すれば早く終わる。', ok: '前の客先の秘密にあたる情報を持ち込まないことを確かめたうえで流用し、機器番号や寸法を仕様書と照合し直す', ng: ['同じ機種なので、見直さずにそのまま流用する', '流用はよくないので、必ず白紙から描く'],
      exp: '契約書 第10条。流用は利益の源。ただし、他社の情報を持ち込まないことと、直し忘れを残さないことが条件。', gain: { h: -2, t: '流用で工数を減らした' }, loss: { h: 3, t: '流用の進め方を誤った' } }
  ];
  function clientQs(sp, con, n) {
    return shuf(EVENTS).slice(0, n).map(function (e) {
      return { type: 'raw', kind: 'choice', q: '<span class="tag">客先対応</span> ' + e.q(sp, con), opts: shuf([e.ok].concat(e.ng).map((t, i) => ({ h: t, ok: i === 0 }))), exp: e.exp, ev: e };
    });
  }

  /* ── 後輩への指示の出し方 ── */
  const COACH = [
    { q: (it, ref) => '後輩の図面で「' + it + '」が仕様書と違っていた。どう伝える?', ok: (it, ref) => '「仕様書' + ref + 'と違う。' + it + 'を直して、関係する寸法も確かめて。今日の15時までに」', ng: ['「仕様書をちゃんと読んだ? もう一度見直して」', '「ここ、何かおかしいよ。直しておいて」'],
      exp: 'どこが、何と違い、どう直すか、いつまでに。根拠(仕様書の項番)を付けて伝える。相手を責める言い方では、直すべき所が伝わらない。' },
    { q: () => '後輩の図面に、誤りがいくつもあった。納期には少し余裕がある。', ok: () => '誤りと根拠を伝えて後輩に直させ、直った図面をもう一度チェックする', ng: ['説明するより早いので、自分で全部直して出す', '赤ペンを入れて返し、あとは任せてそのまま出させる'],
      exp: '自分で直すと、後輩は同じ誤りをくり返し、あなたの工数も増える。直させて、再チェックするまでが検図。' },
    { q: () => '後輩の図面で、流用した元の図面の機器番号が、直されずに残っていた。', ok: () => 'その1か所を直させるだけでなく、同じ直し忘れが他の箇所・他の図面にないかも確かめさせる', ng: ['見つかった1か所を直させて終わりにする', '流用をやめて、白紙から描き直させる'],
      exp: '1つ見つかったら、同じ原因の誤りが他にもあると考える(横に広げて確かめる)。流用そのものは悪くない。' },
    { q: () => '後輩が、古い版の仕様書を見て図面を描いていた。', ok: () => '最新版で照合し直させ、資料の最新版をどこで確かめるかを一緒に決める', ng: ['「次から気をつけて」と伝える', '今回の誤りだけ、自分で直しておく'],
      exp: '「気をつける」では再発する。なぜ古い版を見たのかを確かめ、しくみ(最新版の置き場所、版の確かめ方)を直す。' },
    { q: () => '承認図を一度出した後で、誤りを直して再提出することになった。後輩にどう指示する?', ok: () => '直した所を雲マークで囲み、改訂記号を上げて、改訂欄に内容と日付を書かせる', ng: ['直した図面で上書きさせ、改訂はそのままで出させる', '直した所は、メールの本文にだけ書かせる'],
      exp: '図面は、どこを・いつ・なぜ変えたかが図面の上で追えること。改訂の記録がないと、古い版と新しい版が現地で混ざる。' },
    { q: () => '後輩の図面に、同じ種類の誤り(線の種類の誤り)がたくさんあった。', ok: () => 'きまりを説明して、後輩自身に図面の全体を見直させる', ng: ['全部に赤を入れて、そのとおり直させる', '細かいことなので、今回は見逃す'],
      exp: '同じ誤りが多いのは、きまりを知らないから。全部に赤を入れても、次の図面でまた同じことが起きる。' },
    { q: () => '後輩が直した図面が戻ってきた。', ok: () => '指摘した所が直っているかと、直したことで他の所がずれていないかを確かめる', ng: ['指摘した所だけを見て、承認する', '後輩を信じて、見ないで承認する'],
      exp: '1か所を直すと、関係する寸法や注記がずれることがある。直した所のまわりまで見る。' },
    { q: () => '後輩から聞かれた。「仕様書に書いていない寸法は、どう決めればいいですか」。', ok: () => '自分で決めずに質疑書で客先に確認することと、回答が来るまでの進め方を一緒に決める', ng: ['「前の案件と同じでいいよ」と答える', '「自分で考えて」と答える'],
      exp: '契約書 第8条。定めのない事項は書面で確認する。回答を待つ間に進められる部分を決めておけば、工程は止まらない。' }
  ];
  function coachQ(rv) {
    const k = Object.keys(rv.errs).filter(x => REF[x])[0], it = rv.items.filter(i => i.k === k)[0], e = k ? pick(COACH) : pick(COACH.slice(1)), nm = it ? it.t : '寸法', ref = k ? REF[k] : '';
    return { type: 'raw', kind: 'choice', q: '<span class="tag">後輩への指示</span> ' + e.q(nm, ref), opts: shuf([e.ok(nm, ref)].concat(e.ng).map((t, i) => ({ h: t, ok: i === 0 }))), exp: e.exp };
  }

  /* ホームの図(据付図ができていく順) */
  const an = (x, y) => '<circle class="s w" cx="' + x + '" cy="' + y + '" r="2.6"/><path class="s" style="stroke-width:.7" d="M' + (x - 4.5) + ' ' + y + 'h9M' + x + ' ' + (y - 4.5) + 'v9"/>';
  const hero = svgOf(
    '<g class="st s1"><path class="c" d="M46 24V174M28 150H300"/><circle class="s w" cx="46" cy="14" r="9"/><circle class="s w" cx="309" cy="150" r="9"/><text x="46" y="17.5" class="mid sm">X1</text><text x="309" y="153.5" class="mid sm">Y1</text></g>' +
    '<g class="st s2"><path class="c" style="stroke-width:1" d="M30 90H240M166 44V172"/></g>' +
    '<g class="st s3"><rect class="m" x="106" y="60" width="120" height="60" style="stroke-width:2.6;fill:none"/><path class="c2" style="stroke-width:1.2;fill:none" d="M226 60H286V120H226"/>' +
    '<g style="fill:none"><rect class="s" x="112" y="72" width="108" height="36"/><rect class="s" x="166" y="77" width="48" height="26"/><circle class="s" cx="138" cy="90" r="14"/><circle class="s" cx="138" cy="90" r="6"/><rect class="s" x="152" y="87.5" width="14" height="5"/><rect class="s" x="113" y="83" width="11" height="14"/></g>' +
    an(118, 66) + an(214, 66) + an(118, 114) + an(214, 114) + '</g>' +
    '<g class="st s4"><path class="s" style="stroke-width:.7" d="M106 123V137M226 123V137M286 123V137"/><path class="s" d="M106 134H286M46 166H166M34 90V150"/>' +
    [[106, 134], [226, 134], [286, 134], [46, 166], [166, 166], [34, 90], [34, 150]].map(p => '<circle class="f" cx="' + p[0] + '" cy="' + p[1] + '" r="1.5"/>').join('') +
    '<text x="140" y="131" class="mid sm">1200</text><text x="256" y="131" class="mid sm">600</text><text x="106" y="163" class="mid sm">1200</text><text x="31" y="120" class="mid sm" transform="rotate(-90 31 120)">600</text></g>' +
    '<g class="st s5"><text x="106" y="54" style="font-weight:900">P-101</text><text x="256" y="56" class="mid sm">保守スペース</text>' +
    '<text x="60" y="194" class="lg">P-101 据付図</text><text x="150" y="194" class="sm">1:10</text><path class="m" d="M60 198H176"/></g>', '0 0 330 202');

  /* ── 案件 ── */
  const BASE = { read: 2, draft: 8, review: 3, junior: 10, client: 2, est: 3, shop: 3, coord: 3, lift: 4, tools: 1, carry: 2, sub: 2, exec: 3 };
  const STEP = { read: '仕様書と契約書を読む', draft: '製図する', review: '自分の図面をレビューする', junior: '後輩の図面をチェックする', client: '客先に対応する',
    est: '人工を拾って見積る', shop: '据付の施工図をチェックする', coord: '据付座標図をつくる', lift: '吊搬計画を立てる', tools: '道工具を手配する', carry: '搬入・搬出を計画する', sub: '元請け・下請けと調整する', exec: '施工を管理する' };
  const ALL = ['read', 'draft', 'review', 'junior', 'client'];
  const defs = [
    { id: 'j1', t: '研修：ポンプ据付図のレビュー', c: 'A化学', w: '第2工場 ポンプ更新', kind: 'pump', steps: ['read', 'review'], size: 1, nq: 3, ne: 2, showN: true, lead: '先輩が描いた据付図を、仕様書と照合する。まず、仕事の流れをつかむ。' },
    { id: 'j2', t: '空気槽の据付図', c: 'B食品', w: '圧縮空気設備 増設', kind: 'tank', steps: ['read', 'draft', 'review'], size: 1, nq: 3, ne: 2, showN: true, lead: '初めて自分で引く。位置と大きさを、仕様書の数字から起こす。' },
    { id: 'j3', t: '送風機の据付図', c: 'C製紙', w: '排気設備 更新', kind: 'fan', steps: ['read', 'draft', 'review'], size: 1, nq: 4, ne: 3, lead: 'ここからは、誤りの数を教えてもらえない。どこで見終えるかも、自分で決める。' },
    { id: 'j4', t: '制御盤と送風機(後輩と2人)', c: 'C製紙', w: '排気設備 制御更新', kind: 'panel', jr: 'fan', steps: ['read', 'draft', 'review', 'junior'], size: 1, nq: 4, ne: 3, nj: 3, rj: 1, lead: '後輩が描いた図面をチェックして、直し方を指示する。見落としは、客先で見つかる。' },
    { id: 'j5', t: 'ポンプと空気槽(客先対応あり)', c: 'D電子', w: '純水設備 増設', kind: 'pump', jr: 'tank', steps: ALL, size: 2, nq: 4, ne: 3, nj: 3, rj: 1, nc: 2, lead: '客先から変更や指摘が来る。契約書に照らして、無償か、有償か、確認かを決める。' },
    { id: 'j6', t: 'タンクヤードの据付設計', c: 'E薬品', w: '原料タンク 増設', kind: 'tank', jr: 'pump', steps: ALL, size: 2, nq: 4, ne: 3, nj: 4, rj: 2, nc: 2, lead: '後輩の図面に、製図のきまりの誤りが増える。線の種類、寸法の抜けを見る。' },
    { id: 'j7', t: '短納期：送風機室の改造', c: 'F飲料', w: '送風機室 改造', kind: 'fan', jr: 'panel', steps: ALL, size: 2, nq: 4, ne: 3, nj: 4, rj: 2, nc: 2, tight: true, ld: 2, cap: 20, lead: '納期が短く、遅延損害金が重い。手戻りを出さないことが、そのまま利益になる。' },
    { id: 'j8', t: '流用設計：ポンプ3台の更新', c: 'A化学', w: '第1工場 ポンプ更新', kind: 'pump', jr: 'pump', steps: ALL, size: 3, nq: 4, ne: 5, nj: 4, rj: 2, nc: 2, reuse: true, lead: '前の図面を流用する。早いが、直し忘れが残りやすい。機器番号、図番、寸法を照合し直す。' },
    { id: 'j9', t: '排水処理設備の据付設計', c: 'G市', w: '下水処理場 機械設備 更新', kind: 'pump', jr: 'fan', steps: ALL, size: 3, nq: 5, ne: 4, nj: 5, rj: 2, nc: 3, lead: '客先は役所。書面のやり取りが多い。契約書どおりに、手続きを踏む。' },
    { id: 'j10', t: '大型案件：新工場の機械据付設計', c: 'D電子', w: '新工場 機械設備', kind: 'tank', jr: 'panel', steps: ALL, size: 4, nq: 5, ne: 5, nj: 5, rj: 3, nc: 3, tight: true, ld: 1, cap: 10, lead: '部の今期の利益を左右する大型案件。読む、引く、見抜く、伝える、のすべてを出し切る。' }
  ];
  const baseH = def => def.steps.reduce((a, k) => a + BASE[k], 0) * def.size;
  const planH = def => Math.round(baseH(def) * 1.25);
  const feeOf = def => Math.round(planH(def) * 0.8 / 0.7);
  const planP = def => f(feeOf(def) - planH(def) * 0.8);
  const goal = f(defs.reduce((a, d) => a + planP(d), 0));
  const titles = [[0, '新人'], [0.06, '担当'], [0.2, '主担当'], [0.45, '主任'], [0.75, '係長'], [1, '課長']].map(t => [f(goal * t[0]), t[1]]);

  /* 1回分の案件を作る。trust＝顧客の信頼(0〜100) */
  function start(def, trust) {
    const no = 101 + rnd(8) * 10 + rnd(3), sp = mkSpec(def.kind, no), k = trust >= 70 ? 1.05 : (trust < 30 ? 0.95 : 1);
    const con = { c: def.c, w: def.w, fee: Math.round(feeOf(def) * k), days: pick([20, 30, 40]), appr: 10, insp: pick([10, 14]), warr: pick(['1年', '2年']), ld: def.ld || 0.5, cap: def.cap || 10 };
    const run = { id: def.id, def: def, sp: sp, con: con, i: 0, log: [], extra: 0, add: 0, addH: 0, slack: 0, trust: 0, miss: 0, done: false, k: k,
      base: baseH(def), plan: planH(def), limit: planH(def) * (def.tight ? 1.05 : 1.2) };
    if (def.steps.indexOf('review') >= 0) run.rv = mkReview(sp, con, def.ne, 0, def.steps.indexOf('draft') >= 0 ? 'あなた' : '先輩', def.reuse ? ['tag', 'dwgNo', 'posX'] : null);
    if (def.jr) { run.sp2 = mkSpec(def.jr, no + 1); run.jr = mkReview(run.sp2, con, def.nj - def.rj, def.rj, '後輩'); }
    return run;
  }
  function docs(run) {
    const a = [['仕様書', specDoc(run.sp, run.con)]];
    if (run.sp2) a.push(['仕様書(後輩の担当)', specDoc(run.sp2, run.con, true)]);
    a.push(['契約書', conDoc(run.con)]);
    return a;
  }
  /* 精算。工数(h)×0.8万円が原価 */
  function settle(run) {
    const hours = f(run.base + run.extra + run.addH), over = Math.max(0, hours - run.limit - run.slack), late = Math.ceil(over / 8 - 1e-9);
    const direct = run.direct || 0, xcost = f(run.xcost || 0);
    const fee = run.con.fee, add = f(fee * run.add), ldAmt = f(fee * Math.min(run.con.cap, late * run.con.ld) / 100), cost = f(hours * 0.8 + direct + xcost), profit = f(fee + add - cost - ldAmt);
    const planProfit = f(fee - run.plan * 0.8 - direct), stars = profit >= planProfit ? 3 : (profit >= planProfit * 0.5 ? 2 : (profit > 0 ? 1 : 0));
    const trust = (run.miss === 0 ? 3 : -2 * run.miss) + run.trust - (late > 0 ? 3 : 0);
    return { direct: direct, xcost: xcost, hours: hours, late: late, fee: fee, add: add, ld: ldAmt, cost: cost, profit: profit, planProfit: planProfit, stars: stars, trust: trust, rate: Math.round(profit / (fee + add) * 100) };
  }
  return { hero: hero, defs: defs, STEP: STEP, BASE: BASE, start: start, docs: docs, board: board, readQs: readQs, clientQs: clientQs, coachQ: coachQ, settle: settle, titles: titles, goal: goal, feeOf: feeOf, planH: planH, planP: planP,
    _t: { mkSpec: mkSpec, mkReview: mkReview, sheet: sheet, specDoc: specDoc, KINDS: KINDS, FKEYS: FKEYS, RULES: RULES, baseH: baseH, planH: planH },
    _d: { f: f, ln: ln, pa: pa, rc: rc, ci: ci, tx: tx, dot: dot, dh: dh, dvt: dvt, bal: bal, THIN: THIN, T1: T1, rnd: rnd, pick: pick, shuf: shuf } };
})();
