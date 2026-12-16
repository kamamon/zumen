'use strict';
/* 本格図面セット：建物のデータから 伏図・軸組図・部材リスト を描き、読解問題と照合チェックを自動で作る */
const MODELS = [
  { id: 'rc1', name: 'RC造3階建て 事務所', kind: 'RC', note: '2階伏図は「2階の床」を支える梁とスラブ。梁の天端はスラブ天端(SL=FL−50)。',
    xs: [6000, 6000, 7200], ys: [7200, 5400], lv: { g: 300, h: [3800, 3600, 3600], bt: 50 },
    col: { d: 'C1', o: { '1,1': 'C2', '2,1': 'C2' } },
    gx: { d: 'G1', o: { '0,1': 'G3', '1,1': 'G3', '2,1': 'G3' } }, gy: { d: 'G2', o: { '1,0': 'G4', '2,0': 'G4', '1,1': 'G4', '2,1': 'G4' } },
    sb: [['0,0', 'y', 'B1'], ['1,0', 'y', 'B1'], ['2,0', 'y', 'B2'], ['1,1', 'x', 'B1']], sl: { d: 'S1', o: { '2,0': 'S2', '2,1': 'S2' } }, vd: { '0,1': '階段' }, ew: [['y', '0,1'], ['y', '3,0']],
    head: ['符号', '種別', '断面', '主筋', 'せん断補強筋'],
    list: [['C1', '柱', '700×700', '12-D25', 'HOOP D13@100'], ['C2', '柱', '800×800', '16-D25', 'HOOP D13@100'], ['G1', '大梁', '400×700', '上4 下3-D25', 'STP D10@150'], ['G2', '大梁', '400×750', '上4 下4-D25', 'STP D10@150'],
      ['G3', '大梁', '450×800', '上5 下4-D25', 'STP D13@150'], ['G4', '大梁', '450×750', '上5 下4-D25', 'STP D13@200'], ['B1', '小梁', '300×600', '上3 下3-D19', 'STP D10@200'], ['B2', '小梁', '300×650', '上3 下3-D22', 'STP D10@200'],
      ['S1', 'スラブ', 't=150', 'D10・D13@200', '—'], ['S2', 'スラブ', 't=180', 'D13@200', '—'], ['EW18', '耐震壁', 't=180', 'D10@200 ダブル', '—']] },
  { id: 's1', name: 'S造2階建て 倉庫', kind: 'S', note: '2階はデッキ合成スラブ。梁の天端は FL−150(スラブ厚の分だけ下)。V1は鉛直ブレース。',
    xs: [7000, 7000, 7000, 7000], ys: [9000, 9000], lv: { g: 200, h: [5000, 4500], bt: 150 },
    col: { d: 'SC1', o: { '1,1': 'SC2', '2,1': 'SC2', '3,1': 'SC2' } },
    gx: { d: 'SG1', o: { '0,1': 'SG2', '1,1': 'SG2', '2,1': 'SG2', '3,1': 'SG2' } }, gy: { d: 'SG3', o: { '0,0': 'SG4', '0,1': 'SG4', '4,0': 'SG4', '4,1': 'SG4' } },
    sb: [['0,0', 'x', 'SB1'], ['1,0', 'x', 'SB1'], ['2,0', 'x', 'SB1'], ['3,0', 'x', 'SB1'], ['0,1', 'x', 'SB1'], ['1,1', 'x', 'SB1'], ['2,1', 'x', 'SB2'], ['3,1', 'x', 'SB2']],
    sl: { d: 'DS1', o: {} }, vd: {}, ew: [], br: [[0, 0], [0, 3], [2, 0], [2, 3]],
    head: ['符号', '種別', '部材', '材質', '備考'],
    list: [['SC1', '柱', '□-350×350×16', 'BCR295', '露出柱脚'], ['SC2', '柱', '□-400×400×19', 'BCR295', '露出柱脚'], ['SG1', '大梁', 'H-500×200×10×16', 'SN400B', '剛接合'], ['SG2', '大梁', 'H-600×200×11×17', 'SN400B', '剛接合'],
      ['SG3', '大梁', 'H-700×300×13×24', 'SN490B', '剛接合'], ['SG4', '大梁', 'H-600×300×12×20', 'SN490B', '剛接合'], ['SB1', '小梁', 'H-350×175×7×11', 'SS400', 'ピン接合'], ['SB2', '小梁', 'H-400×200×8×13', 'SS400', 'ピン接合'],
      ['DS1', 'スラブ', 't=150', 'デッキ合成スラブ', '山上80'], ['V1', 'ブレース', 'L-75×75×6', 'SS400', 'ターンバックル付']] },
  { id: 'w1', name: '木造2階建て 住宅', kind: 'W', note: '2階床伏図。910mmモジュール(1820=1間)。符号の代わりに梁の断面寸法(幅×せい)を直接書くのが木造の流儀。',
    xs: [3640, 2730, 3640], ys: [3640, 2730], lv: { g: 550, h: [2900, 2800], bt: 28 },
    col: { d: '管柱', o: { '0,0': '通し柱', '3,0': '通し柱', '0,2': '通し柱', '3,2': '通し柱' } },
    gx: { d: '105×240', o: { '0,1': '105×300', '2,1': '105×300', '1,1': '105×180' } }, gy: { d: '105×240', o: { '1,0': '105×360', '2,0': '105×360', '1,1': '105×300' } },
    sb: [['0,0', 'x', '105×210'], ['2,0', 'x', '105×210'], ['0,1', 'y', '105×180']], sl: { d: '合板24', o: {} }, vd: { '1,1': '階段' }, ew: [],
    head: ['表記', '種別', '断面', '材種', '備考'],
    list: [['通し柱', '柱', '120×120', 'ヒノキ集成材', '1〜2階を1本で通す'], ['管柱', '柱', '105×105', 'スギ集成材', '階ごと'], ['105×180', '梁', '105×180', 'ベイマツ', ''], ['105×210', '梁', '105×210', 'ベイマツ', ''], ['105×240', '梁', '105×240', 'ベイマツ', ''],
      ['105×300', '梁', '105×300', 'ベイマツ', ''], ['105×360', '梁', '105×360', '構造用集成材', ''], ['合板24', '床', 't=24', '構造用合板', '根太レス工法']] }
];
const Dwg = (function () {
  const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)];
  const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  const cum = (a, i) => a.slice(0, i).reduce((s, v) => s + v, 0), sum = a => cum(a, a.length);
  const mk = (o, k) => (o.o && o.o[k]) || o.d, row = (m, k) => m.list.find(r => r[0] === k);
  const depth = function (m, k) { const r = row(m, k); if (!r) return 0; const a = r[2].match(/\d+/g).map(Number); return r[2][0] === 'H' ? a[0] : (a[1] || a[0]); };
  const T = (x, y, s, c) => '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" class="' + (c || 'sm mid') + '">' + s + '</text>';
  const xn = (m, i) => (m.xn ? m.xn[i] : 'X' + (i + 1)), yn = j => 'Y' + (j + 1);
  /* 伏図 */
  function framing(m, title) {
    const L = 46, Tp = 40, k = 262 / sum(m.xs), Wd = sum(m.xs) * k, Hh = sum(m.ys) * k, nx = m.xs.length + 1, ny = m.ys.length + 1, X = i => L + cum(m.xs, i) * k, Y = j => Tp + Hh - cum(m.ys, j) * k, it = []; let o = '', g = '';
    for (let i = 0; i < nx; i++) { g += 'M' + X(i).toFixed(1) + ' ' + (Tp - 13) + 'V' + (Tp + Hh + 12); o += '<circle class="s w" cx="' + X(i).toFixed(1) + '" cy="' + (Tp - 22) + '" r="9"/>' + T(X(i), Tp - 19, xn(m, i)); it.push({ k: 'bx' + i, t: '通り芯符号 ' + xn(m, i), x: X(i), y: Tp - 22, r: 12 }); }
    for (let j = 0; j < ny; j++) { g += 'M' + (L - 13) + ' ' + Y(j).toFixed(1) + 'H' + (L + Wd + 12); o += '<circle class="s w" cx="' + (L - 22) + '" cy="' + Y(j).toFixed(1) + '" r="9"/>' + T(L - 22, Y(j) + 3, yn(j)); }
    o = '<path class="c" d="' + g + '"/>' + o;
    (m.ew || []).forEach(function (e) { const p = e[1].split(',').map(Number); o += e[0] === 'y' ? '<path d="M' + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1) + 'V' + Y(p[1] + 1).toFixed(1) + '" style="stroke-width:6;stroke:var(--line)"/>' + T(X(p[0]) - 5, (Y(p[1]) + Y(p[1] + 1)) / 2 + 14, 'EW18', 'sm end')
      : '<path d="M' + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1) + 'H' + X(p[0] + 1).toFixed(1) + '" style="stroke-width:6;stroke:var(--line)"/>'; });
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx - 1; i++) { const a = X(i) + 5, b = X(i + 1) - 5, y = Y(j), key = i + ',' + j; o += '<path class="s" d="M' + a.toFixed(1) + ' ' + (y - 2.2).toFixed(1) + 'H' + b.toFixed(1) + 'M' + a.toFixed(1) + ' ' + (y + 2.2).toFixed(1) + 'H' + b.toFixed(1) + '"/>' + T(a + (b - a) * 0.27, y - 5, mk(m.gx, key));
      it.push({ k: 'gx' + key, t: yn(j) + '通り ' + xn(m, i) + '−' + xn(m, i + 1) + '間の梁', x: a + (b - a) * 0.27, y: y - 6, r: 13 }); }
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny - 1; j++) { const a = Y(j) - 5, b = Y(j + 1) + 5, x = X(i), key = i + ',' + j; o += '<path class="s" d="M' + (x - 2.2).toFixed(1) + ' ' + a.toFixed(1) + 'V' + b.toFixed(1) + 'M' + (x + 2.2).toFixed(1) + ' ' + a.toFixed(1) + 'V' + b.toFixed(1) + '"/>' + T(x + 5, (a + b) / 2 - 8, mk(m.gy, key), 'sm');
      it.push({ k: 'gy' + key, t: xn(m, i) + '通り ' + yn(j) + '−' + yn(j + 1) + '間の梁', x: x + 14, y: (a + b) / 2 - 10, r: 13 }); }
    (m.sb || []).forEach(function (s, n) { const p = s[0].split(',').map(Number), x0 = X(p[0]), x1 = X(p[0] + 1), y0 = Y(p[1]), y1 = Y(p[1] + 1);
      if (s.off) { it.push({ k: 'sb' + n, t: '小梁の位置', x: (x0 + x1) / 2 + (s[1] === 'y' ? 8 : 16), y: (y0 + y1) / 2 + (s[1] === 'y' ? 8 : -5), r: 14 }); return; }
      if (s[1] === 'y') { const x = (x0 + x1) / 2; o += '<path class="s" d="M' + (x - 1.5).toFixed(1) + ' ' + (y0 - 3).toFixed(1) + 'V' + (y1 + 3).toFixed(1) + 'M' + (x + 1.5).toFixed(1) + ' ' + (y0 - 3).toFixed(1) + 'V' + (y1 + 3).toFixed(1) + '"/>' + T(x + 4, (y0 + y1) / 2 + 12, s[2], 'sm'); it.push({ k: 'sb' + n, t: '小梁 ' + s[2], x: x + 8, y: (y0 + y1) / 2 + 8, r: 13 }); }
      else { const y = (y0 + y1) / 2; o += '<path class="s" d="M' + (x0 + 3).toFixed(1) + ' ' + (y - 1.5).toFixed(1) + 'H' + (x1 - 3).toFixed(1) + 'M' + (x0 + 3).toFixed(1) + ' ' + (y + 1.5).toFixed(1) + 'H' + (x1 - 3).toFixed(1) + '"/>' + T((x0 + x1) / 2 + 16, y - 4, s[2]); it.push({ k: 'sb' + n, t: '小梁 ' + s[2], x: (x0 + x1) / 2 + 16, y: y - 5, r: 13 }); } });
    for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ny - 1; j++) { const key = i + ',' + j, x0 = X(i), x1 = X(i + 1), y0 = Y(j), y1 = Y(j + 1);
      if (m.vd && m.vd[key]) { o += '<path class="s g" d="M' + (x0 + 6).toFixed(1) + ' ' + (y0 - 6).toFixed(1) + 'L' + (x1 - 6).toFixed(1) + ' ' + (y1 + 6).toFixed(1) + 'M' + (x1 - 6).toFixed(1) + ' ' + (y0 - 6).toFixed(1) + 'L' + (x0 + 6).toFixed(1) + ' ' + (y1 + 6).toFixed(1) + '"/>' + T((x0 + x1) / 2, (y0 + y1) / 2 + 3, m.vd[key], 'sm mid gt'); continue; }
      const sx = x0 + (x1 - x0) * 0.26, sy = y1 + (y0 - y1) * 0.3; o += T(sx, sy, mk(m.sl, key), 'sm mid bt'); it.push({ k: 'sl' + key, t: 'スラブ(' + xn(m, i) + '−' + xn(m, i + 1) + '・' + yn(j) + '−' + yn(j + 1) + ')', x: sx, y: sy - 3, r: 12 }); }
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const key = i + ',' + j, c = mk(m.col, key); o += (m.kind === 'W' && c === '通し柱' ? '<circle class="s w" cx="' + X(i).toFixed(1) + '" cy="' + Y(j).toFixed(1) + '" r="6.5"/>' : '') + '<rect class="f" x="' + (X(i) - 4).toFixed(1) + '" y="' + (Y(j) - 4).toFixed(1) + '" width="8" height="8"/>' + (m.kind === 'W' ? '' : T(X(i) + 6, Y(j) + 12, c, 'sm'));
      it.push({ k: 'c' + key, t: xn(m, i) + '・' + yn(j) + 'の柱', x: X(i) + 8, y: Y(j) + 8, r: 12 }); }
    const by = Tp + Hh + 28, rx = L + Wd + 34; let d = 'M' + L + ' ' + by + 'H' + (L + Wd) + 'M' + L + ' ' + (by + 18) + 'H' + (L + Wd) + 'M' + rx + ' ' + Tp + 'V' + (Tp + Hh);
    for (let i = 0; i < nx; i++) d += 'M' + X(i).toFixed(1) + ' ' + (by - 4) + 'v8' + ((i === 0 || i === nx - 1) ? 'M' + X(i).toFixed(1) + ' ' + (by + 14) + 'v8' : '');
    for (let j = 0; j < ny; j++) d += 'M' + (rx - 4) + ' ' + Y(j).toFixed(1) + 'h8';
    o += '<path class="s" d="' + d + '"/>';
    m.xs.forEach(function (v, i) { const x = (X(i) + X(i + 1)) / 2, val = (m.dxo && m.dxo[i]) || v; o += T(x, by - 3, val); it.push({ k: 'dx' + i, t: xn(m, i) + '−' + xn(m, i + 1) + '間の寸法', x: x, y: by - 6, r: 12 }); });
    o += T(L + Wd / 2, by + 15, sum(m.xs));
    m.ys.forEach(function (v, j) { const y = (Y(j) + Y(j + 1)) / 2; o += '<text class="sm mid" transform="translate(' + (rx - 3) + ' ' + y.toFixed(1) + ') rotate(-90)">' + v + '</text>'; });
    o += '<text x="' + L + '" y="' + (by + 40) + '" class="lg">' + title + '</text>' + T(L + 4 + title.length * 12.5, by + 40, '1:200', 'sm');
    return { svg: svgOf(o, '0 0 360 ' + (by + 48).toFixed(0)), items: it };
  }
  /* 軸組図(Y通り) */
  function frame(m, j) {
    const L = 40, Tp = 26, k = 226 / sum(m.xs), kv = Math.max(k, 0.0135), nx = m.xs.length + 1, N = m.lv.h.length, tot = m.lv.g + sum(m.lv.h), X = i => L + cum(m.xs, i) * k, Z = z => Tp + (tot - z) * kv, FL = n => m.lv.g + cum(m.lv.h, n);
    const nm = n => (n === N ? 'RFL' : (n + 1) + 'FL'), pre = n => (n === N ? 'R' : String(n + 1)), W = L + sum(m.xs) * k; let o = '';
    o += '<path class="m" d="M' + (L - 26) + ' ' + Z(0) + 'H' + (W + 26) + '"/>';
    for (let i = 0; i < nx; i++) { o += '<path class="c" d="M' + X(i).toFixed(1) + ' ' + (Tp - 6) + 'V' + (Z(-1500) + 6).toFixed(1) + '"/><rect class="s w" x="' + (X(i) - 9).toFixed(1) + '" y="' + Z(-900).toFixed(1) + '" width="18" height="' + (600 * kv).toFixed(1) + '"/><rect class="s w" x="' + (X(i) - 3.5).toFixed(1) + '" y="' + Z(FL(N)).toFixed(1) + '" width="7" height="' + ((FL(N) + 900) * kv).toFixed(1) + '"/>' +
      '<circle class="s w" cx="' + X(i).toFixed(1) + '" cy="' + (Z(-1500) + 15).toFixed(1) + '" r="8"/>' + T(X(i), Z(-1500) + 18, xn(m, i));
      for (let n = 0; n < N; n++) o += T(X(i) + 5, Z((FL(n) + FL(n + 1)) / 2) + 3, (m.kind === 'W' ? '' : (n + 1)) + mk(m.col, i + ',' + j), 'sm'); }
    for (let i = 0; i < nx - 1; i++) { o += '<rect class="s w" x="' + (X(i) + 9).toFixed(1) + '" y="' + Z(-300).toFixed(1) + '" width="' + (X(i + 1) - X(i) - 18).toFixed(1) + '" height="' + (500 * kv).toFixed(1) + '"/>';
      for (let n = 1; n <= N; n++) { const g = mk(m.gx, i + ',' + j), dd = depth(m, g) || 300, top = FL(n) - m.lv.bt; o += '<rect class="s pale" style="stroke:var(--ink)" x="' + (X(i) + 3.5).toFixed(1) + '" y="' + Z(top).toFixed(1) + '" width="' + (X(i + 1) - X(i) - 7).toFixed(1) + '" height="' + (dd * kv).toFixed(1) + '"/>' + T((X(i) + X(i + 1)) / 2, Z(top - dd) + 9, (m.kind === 'W' ? '' : pre(n)) + g); } }
    (m.br || []).forEach(function (b) { if (b[0] !== j) return; const i = b[1]; for (let n = 0; n < N; n++) { const z0 = n ? FL(n) : m.lv.g, z1 = FL(n + 1) - m.lv.bt - depth(m, mk(m.gx, i + ',' + j)); o += '<path class="s" d="M' + (X(i) + 4).toFixed(1) + ' ' + Z(z0).toFixed(1) + 'L' + (X(i + 1) - 4).toFixed(1) + ' ' + Z(z1).toFixed(1) + 'M' + (X(i + 1) - 4).toFixed(1) + ' ' + Z(z0).toFixed(1) + 'L' + (X(i) + 4).toFixed(1) + ' ' + Z(z1).toFixed(1) + '"/>'; } o += T((X(i) + X(i + 1)) / 2 + 12, Z(m.lv.g + m.lv.h[0] / 2), 'V1'); });
    o += T((X(0) + X(1)) / 2, Z(-800) + 11, 'FG1') + T(X(0) - 12, Z(-600) + 3, 'F1', 'sm end');
    for (let n = 0; n <= N; n++) { const y = Z(FL(n)); o += '<path class="s bl" d="M' + (W + 6) + ' ' + y.toFixed(1) + 'h22"/><path class="f" style="fill:var(--blue)" d="M' + (W + 14) + ' ' + y.toFixed(1) + 'l-4-7h8z"/>' + T(W + 31, y - 2, nm(n) + ' GL+' + FL(n), 'sm bt');
      if (n < N) o += '<path class="s" d="M' + (L - 16) + ' ' + y.toFixed(1) + 'V' + Z(FL(n + 1)).toFixed(1) + 'M' + (L - 20) + ' ' + y.toFixed(1) + 'h8M' + (L - 20) + ' ' + Z(FL(n + 1)).toFixed(1) + 'h8"/><text class="sm mid" transform="translate(' + (L - 19) + ' ' + ((y + Z(FL(n + 1))) / 2).toFixed(1) + ') rotate(-90)">' + m.lv.h[n] + '</text>'; }
    o += T(W + 31, Z(0) + 11, 'GL', 'sm bt'); const by = Z(-1500) + 34; let d = 'M' + L + ' ' + by + 'H' + W; for (let i = 0; i < nx; i++) d += 'M' + X(i).toFixed(1) + ' ' + (by - 4) + 'v8'; o += '<path class="s" d="' + d + '"/>';
    m.xs.forEach((v, i) => { o += T((X(i) + X(i + 1)) / 2, by - 3, v); });
    o += '<text x="' + L + '" y="' + (by + 22) + '" class="lg">' + yn(j) + '通り軸組図</text>' + T(L + 100, by + 22, '1:200', 'sm');
    return svgOf(o, '0 0 360 ' + (by + 30).toFixed(0));
  }
  function listHtml(m) { return '<table class="t"><tr>' + m.head.map(h => '<th>' + h + '</th>').join('') + '</tr>' + m.list.map(r => '<tr>' + r.map((c, i) => '<td' + (i === 0 ? ' style="font-weight:900"' : '') + '>' + c + '</td>').join('') + '</tr>').join('') + '</table>'; }
  const flName = m => (m.kind === 'W' ? '2階床伏図' : '2階伏図');
  function sheets(m) { return m.sheets || [[flName(m), framing(m, flName(m)).svg], ['軸組図', frame(m, 0)], ['部材リスト', listHtml(m)]]; }
  function viewer(m, n) { const sh = sheets(m); n = n || 0;
    return '<div class="sheets"><div class="chips">' + sh.map((s, i) => '<button type="button" class="chip" data-sh="' + i + '" aria-pressed="' + (i === n) + '">' + s[0] + '</button>').join('') + '<button type="button" class="chip" data-zoom>拡大</button></div>' +
      '<div class="shv">' + sh.map((s, i) => '<div class="sh"' + (i === n ? '' : ' hidden') + '>' + s[1] + '</div>').join('') + '</div></div>'; }
  /* 読解問題 */
  function readQs(m, n) {
    if (m.qs) return shuf(m.qs).slice(0, n).map(q => Object.assign({ type: 'raw', fig: viewer(m, q.sh || 0) }, q, q.opts ? { kind: 'choice', opts: shuf(q.opts.map((t, i) => ({ h: t, ok: i === 0 }))) } : { kind: 'num' }));
    const nx = m.xs.length + 1, ny = m.ys.length + 1, N = m.lv.h.length, FL = k => m.lv.g + cum(m.lv.h, k), out = [], fl = flName(m);
    const num = (q, ans, unit, exp, sh) => ({ type: 'raw', kind: 'num', q: q, ans: ans, unit: unit, exp: exp, fig: viewer(m, sh || 0) });
    const cho = (q, ok, wrong, exp, sh) => ({ type: 'raw', kind: 'choice', q: q, exp: exp, fig: viewer(m, sh || 0), opts: shuf([ok].concat(shuf(wrong.filter((w, i) => w !== ok && wrong.indexOf(w) === i)).slice(0, 3)).map((t, i) => ({ h: t, ok: i === 0 }))) });
    const secs = k => m.list.filter(r => r[1] === k).map(r => r[2]);
    const gen = [
      function () { const i = rnd(nx - 1); return num(xn(m, i) + '−' + xn(m, i + 1) + '間の寸法は?', m.xs[i], 'mm', fl + 'の下の寸法線を読む。'); },
      function () { const j = rnd(ny - 1); return num(yn(j) + '−' + yn(j + 1) + '間の寸法は?', m.ys[j], 'mm', fl + 'の右の寸法線を読む。Y1が下。'); },
      function () { const i = 1 + rnd(nx - 2), a = cum(m.xs, i + 1); return num(xn(m, 0) + 'から' + xn(m, i + 1) + 'までの寸法は?', a, 'mm', m.xs.slice(0, i + 1).join('+') + '=' + a + '。通り芯間の寸法を足す。'); },
      function () { const i = rnd(nx), j = rnd(ny), c = mk(m.col, i + ',' + j); return m.kind === 'W' ? cho(xn(m, i) + '・' + yn(j) + 'の柱の種類は?(丸で囲まれた柱は?)', c, ['通し柱', '管柱', '間柱', '床束'], '丸で囲んだ柱が通し柱。それ以外は管柱。凡例(リスト)で確かめる。') : cho(xn(m, i) + '・' + yn(j) + 'の柱の符号は?', c, m.list.filter(r => r[1] === '柱').map(r => r[0]).concat(['C3', 'C4', 'SC3']).filter(x => x[0] === c[0]), '通り芯の交点の柱の右下に符号が書いてある。'); },
      function () { const i = rnd(nx), j = rnd(ny), c = mk(m.col, i + ',' + j), r = row(m, c); return cho(xn(m, i) + '・' + yn(j) + 'の柱の断面(部材)は?', r[2], secs('柱').concat(['600×600', '□-300×300×12', '90×90', '900×900']).filter(x => x[0] === r[2][0] || /^\d/.test(x) === /^\d/.test(r[2])), '伏図で符号(' + c + ')を読み、部材リストの同じ符号の行を見る。2段階で読む。', 0); },
      function () { const i = rnd(nx - 1), j = rnd(ny), g = mk(m.gx, i + ',' + j), dd = depth(m, g); return num(yn(j) + '通り、' + xn(m, i) + '−' + xn(m, i + 1) + '間の梁のせい(高さ)は?', dd, 'mm', (m.kind === 'W' ? '梁に書かれた「幅×せい」の後ろの数字。' : '伏図の符号は ' + g + '。リストの断面 ' + row(m, g)[2] + ' から、せいは ' + dd + '。')); },
      function () { const i = rnd(nx), j = rnd(ny - 1), g = mk(m.gy, i + ',' + j), dd = depth(m, g); return num(xn(m, i) + '通り、' + yn(j) + '−' + yn(j + 1) + '間の梁のせい(高さ)は?', dd, 'mm', (m.kind === 'W' ? '梁に書かれた「幅×せい」の後ろの数字。' : '伏図の符号は ' + g + '。リストの断面 ' + row(m, g)[2] + ' から、せいは ' + dd + '。')); },
      function () { const n = 1 + rnd(N); return num((n === N ? 'RFL(屋上の床)' : (n + 1) + 'FL') + 'は、GLからいくつ上?', FL(n), 'mm', '1FL=GL+' + m.lv.g + '。階高 ' + m.lv.h.slice(0, n).join('+') + ' を足して GL+' + FL(n) + '。軸組図の右のレベル表示でも確かめられる。', 1); },
      function () { const n = rnd(N); return num((n + 1) + '階の階高は?', m.lv.h[n], 'mm', '階高は、その階のFLから直上階のFLまで。軸組図の左の寸法。', 1); },
      function () { const i = rnd(nx - 1), g = mk(m.gx, i + ',0'), dd = depth(m, g), a = m.lv.h[0] - m.lv.bt - dd; return num('Y1通り、' + xn(m, i) + '−' + xn(m, i + 1) + '間の2階床梁。梁の下端は1FLから何mm上?(梁天端=2FL−' + m.lv.bt + ')', a, 'mm', '階高' + m.lv.h[0] + '−' + m.lv.bt + '−梁せい' + dd + '=' + a + '。これが梁下の有効高さ。天井やダクトが収まるかの基準になる。', 1); },
      function () { const marks = {}; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const c = mk(m.col, i + ',' + j); marks[c] = (marks[c] || 0) + 1; } const c = pick(Object.keys(marks)); return num((m.kind === 'W' ? c : '符号' + c + 'の柱') + 'は、この伏図に何本ある?', marks[c], '本', '通り芯の交点を1つずつ数える。数量の拾いは、図面に印を付けながら。'); },
      function () { const b = {}; m.sb.forEach(s => { b[s[2]] = (b[s[2]] || 0) + 1; }); const c = pick(Object.keys(b)); return num('小梁(通り芯の間に架かる梁)のうち「' + c + '」は何本?', b[c], '本', '通り芯に乗っていない二重線が小梁。符号ごとに数える。'); },
      function () { if (m.kind === 'W') return num('この建物の横幅(' + xn(m, 0) + '−' + xn(m, nx - 1) + ')は、910mmモジュールで何マス(何P)?', sum(m.xs) / 910, 'P', sum(m.xs) + '÷910=' + sum(m.xs) / 910 + '。1820mm(2P)が1間。'); const i = rnd(nx - 1), j = rnd(ny - 1), key = i + ',' + j; if (m.vd[key]) return gen[0](); const s = mk(m.sl, key), t = +row(m, s)[2].match(/\d+/)[0]; return num(xn(m, i) + '−' + xn(m, i + 1) + '・' + yn(j) + '−' + yn(j + 1) + 'のスラブの厚さは?', t, 'mm', '伏図の符号は ' + s + '。リストで t=' + t + '。'); }
    ];
    shuf(gen.concat(gen)).slice(0, n).forEach(f => out.push(f())); return out;
  }
  /* 照合チェック：設計図と、誤りを仕込んだ施工図 */
  function compare(m) {
    const c = JSON.parse(JSON.stringify(m)), nx = m.xs.length + 1, ny = m.ys.length + 1, errs = {};
    const other = (list, cur) => pick(list.filter(x => x !== cur)), marksOf = k => m.list.filter(r => r[1] === k).map(r => r[0]);
    const muts = shuf([
      function () { const i = rnd(nx - 1); c.dxo = {}; c.dxo[i] = m.xs[i] + pick([-600, -300, 300, 600]); errs['dx' + i] = '設計図は ' + m.xs[i] + '。施工図は ' + c.dxo[i] + ' になっている。合計(' + sum(m.xs) + ')とも合わない。'; },
      function () { const i = rnd(nx), j = rnd(ny), k = i + ',' + j, cur = mk(m.col, k), nw = other(marksOf('柱'), cur); c.col.o[k] = nw; errs['c' + k] = '柱の符号が違う。設計図は ' + cur + '、施工図は ' + nw + '。断面も配筋も変わってしまう。'; },
      function () { const i = rnd(nx - 1), j = rnd(ny), k = i + ',' + j, cur = mk(m.gx, k), nw = other(marksOf('大梁').concat(m.kind === 'W' ? marksOf('梁') : []), cur); c.gx.o[k] = nw; errs['gx' + k] = '梁の符号が違う。設計図は ' + cur + '、施工図は ' + nw + '。'; },
      function () { const i = rnd(nx), j = rnd(ny - 1), k = i + ',' + j, cur = mk(m.gy, k), nw = other(marksOf('大梁').concat(m.kind === 'W' ? marksOf('梁') : []), cur); c.gy.o[k] = nw; errs['gy' + k] = '梁の符号が違う。設計図は ' + cur + '、施工図は ' + nw + '。'; },
      function () { const n = rnd(m.sb.length); c.sb[n].off = 1; errs['sb' + n] = '設計図にある小梁 ' + m.sb[n][2] + ' が、施工図では抜けている。'; },
      function () { const i = 1 + rnd(nx - 2); c.xn = m.xs.map((v, n) => 'X' + (n + 1)).concat(['X' + nx]); c.xn[i] = 'X' + i; errs['bx' + i] = '通り芯の符号が重複。X' + i + ' が2つあり、X' + (i + 1) + ' がない。'; }
    ]).slice(0, 4);
    if (m.kind === 'W') c.col.o = Object.assign({}, m.col.o);
    muts.forEach(f => f());
    const a = framing(m, flName(m)), b = framing(c, flName(m));
    return { design: a.svg, work: b.svg, items: b.items, errs: errs };
  }
  return { sheets: sheets, viewer: viewer, readQs: readQs, compare: compare, framing: framing, frame: frame };
})();
