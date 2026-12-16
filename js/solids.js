'use strict';
/* 立体当て：高さの表(奥→手前の行、左→右の列)で立体を決め、三面図・アイソメ・断面を自動で描く */
const SOLIDS = [
  [[2, 2, 2], [1, 1, 1]], [[1, 1, 1], [2, 2, 2]], [[2, 1, 1], [2, 1, 1]], [[1, 1, 2], [1, 1, 2]],
  [[3, 2, 1], [3, 2, 1]], [[1, 2, 3], [1, 2, 3]], [[2, 2, 2], [2, 0, 2]], [[2, 0, 2], [2, 2, 2]],
  [[2, 2, 2], [2, 0, 0]], [[2, 2, 2], [0, 0, 2]], [[1, 3, 1], [1, 1, 1]], [[1, 1, 1], [1, 3, 1]],
  [[3, 1, 1], [1, 1, 1]], [[1, 1, 3], [1, 1, 1]], [[1, 1, 1], [3, 1, 1]], [[1, 1, 1], [1, 1, 3]],
  [[2, 2, 2], [1, 2, 1]], [[1, 2, 1], [2, 2, 2]], [[2, 1, 2], [2, 1, 2]], [[1, 2, 1], [1, 2, 1]],
  [[2, 1, 2], [1, 1, 1]], [[3, 3, 1], [3, 1, 1]], [[1, 3, 3], [1, 1, 3]], [[3, 2, 2], [1, 1, 2]],
  [[3, 3, 3], [2, 2, 2], [1, 1, 1]], [[1, 1, 1], [1, 2, 1], [1, 1, 1]], [[2, 2, 2], [2, 1, 2], [2, 2, 2]],
  [[0, 2, 0], [2, 2, 2], [0, 2, 0]], [[3, 1, 1], [1, 2, 1], [1, 1, 1]], [[2, 2, 3], [1, 2, 2], [1, 1, 2]],
  [[3, 3, 3], [3, 1, 1], [3, 1, 0]], [[1, 2, 3], [0, 1, 2], [0, 0, 1]]
];
const Solid = (function () {
  const U = 15, S = 17;
  const H = (s, x, y) => (s[y] && s[y][x]) || 0;
  const dm = function (s) { let nz = 0; s.forEach(r => r.forEach(v => { if (v > nz) nz = v; })); return { nx: s[0].length, ny: s.length, nz: nz }; };
  const rnd = n => Math.floor(Math.random() * n);
  const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  /* 投影ごとの奥行き表(-1は空)。行は上から下 */
  function top(s) { return s.map(r => r.map(v => v > 0 ? v : -1)); }
  function front(s) { const d = dm(s), g = []; for (let z = d.nz - 1; z >= 0; z--) { const row = []; for (let x = 0; x < d.nx; x++) { let v = -1; for (let y = d.ny - 1; y >= 0; y--) if (H(s, x, y) > z) { v = y; break; } row.push(v); } g.push(row); } return g; }
  function right(s) { const d = dm(s), g = []; for (let z = d.nz - 1; z >= 0; z--) { const row = []; for (let i = 0; i < d.ny; i++) { const y = d.ny - 1 - i; let v = -1; for (let x = d.nx - 1; x >= 0; x--) if (H(s, x, y) > z) { v = x; break; } row.push(v); } g.push(row); } return g; }
  function section(s, r) { const d = dm(s), g = []; for (let z = d.nz - 1; z >= 0; z--) { const row = []; for (let x = 0; x < d.nx; x++) { let v = -1; if (H(s, x, r) > z) v = 99; else for (let y = r - 1; y >= 0; y--) if (H(s, x, y) > z) { v = y; break; } row.push(v); } g.push(row); } return g; }
  /* 奥行き表を線画に。奥行きが変わる所に線が出る */
  function gridSvg(g, ox, oy) {
    const R = g.length, C = g[0].length, at = (r, c) => (r < 0 || c < 0 || r >= R || c >= C) ? -1 : g[r][c]; let fill = '', cut = '', d = '', dk = '';
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const v = g[r][c]; if (v === -1) continue; const x = ox + c * U, y = oy + r * U;
      if (v === 99) cut += 'M' + x + ' ' + y + 'h' + U + 'v' + U + 'h' + (-U) + 'z'; else fill += 'M' + x + ' ' + y + 'h' + U + 'v' + U + 'h' + (-U) + 'z'; }
    for (let r = 0; r <= R; r++) for (let c = 0; c <= C; c++) {
      const a = at(r, c), up = at(r - 1, c), lf = at(r, c - 1), x = ox + c * U, y = oy + r * U;
      if (c < C && a !== up) { if (a === 99 || up === 99) dk += 'M' + x + ' ' + y + 'h' + U; else d += 'M' + x + ' ' + y + 'h' + U; }
      if (r < R && a !== lf) { if (a === 99 || lf === 99) dk += 'M' + x + ' ' + y + 'v' + U; else d += 'M' + x + ' ' + y + 'v' + U; }
    }
    return (fill ? '<path d="' + fill + '" style="fill:#fff;stroke:none"/>' : '') + (cut ? '<path d="' + cut + '" style="fill:var(--blue-soft);stroke:none"/>' : '') +
      (d ? '<path class="m" d="' + d + '" style="stroke-linecap:square"/>' : '') + (dk ? '<path class="k" d="' + dk + '" style="stroke-linecap:square"/>' : '');
  }
  function viewSvg(g) { return svgOf(gridSvg(g, 8, 8), '0 0 ' + (g[0].length * U + 16) + ' ' + (g.length * U + 16)); }
  function threeSvg(s) {
    const t = top(s), f = front(s), r = right(s), gap = 20, fw = f[0].length * U, th = t.length * U, fh = f.length * U, W = fw + gap + r[0].length * U + 16, Ht = th + gap + fh + 30;
    return svgOf(gridSvg(t, 8, 8) + gridSvg(f, 8, 8 + th + gap) + gridSvg(r, 8 + fw + gap, 8 + th + gap) +
      '<text x="' + (12 + fw) + '" y="' + (4 + th) + '" class="sm gt">平面図</text><text x="8" y="' + (Ht - 6) + '" class="sm gt">正面図</text><text x="' + (8 + fw + gap) + '" y="' + (Ht - 6) + '" class="sm gt">右側面図</text>', '0 0 ' + W + ' ' + Ht);
  }
  /* アイソメ。手前(行の最後)が左下、右(列の最後)が右下に見える */
  function isoSvg(s, arrow) {
    const d = dm(s), P = (x, y, z) => [(x - y) * 0.866 * S, (x + y) * 0.5 * S - z * S], pts = [], out = [];
    const poly = (a, col) => '<path d="M' + a.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z" style="fill:' + col + ';stroke:none"/>';
    const seg = (a, b) => '<path class="s" style="stroke-width:1.3;stroke-linecap:round" d="M' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + 'L' + b[0].toFixed(1) + ' ' + b[1].toFixed(1) + '"/>';
    const cubes = [];
    for (let y = 0; y < d.ny; y++) for (let x = 0; x < d.nx; x++) for (let z = 0; z < H(s, x, y); z++) cubes.push([x, y, z]);
    cubes.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]) || a[2] - b[2]);
    cubes.forEach(function (c) {
      const x = c[0], y = c[1], z = c[2], h = H(s, x, y);
      if (z === h - 1) { const q = [P(x, y, z + 1), P(x + 1, y, z + 1), P(x + 1, y + 1, z + 1), P(x, y + 1, z + 1)]; q.forEach(p => pts.push(p)); out.push(poly(q, '#fff'));
        if (H(s, x, y - 1) !== h) out.push(seg(q[0], q[1])); if (H(s, x + 1, y) !== h) out.push(seg(q[1], q[2])); if (H(s, x, y + 1) !== h) out.push(seg(q[2], q[3])); if (H(s, x - 1, y) !== h) out.push(seg(q[3], q[0])); }
      if (H(s, x + 1, y) <= z) { const q = [P(x + 1, y, z), P(x + 1, y + 1, z), P(x + 1, y + 1, z + 1), P(x + 1, y, z + 1)]; q.forEach(p => pts.push(p)); out.push(poly(q, '#B9CDE6'));
        if (!(z > 0 && H(s, x + 1, y) <= z - 1)) out.push(seg(q[0], q[1])); if (!(h > z + 1)) out.push(seg(q[2], q[3]));
        if (!(H(s, x, y - 1) > z && H(s, x + 1, y - 1) <= z)) out.push(seg(q[3], q[0])); if (!(H(s, x, y + 1) > z && H(s, x + 1, y + 1) <= z)) out.push(seg(q[1], q[2])); }
      if (H(s, x, y + 1) <= z) { const q = [P(x, y + 1, z), P(x + 1, y + 1, z), P(x + 1, y + 1, z + 1), P(x, y + 1, z + 1)]; q.forEach(p => pts.push(p)); out.push(poly(q, '#E3ECF7'));
        if (!(z > 0 && H(s, x, y + 1) <= z - 1)) out.push(seg(q[0], q[1])); if (!(h > z + 1)) out.push(seg(q[2], q[3]));
        if (!(H(s, x - 1, y) > z && H(s, x - 1, y + 1) <= z)) out.push(seg(q[3], q[0])); if (!(H(s, x + 1, y) > z && H(s, x + 1, y + 1) <= z)) out.push(seg(q[1], q[2])); }
    });
    if (arrow) { const a = P(d.nx / 2, d.ny + 1.7, 0), b = P(d.nx / 2, d.ny + 0.5, 0); pts.push([a[0] - 16, a[1] + 14]);
      out.push('<path class="m r" d="M' + a[0] + ' ' + a[1] + 'L' + b[0] + ' ' + b[1] + 'M' + (b[0] - 7) + ' ' + (b[1] + 1) + 'L' + b[0] + ' ' + b[1] + 'L' + (b[0] - 2) + ' ' + (b[1] + 7) + '"/><text x="' + (a[0] - 14) + '" y="' + (a[1] + 12) + '" class="sm rt">正面</text>'); }
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min.apply(0, xs) - 8, y0 = Math.min.apply(0, ys) - 8;
    return svgOf(out.join(''), [x0, y0, Math.max.apply(0, xs) - x0 + 8, Math.max.apply(0, ys) - y0 + 8].map(v => v.toFixed(0)).join(' '));
  }
  const sig = g => JSON.stringify(g), tri = s => sig(top(s)) + sig(front(s)) + sig(right(s));
  function others(s, key, n) { const k0 = key(s), seen = {}; seen[k0] = 1; const out = [];
    shuf(SOLIDS).sort((a, b) => (dm(a).ny === dm(s).ny ? 0 : 1) - (dm(b).ny === dm(s).ny ? 0 : 1)).forEach(function (o) { const k = key(o); if (!seen[k] && out.length < n) { seen[k] = 1; out.push(o); } }); return out; }
  const raw = (q, fig, opts, exp) => ({ type: 'raw', kind: 'choice', pic: true, q: q, fig: fig, opts: shuf(opts), exp: exp });
  function qThree() { const s = SOLIDS[rnd(SOLIDS.length)];
    return raw('この三面図(第三角法)が表す立体はどれ?', threeSvg(s), [s].concat(others(s, tri, 3)).map((o, i) => ({ h: isoSvg(o), ok: i === 0, label: '黄色で示した立体' })),
      '平面図で「上から見た区切り」、正面図と右側面図で「高さの段」を読み、3つとも合う立体を選ぶ。1つの図だけで決めないのがコツ。'); }
  function qView() { const s = SOLIDS[rnd(SOLIDS.length)], v = [['平面図(上から見た図)', top], ['正面図', front], ['右側面図', right]][rnd(3)], key = o => sig(v[1](o));
    return raw('この立体の「' + v[0] + '」はどれ? 赤い矢印が正面です。', isoSvg(s, true), [s].concat(others(s, key, 3)).map((o, i) => ({ h: viewSvg(v[1](o)), ok: i === 0, label: '黄色で示した図' })),
      '見る方向に対して奥行きが変わる所(段差・へこみ)に線が出る。同じ面の中には線は出ない。隠れ線は省略している。'); }
  function qSection() {
    let s, r, g; for (let n = 0; n < 40; n++) { s = SOLIDS[rnd(SOLIDS.length)]; r = rnd(s.length); g = section(s, r); if (sig(g).indexOf('99') > 0) break; }
    const seen = {}, opts = [{ h: viewSvg(g), ok: true, label: '黄色で示した断面図' }]; seen[sig(g)] = 1;
    const cand = []; for (let i = 0; i < s.length; i++) if (i !== r) cand.push(section(s, i)); cand.push(section(s.map(row => row.slice().reverse()), r)); cand.push(front(s));
    shuf(SOLIDS).forEach(o => { if (o[0].length === s[0].length) cand.push(section(o, Math.min(r, o.length - 1))); });
    cand.forEach(function (c) { const k = sig(c); if (!seen[k] && opts.length < 4) { seen[k] = 1; opts.push({ h: viewSvg(c), ok: false, label: '黄色で示した断面図' }); } });
    const t = top(s), w = t[0].length * U, y = 8 + r * U + U / 2;
    const plan = svgOf(gridSvg(t, 26, 12) + '<path class="c r" style="stroke-width:1.6" d="M6 ' + y + 'H' + (w + 46) + '"/><path class="m r" d="M10 ' + y + 'v-12m-4 5l4-5l4 5M' + (w + 42) + ' ' + y + 'v-12m-4 5l4-5l4 5"/>' +
      '<text x="2" y="' + (y + 12) + '" class="sm rt">A</text><text x="' + (w + 44) + '" y="' + (y + 12) + '" class="sm rt">A</text>', '0 0 ' + (w + 56) + ' ' + (t.length * U + 30));
    return raw('左の立体を、右の平面図のA−A線で切り、矢印の方向(奥)を見た断面図はどれ?', '<div class="row" style="align-items:center">' + isoSvg(s, true) + plan + '</div>', opts,
      '切った所(切り口)は太い線と色で、その奥に見える部分は細めの線で描く。切断線より手前にある部分は、断面図には出てこない。'); }
  /* 屋根 */
  const ROOFS = (function () {
    const W = 4, D = 3, Hh = 1.5, R = 1.3, F = (w) => [[0, D, 0], [w, D, 0], [w, D, Hh], [0, D, Hh]], Rw = (w) => [[w, 0, 0], [w, D, 0], [w, D, Hh], [w, 0, Hh]];
    const gable = yr => ({ w: W, f: [[F(W), 'f'], [[[W, 0, 0], [W, D, 0], [W, D, Hh], [W, yr, Hh + R], [W, 0, Hh]], 'r'], [[[0, 0, Hh], [W, 0, Hh], [W, yr, Hh + R], [0, yr, Hh + R]], 't'], [[[0, D, Hh], [W, D, Hh], [W, yr, Hh + R], [0, yr, Hh + R]], 't']] });
    const a = D / 2;
    return [
      Object.assign(gable(D / 2), { n: '切妻屋根', e: '棟から2方向へ流れる。屋根伏図は、中央に棟の線が1本。妻側の立面は三角形(家の形)になる。' }),
      Object.assign(gable(D * 0.3), { n: '招き屋根', e: '切妻の棟を片側に寄せた形。屋根伏図の棟の線が中央からずれ、流れの長さが左右で違う。' }),
      { n: '寄棟屋根', w: W, e: '4方向へ流れる。屋根伏図は、棟の両端から四隅へ隅棟(斜めの線)が出る。どの面の立面にも三角の壁(妻)は出ない。',
        f: [[F(W), 'f'], [Rw(W), 'r'], [[[0, 0, Hh], [W, 0, Hh], [W - a, a, Hh + R], [a, a, Hh + R]], 't'], [[[0, 0, Hh], [0, D, Hh], [a, a, Hh + R]], 't'], [[[W, 0, Hh], [W, D, Hh], [W - a, a, Hh + R]], 't'], [[[0, D, Hh], [W, D, Hh], [W - a, a, Hh + R], [a, a, Hh + R]], 't']] },
      { n: '方形屋根', w: D, e: '正方形の平面で、4つの面が1点(頂点)に集まる。屋根伏図は対角線の×になる。',
        f: [[F(D), 'f'], [Rw(D), 'r'], [[[0, 0, Hh], [D, 0, Hh], [a, a, Hh + R]], 't'], [[[0, 0, Hh], [0, D, Hh], [a, a, Hh + R]], 't'], [[[D, 0, Hh], [D, D, Hh], [a, a, Hh + R]], 't'], [[[0, D, Hh], [D, D, Hh], [a, a, Hh + R]], 't']] },
      { n: '片流れ屋根', w: W, e: '1方向だけに流れる。屋根伏図には棟の線がなく、水の流れる向きの矢印が1つだけ。',
        f: [[F(W), 'f'], [[[W, 0, 0], [W, D, 0], [W, D, Hh], [W, 0, Hh + R]], 'r'], [[[0, D, Hh], [W, D, Hh], [W, 0, Hh + R], [0, 0, Hh + R]], 't']] },
      { n: '陸屋根', w: W, flat: 1, e: '平らな屋根(ろくやね)。周囲にパラペットが回るので、屋根伏図は二重の四角になる。実際は排水口へ1/50〜1/100の水勾配がある。',
        f: [[F(W), 'f'], [Rw(W), 'r'], [[[0, 0, Hh], [W, 0, Hh], [W, D, Hh], [0, D, Hh]], 't']] }
    ];
    })();
  function roofIso(r) { const s = 26, P = p => [(p[0] - p[1]) * 0.866 * s, (p[0] + p[1]) * 0.5 * s - p[2] * s], col = { f: '#E3ECF7', r: '#B9CDE6', t: '#fff' };
    const fs = r.f.map(f => ({ f: f, k: f[0].reduce((a, p) => a + p[0] + p[1] + p[2], 0) / f[0].length })).sort((a, b) => a.k - b.k); let o = '', pts = [];
    fs.forEach(function (x) { const q = x.f[0].map(P); q.forEach(p => pts.push(p)); o += '<path class="s" style="stroke-width:1.3;stroke-linejoin:round;fill:' + col[x.f[1]] + '" d="M' + q.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z"/>'; });
    if (r.flat) { const q = [[0.3, 0.3, 1.5], [r.w - 0.3, 0.3, 1.5], [r.w - 0.3, 2.7, 1.5], [0.3, 2.7, 1.5]].map(P); o += '<path class="s" d="M' + q.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z"/>'; }
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min.apply(0, xs) - 6, y0 = Math.min.apply(0, ys) - 6;
    return svgOf(o, [x0, y0, Math.max.apply(0, xs) - x0 + 6, Math.max.apply(0, ys) - y0 + 6].map(v => v.toFixed(0)).join(' ')); }
  function roofPlan(r) { const s = 24, m = 10; let o = '<rect class="k" x="' + m + '" y="' + m + '" width="' + r.w * s + '" height="' + 3 * s + '" style="fill:#fff"/>';
    r.f.forEach(function (f) { if (f[1] !== 't') return; const p = f[0]; o += '<path class="s" d="M' + p.map(q => (m + q[0] * s) + ' ' + (m + q[1] * s)).join('L') + 'Z"/>';
      const u = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], v = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (n[2] < 0) n = n.map(x => -x);
      const L = Math.hypot(n[0], n[1]); if (L < 0.01) return; const cx = m + p.reduce((a, q) => a + q[0], 0) / p.length * s, cy = m + p.reduce((a, q) => a + q[1], 0) / p.length * s, dx = n[0] / L, dy = n[1] / L;
      o += '<path class="s bl" d="M' + (cx - dx * 8).toFixed(1) + ' ' + (cy - dy * 8).toFixed(1) + 'L' + (cx + dx * 8).toFixed(1) + ' ' + (cy + dy * 8).toFixed(1) + 'M' + (cx + dx * 8 - dx * 4 - dy * 3).toFixed(1) + ' ' + (cy + dy * 8 - dy * 4 + dx * 3).toFixed(1) + 'L' + (cx + dx * 8).toFixed(1) + ' ' + (cy + dy * 8).toFixed(1) + 'L' + (cx + dx * 8 - dx * 4 + dy * 3).toFixed(1) + ' ' + (cy + dy * 8 - dy * 4 - dx * 3).toFixed(1) + '"/>'; });
    if (r.flat) o += '<rect class="s" x="' + (m + 6) + '" y="' + (m + 6) + '" width="' + (r.w * s - 12) + '" height="' + (3 * s - 12) + '"/>';
    return svgOf(o, '0 0 ' + (r.w * s + 2 * m) + ' ' + (3 * s + 2 * m)); }
  function qRoof() { const r = ROOFS[rnd(ROOFS.length)], oth = shuf(ROOFS.filter(x => x !== r)).slice(0, 3), toPlan = rnd(2) === 0;
    return toPlan ? raw('この建物の屋根伏図(屋根を真上から見た図)はどれ? 青い矢印は水が流れる向き。', roofIso(r), [r].concat(oth).map((x, i) => ({ h: roofPlan(x), ok: i === 0, label: x.n })), r.n + '。' + r.e)
      : raw('この屋根伏図の建物はどれ? 青い矢印は水が流れる向き。', roofPlan(r), [r].concat(oth).map((x, i) => ({ h: roofIso(x), ok: i === 0, label: x.n })), r.n + '。' + r.e); }
  const many = (f, n) => { const a = []; for (let i = 0; i < n; i++) a.push(f()); return a; };
  return { three: n => many(qThree, n), view: n => many(qView, n), section: n => many(qSection, n), roof: n => many(qRoof, n), mix: n => many(() => [qThree, qView, qSection, qRoof][rnd(4)](), n),
    iso: isoSvg, threeSvg: threeSvg, roofs: ROOFS, roofIso: roofIso, roofPlan: roofPlan };
})();
