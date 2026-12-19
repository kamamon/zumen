'use strict';
/* 工事案件：機器の据付工事を、見積 → 計画(施工図・据付座標図・吊搬図) → 手配(道工具・搬入) → 調整(元請け・下請け) → 施工管理 → 精算、まで担当する。
   Job.defs に工事の案件を足す(def.trk === 'w')。歩掛・単価・クレーンの性能表・契約条件は、学習用の架空の数値 */
(function () {
  const D = Job._d, T = Job._t, f = D.f, ln = D.ln, pa = D.pa, rc = D.rc, ci = D.ci, tx = D.tx, dot = D.dot, dh = D.dh, dvt = D.dvt, bal = D.bal, THIN = D.THIN, T1 = D.T1, rnd = D.rnd, pick = D.pick, shuf = D.shuf;
  const kg = v => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + 'kg';
  const r1 = v => Math.round(v * 10) / 10;
  const raw = (q, right, wrongs, exp, more) => Object.assign({ type: 'raw', kind: 'choice', q: q, opts: shuf([right].concat(wrongs).map((t, i) => ({ h: String(t), ok: i === 0 }))), exp: exp }, more || {});
  const num = (q, ans, unit, exp) => ({ type: 'raw', kind: 'num', q: q, ans: ans, unit: unit, exp: exp });
  const tbl = (head, rows) => '<table class="t doc"><tr>' + head.map(h => '<th>' + h + '</th>').join('') + '</tr>' + rows.map(r => '<tr>' + r.map((c, i) => '<td' + (i === 0 ? ' class="k"' : '') + '>' + c + '</td>').join('') + '</tr>').join('') + '</table>';

  /* ── 機器(質量と外形)、歩掛、単価、クレーン、ワイヤ ── */
  const EQ = {
    pump: { rot: true, mass: [320, 480, 650, 900, 1300], l: [1100, 1300, 1500, 1700, 1900], w: [450, 500, 600, 650, 750], h: [600, 700, 800, 900, 1000] },
    tank: { rot: false, mass: [600, 900, 1400, 2200, 3000], l: [900, 1100, 1300, 1500, 1700], w: [900, 1100, 1300, 1500, 1700], h: [1700, 1900, 2200, 2400, 2600] },
    fan: { rot: true, mass: [250, 400, 700, 1100, 1600], l: [1000, 1200, 1400, 1600, 1800], w: [900, 1000, 1200, 1400, 1500], h: [1000, 1200, 1400, 1600, 1800] },
    panel: { rot: false, mass: [180, 260, 350, 500, 700], l: [800, 1000, 1200, 1600, 2000], w: [400, 500, 600, 600, 800], h: [1900, 2100, 2300, 2300, 2300] }
  };
  const RATE = 2.8, CRANE_DAY = 6, TOOLS = 3, TRUCK = 5;   // 万円
  const bu = {   // 歩掛(人工)
    inst: m => (m <= 500 ? 1 : m <= 1000 ? 1.5 : m <= 2000 ? 2.5 : 4), align: rot => (rot ? 1 : 0.5), grout: 0.5, carry: m => (m <= 1000 ? 0.5 : 1), common: 2 };
  const CRANES = [['16t ラフタークレーン', [8.0, 5.0, 3.4, 2.4, 1.8, 1.3]], ['25t ラフタークレーン', [12.0, 8.0, 5.6, 4.0, 3.0, 2.3]], ['50t ラフタークレーン', [22.0, 15.0, 10.5, 7.8, 6.0, 4.7]]], RADII = [4, 6, 8, 10, 12, 14];
  const WIRES = [[9, 4.0], [10, 4.9], [12, 7.1], [14, 9.7], [16, 12.6], [18, 16.0]];   // 径mm, 破断荷重t

  /* ── 現場を1つ作る ── */
  function mkSite(def) {
    const a = pick([6000, 7000, 8000]), b = pick([6000, 7000, 8000]), c = pick([9000, 10000]), xs = [0, a, a + b], no = 101 + rnd(8) * 10;
    const eq = def.eq.map(function (kind, i) {
      const E = EQ[kind], mi = rnd(E.mass.length - (def.big ? 0 : 1)), sp = T.mkSpec(kind, no + i);
      return { kind: kind, sp: sp, tag: sp.tag, kn: sp.kn, rot: E.rot, mass: E.mass[mi], l: E.l[mi], w: E.w[mi], h: E.h[mi] };
    });
    eq.forEach(function (e, i) {
      e.gi = i % 2;
      // 図で寸法と文字が重ならないよう、手前の列(Y1側)と奥の列(Y2側)に分けて置く
      if (i < 2) { e.dx = pick([1500, 1600, 1800, 2000]); e.dy = pick([2400, 2500, 2600]); }
      else { e.dx = eq[i - 2].dx + 2000; e.dy = c - 3500 + pick([0, 200]); }
      e.X = xs[e.gi] + e.dx; e.Y = e.dy; e.EL = e.sp.H;
      e.nin = [bu.inst(e.mass), bu.align(e.rot), bu.grout, bu.carry(e.mass)];
    });
    const hv = eq.slice().sort((p, q) => q.mass - p.mass)[0], ninku = r1(eq.reduce((s, e) => s + e.nin[0] + e.nin[1] + e.nin[2] + e.nin[3], 0) + bu.common);
    // 搬入口：いちばん重い機器が、通れる/幅が足りない/高さが足りない のどれか
    const needW = Math.min(hv.l, hv.w) + 200, needH = hv.h + 250, DW = [900, 1200, 1500, 1800, 2000, 2400], DH = [2000, 2100, 2400, 2700, 3000];
    const wOk = DW.filter(v => v >= needW)[0] || needW + 200, hOk = DH.filter(v => v >= needH)[0] || needH + 200, wNg = DW.filter(v => v < needW).pop(), hNg = DH.filter(v => v < needH).pop();
    let fit = pick(['ok', 'ok', 'w', 'h']);
    if (fit === 'w' && !wNg) fit = hNg ? 'h' : 'ok';
    if (fit === 'h' && !hNg) fit = wNg ? 'w' : 'ok';
    const door = { w: fit === 'w' ? wNg : wOk, h: fit === 'h' ? hNg : hOk };
    return { xs: xs, ys: [0, c], eq: eq, hv: hv, ninku: ninku, door: door, fit: fit, needW: needW, needH: needH, floor: 500, crew: pick([2, 3, 4]), cd: def.cd || 1 };
  }
  /* 吊り計画(いちばん重い機器を、搬入口の前へ荷下ろしする) */
  function mkLift(site) {
    for (let t = 0; t < 40; t++) {
      const gear = pick([150, 200, 250]), R = pick([8, 10, 12]), load = site.hv.mass + gear, ri = RADII.indexOf(R);
      const ci_ = CRANES.findIndex(c => load <= c[1][ri] * 1000 * 0.8); if (ci_ < 0) continue;
      const rated = CRANES[ci_][1][ri], pct = load / (rated * 1000) * 100, fr = pct - Math.floor(pct); if (fr > 0.4 && fr < 0.6) continue;
      const tens = Math.round(load / 2 * 1.16), wi = WIRES.findIndex(w => w[1] * 1000 / 6 >= tens);
      return { tag: site.hv.tag, kn: site.hv.kn, mass: site.hv.mass, gear: gear, R: R, load: load, ci: ci_, crane: CRANES[ci_][0], rated: rated, ratio: Math.round(pct), ang: 60, tens: tens, wire: WIRES[wi][0], wi: wi, boom: [19, 24, 30][ci_] };
    }
    return null;
  }

  /* ── 文書：工事仕様書、歩掛・単価表、吊り計画の条件、注文の条件 ── */
  function siteDoc(run) {
    const s = run.site, con = run.con, xn = ['X1', 'X2', 'X3'];
    return '<p class="dochead">機器据付工事 仕様書<br><small>発注者：' + run.def.c + '　元請け：' + con.c + '　' + con.w + '</small></p>' +
      tbl(['項目', '内容'], [['工事の範囲', '機器の搬入、据付、芯出し、アンカーボルトの固定、グラウト。<b>配管・電気の接続は別途工事</b>'], ['作業の条件', '電源は元請けが支給(100V・200V)。<b>溶接作業なし、高所作業なし</b>(すべて床の上の作業)。クレーンで搬入口の前に荷下ろしし、建屋の中は<b>横引き</b>(チルローラー)で運ぶ'],
        ['通り芯', 'X1〜X2：' + s.xs[1] + '、X2〜X3：' + (s.xs[2] - s.xs[1]) + '、Y1〜Y2：' + s.ys[1] + '。<b>原点はX1通りとY1通りの交点</b>。X方向は東が＋、Y方向は北が＋'], ['高さの基準', 'FL±0(1階の床仕上げ面)'],
        ['搬入口', 'X1通りの側。幅 ' + s.door.w + ' × 高さ ' + s.door.h + '。通すときは、機器の両側に100ずつ、上に100の余裕を取る。台車の高さは150'], ['床の許容荷重', s.floor + 'kg/m²'], ['作業員', '据付工 ' + s.crew + '人の班']]) +
      '<p class="dochead" style="font-size:.95rem">機器表</p>' + tbl(['機器番号', '名称', '質量', '外形(長さ×幅×高さ)', '種別'], s.eq.map(e => [e.tag, e.kn, kg(e.mass), e.l + '×' + e.w + '×' + e.h, e.rot ? '回転機' : '静止機器'])) +
      '<p class="dochead" style="font-size:.95rem">配置計画(機器の中心)</p>' + tbl(['機器番号', 'X方向', 'Y方向', '基礎天端'], s.eq.map(e => [e.tag, xn[e.gi] + '通りから東へ ' + e.dx, 'Y1通りから北へ ' + e.dy, 'FL+' + e.EL]));
  }
  function rateDoc(run) {
    const s = run.site;
    return '<p class="dochead">当社の歩掛・単価表<br><small>見積と実行予算に使う。学習用の数値</small></p>' +
      tbl(['作業', '条件', '歩掛'], [['据付(基礎への据付、仮固定)', '質量500kg以下', '1.0人工/台'], ['', '500kg超〜1t', '1.5人工/台'], ['', '1t超〜2t', '2.5人工/台'], ['', '2t超', '4.0人工/台'], ['芯出し・レベル調整', '回転機', '1.0人工/台'], ['', '静止機器', '0.5人工/台'],
        ['アンカー固定・グラウト', 'すべて', '0.5人工/台'], ['搬入・横引き', '質量1t以下', '0.5人工/台'], ['', '1t超', '1.0人工/台'], ['段取り・片付け', '工事ごと', '2.0人工/一式']]) +
      tbl(['費目', '単価'], [['労務費', RATE + '万円/人工'], ['クレーン(オペレーター付き)', CRANE_DAY + '万円/日。この工事は ' + s.cd + '日'], ['道工具の損料', TOOLS + '万円/一式'], ['運搬費(機器の横持ち、道工具の運搬)', TRUCK + '万円/一式'],
        ['現場管理費', '担当の計画工数 ' + run.plan + 'h × 0.8万円 ＝ ' + r1(run.plan * 0.8) + '万円']]) +
      '<div class="con"><h4>見積の組み方</h4><p>直接工事費 ＝ 労務費 ＋ 機械・道工具費(クレーン＋道工具の損料) ＋ 運搬費<br>見積金額 ＝ (直接工事費 ＋ 現場管理費) × 1.25。<b>1万円未満は切り上げ</b></p></div>';
  }
  function liftDoc(run) {
    const p = run.lp;
    return '<p class="dochead">吊り計画の条件<br><small>クレーンの性能表は学習用の数値。実際は、機種ごとの定格総荷重表を使う</small></p>' +
      tbl(['項目', '内容'], [['吊る機器', p.tag + ' ' + p.kn + '　' + kg(p.mass)], ['吊具(フック、ワイヤロープ、シャックル)', kg(p.gear)], ['作業半径', p.R + 'm(旋回の中心から、吊り荷の中心まで)'], ['玉掛け', '2本2点吊り。吊り角度は60°以内'],
        ['当社の基準', '<b>負荷率 80%以下</b>(吊り荷重÷定格総荷重)。アウトリガーは<b>最大張出し</b>、敷板を敷く。ワイヤロープの<b>安全係数 6以上</b>。合図者を1人決め、吊り荷の下と旋回の範囲は<b>立入禁止</b>']]) +
      '<p class="dochead" style="font-size:.95rem">定格総荷重表(アウトリガー最大張出し。単位 t)</p>' + tbl(['作業半径'].concat(CRANES.map(c => c[0].replace(' ラフタークレーン', ''))), RADII.map((r, i) => [r + 'm'].concat(CRANES.map(c => c[1][i].toFixed(1))))) +
      '<p class="dochead" style="font-size:.95rem">ワイヤロープの破断荷重</p>' + tbl(['径'].concat(WIRES.map(w => 'φ' + w[0])), [['破断荷重(t)'].concat(WIRES.map(w => w[1].toFixed(1)))]) +
      '<div class="con"><h4>計算のしかた</h4><p>吊り荷重 ＝ 機器の質量 ＋ 吊具の質量<br>負荷率 ＝ 吊り荷重 ÷ 定格総荷重 × 100<br>2本吊りの1本あたりの張力 ＝ 吊り荷重 ÷ 2 × 張力係数(吊り角度60°で1.16)<br>使えるワイヤ：破断荷重 ÷ 6 が、張力以上</p></div>';
  }
  function orderDoc(run) {
    const con = run.con, a = (n, t, b) => '<h4>第' + n + '条(' + t + ')</h4><p>' + b + '</p>';
    return '<p class="dochead">注文書の条件(抜粋)<br><small>注文者(元請け)：' + con.c + '　受注者：当社</small></p><div class="con">' +
      a(1, '工事の内容', '仕様書のとおり、機器の搬入と据付を行う。配管・電気の接続は含まない。') + a(2, '請負代金', '金 ' + con.fee + '万円(消費税別)。') + a(3, '工期', '着工の日から<b>' + con.days + '日</b>。') +
      a(4, '変更・追加', '元請けの指示による変更・追加は、<b>書面(指示書)</b>により、代金と工期を協議して定める。口頭の指示だけでは着手しない。') +
      a(5, '支給・貸与', '電源と仮設の照明は元請けが支給する。クレーン、道工具、養生材は受注者が手配する。') +
      a(6, '安全衛生', '作業員は、<b>新規入場者教育</b>を受けてから作業する。受注者は、毎日の<b>作業間連絡調整の会議</b>に出席する。クレーン作業と搬入は、<b>前日までに</b>元請けに届け出て、時間と場所の調整を受ける。') +
      a(7, '検査', '据付精度の検査は、元請けの立会いで行い、記録を提出する。') + a(8, '下請け', '工事の一部を下請けに出すときは、書面で契約し、元請けに届け出る。') +
      a(9, '廃棄物', '梱包材と残材は、元請けの定める分別のきまりに従って、指定の場所に集める。') + a(10, '遅延', '受注者の責任で工期に遅れたときは、遅れ1日につき請負代金の<b>' + con.ld + '%</b>を支払う(上限 ' + con.cap + '%)。') + '</div>';
  }

  /* ── 見積(人工を拾う → 労務費 → 直接工事費 → 見積金額) ── */
  function estQs(run) {
    const s = run.site, e = run.est;
    const parts = s.eq.map(q => q.tag + '：据付' + q.nin[0] + '＋芯出し' + q.nin[1] + '＋グラウト' + q.nin[2] + '＋搬入' + q.nin[3]).join('、');
    return [
      num('歩掛表と機器表から、この工事の人工の合計は何人工?(段取り・片付けを含む)', s.ninku, '人工', parts + '、段取り・片付け' + bu.common + '。合計 ' + s.ninku + '人工。質量の区分と、回転機か静止機器かを、機器表で1台ずつ確かめる。'),
      num('人工の合計は ' + s.ninku + '人工。労務費は何万円?', e.A, '万円', s.ninku + '人工 × ' + RATE + '万円 ＝ ' + e.A + '万円。'),
      num('労務費は ' + e.A + '万円。直接工事費(労務費＋機械・道工具費＋運搬費)は何万円?', e.direct, '万円', '機械・道工具費はクレーン ' + CRANE_DAY + '×' + s.cd + '日 ＋ 道工具 ' + TOOLS + ' ＝ ' + e.B + '万円。運搬費 ' + TRUCK + '万円。' + e.A + '＋' + e.B + '＋' + TRUCK + ' ＝ ' + e.direct + '万円。'),
      num('直接工事費は ' + e.direct + '万円、現場管理費は ' + e.Dm + '万円。見積金額は何万円?(1万円未満は切り上げ)', e.total, '万円', '(' + e.direct + '＋' + e.Dm + ')×1.25 ＝ ' + r1((e.direct + e.Dm) * 1.25) + '。切り上げて ' + e.total + '万円。')
    ];
  }

  /* ── 据付座標図 ── */
  function coordSheet(site, d) {
    const tot = site.xs[2], c = site.ys[1], s = Math.min(292 / tot, 176 / c), ox = 56, oy = 262, PX = x => ox + x * s, PY = y => oy - y * s, n = site.eq.length;
    const items = [], hot = (k, x, y, t, w, h) => items.push({ k: k, x: f(x), y: f(y), r: 13, w: w, h: h, t: t });
    let o = rc(6, 6, 388, 488, 'm', 'fill:#fff');
    // 通り芯とスパン
    site.xs.forEach(function (x, i) { o += ln(PX(x), 40, PX(x), oy + 16, 'c', T1) + bal(PX(x), 30, 'X' + (i + 1)); });
    site.ys.forEach(function (y, i) { o += ln(34, PY(y), PX(tot) + 16, PY(y), 'c', T1) + bal(24, PY(y), 'Y' + (i + 1)); });
    o += dh(PX(0), PX(site.xs[1]), 54, d.sp[0]) + dh(PX(site.xs[1]), PX(tot), 54, d.sp[1]) + dvt(PX(tot) + 28, PY(c), oy, d.sp[2]);
    hot('sp0', (PX(0) + PX(site.xs[1])) / 2, 50, 'X1〜X2の通り芯の間隔'); hot('sp1', (PX(site.xs[1]) + PX(tot)) / 2, 50, 'X2〜X3の通り芯の間隔'); hot('sp2', PX(tot) + 26, (PY(c) + oy) / 2, 'Y1〜Y2の通り芯の間隔');
    o += ci(ox, oy, 3, 'f') + tx(ox + 6, oy + 13, '原点(0, 0)') + pa('M' + (ox + 62) + ' ' + (oy + 10) + 'h20l-4 -2.6m4 2.6l-4 2.6', 's', 'fill:none') + tx(ox + 86, oy + 13, 'X(東)');
    o += '<g transform="rotate(10 18 24)">' + pa('M18 13L22 31L18 27.5L14 31Z', 'f') + '</g>' + tx(27, 22, 'N', 'sm gt');
    // 機器
    site.eq.forEach(function (e, i) {
      const de = d.eq[i], cx = PX(e.X), cy = PY(e.Y), w = Math.max(18, Math.min(34, e.l * s)), h = Math.max(11, Math.min(34, e.w * s)), gx = PX(site.xs[e.gi]);
      const up = i >= 2, dy0 = up ? cy - h / 2 - 14 : cy + h / 2 + 14;
      o += rc(cx - w / 2, cy - h / 2, w, h, 'm', 'stroke-width:2;fill:#EEF3F8') + ln(cx - w / 2 - 6, cy, cx + w / 2 + 6, cy, 'c', THIN) + ln(cx, cy - h / 2 - 6, cx, cy + h / 2 + 6, 'c', THIN) + tx(cx, cy - h / 2 - (up ? 27 : 9), e.tag, 'sm mid', 0, 'font-weight:900');
      o += ln(cx, up ? cy - h / 2 - 7 : cy + h / 2 + 7, cx, up ? dy0 - 3 : dy0 + 3, 's', THIN) + dh(gx, cx, dy0, de.dx) + ln(cx + w / 2 + 7, cy, cx + w / 2 + 17, cy, 's', THIN) + dvt(cx + w / 2 + 14, cy, oy, de.dy);
      hot('dx' + i, (gx + cx) / 2, dy0 - 4, e.tag + ' の、通り芯からの寸法(X方向)'); hot('dy' + i, cx + w / 2 + 12, (cy + oy) / 2, e.tag + ' の、通り芯からの寸法(Y方向)');
    });
    // 座標表
    const ty = 296, rh = 17, col = [34, 124, 204, 284, 366], hd = ['機器番号', 'X', 'Y', '基礎天端'];
    o += tx(34, ty - 6, '据付座標表(機器の中心。単位 mm)', '');
    for (let r = 0; r <= n; r++) for (let k = 0; k < 4; k++) {
      const x = col[k], w = col[k + 1] - x, y = ty + r * rh, e = r ? site.eq[r - 1] : null, de = r ? d.eq[r - 1] : null, v = r ? [e.tag, de.X, de.Y, 'FL+' + de.EL][k] : hd[k];
      o += rc(x, y, w, rh, 's', (r && k ? 'fill:#fff;' : 'fill:#EEF2F5;') + THIN) + tx(x + w / 2, y + 12, v, r && k ? 'mid' : 'sm mid');
      if (r && k) hot(['', 'X', 'Y', 'EL'][k] + (r - 1), x + w / 2, y + rh / 2, e.tag + ' の' + ['', 'X座標', 'Y座標', '基礎天端の高さ'][k] + '(表)', w, rh);
    }
    const ny = ty + (n + 1) * rh + 16;
    o += tx(34, ny, '注記', 'sm gt') + tx(40, ny + 13, '1. 座標は、機器の中心を示す。高さは、基礎天端をFLからの寸法で示す。', 'sm') + tx(40, ny + 25, '2. 墨出しは通り芯から行い、機器どうしの間隔を実測して確かめる。', 'sm');
    const by = 440;
    o += rc(34, by, 332, 38, 'm', 'stroke-width:1.6;fill:#fff') + ln(34, by + 19, 366, by + 19, 's', THIN) + ln(74, by, 74, by + 38, 's', THIN) + ln(230, by + 19, 230, by + 38, 's', THIN) + ln(270, by + 19, 270, by + 38, 's', THIN);
    o += tx(54, by + 13, '図名', 'sm mid gt') + tx(80, by + 13.5, '据付座標図', '') + tx(54, by + 32, '原点', 'sm mid gt') + tx(80, by + 32, 'X1通りとY1通りの交点', 'sm') + tx(250, by + 32, '尺度', 'sm mid gt') + tx(276, by + 32, '1:100　単位 mm', 'sm');
    return { svg: svgOf(o, '0 0 400 500'), items: items, vb: [400, 500] };
  }
  function mkCoord(site, ne) {
    const d = { sp: [site.xs[1], site.xs[2] - site.xs[1], site.ys[1]], eq: site.eq.map(e => ({ dx: e.dx, dy: e.dy, X: e.X, Y: e.Y, EL: e.EL })) }, errs = {}, cand = [];
    const xn = ['X1', 'X2', 'X3'];
    site.eq.forEach(function (e, i) {
      const de = d.eq[i], base = site.xs[e.gi], how = xn[e.gi] + '通りは原点から ' + base + '。そこから東へ ' + e.dx + ' なので、X座標は ' + e.X + '。';
      cand.push(['X' + i, function () { de.X = e.gi > 0 && rnd(3) ? e.dx : e.X + pick([-500, 500, 1000]); return how + '表は ' + de.X + (de.X === e.dx ? '。通り芯までの距離を足していない。' : '。') + '座標の誤りは、機器が丸ごと違う場所に据わる誤りになる。'; }]);
      cand.push(['Y' + i, function () { de.Y = e.Y + pick([-500, 500]); return '配置計画では、Y1通りから北へ ' + e.dy + '。Y座標は ' + e.Y + '。表は ' + de.Y + '。'; }]);
      cand.push(['EL' + i, function () { de.EL = pick([100, 150, 200, 250, 300].filter(v => v !== e.EL)); return '配置計画では、基礎天端は FL+' + e.EL + '。表は FL+' + de.EL + '。高さが違えば、配管をつなぐ高さが合わなくなる。'; }]);
      cand.push(['dx' + i, function () { de.dx = e.dx + pick([-500, 500]); return '配置計画では、' + xn[e.gi] + '通りから東へ ' + e.dx + '。図の寸法は ' + de.dx + '。座標表(X=' + e.X + ')とも合わない。'; }]);
      cand.push(['dy' + i, function () { de.dy = e.dy + pick([-500, 500]); return '配置計画では、Y1通りから北へ ' + e.dy + '。図の寸法は ' + de.dy + '。座標表(Y=' + e.Y + ')とも合わない。'; }]);
    });
    cand.push(['sp1', function () { d.sp[1] = d.sp[1] + pick([-1000, 1000]); return '仕様書では、X2〜X3は ' + (site.xs[2] - site.xs[1]) + '。図は ' + d.sp[1] + '。通り芯の間隔が違うと、その先の座標がすべてずれる。'; }]);
    const used = {};
    shuf(cand).forEach(function (cnd) { const m = cnd[0].replace(/^[a-zA-Z]+/, ''), g = /^(X|dx)/.test(cnd[0]) ? 'x' + m : /^(Y|dy)/.test(cnd[0]) ? 'y' + m : cnd[0]; if (Object.keys(errs).length >= ne || used[g]) return; used[g] = 1; errs[cnd[0]] = cnd[1](); });
    const sh = coordSheet(site, d);
    return { svg: sh.svg, items: sh.items, errs: errs, vb: sh.vb };
  }
  function coordQs(site) {
    const e = site.eq.filter(q => q.gi === 1)[0] || site.eq[0], a = site.eq[0], b = site.eq[1], xn = ['X1', 'X2', 'X3'];
    return [
      num(e.tag + ' の中心のX座標は何mm?(原点はX1通りとY1通りの交点)', e.X, 'mm', xn[e.gi] + '通りは、原点から ' + site.xs[e.gi] + '。そこから東へ ' + e.dx + '。' + site.xs[e.gi] + '＋' + e.dx + ' ＝ ' + e.X + '。'),
      num(a.tag + ' と ' + b.tag + ' の中心の間隔は、X方向で何mm?', Math.abs(b.X - a.X), 'mm', a.tag + ' のX座標は ' + a.X + '、' + b.tag + ' は ' + b.X + '。差は ' + Math.abs(b.X - a.X) + '。現地では、この間隔を実測して、座標の出し間違いを確かめる。')
    ];
  }

  /* ── 吊搬図(クレーン作業計画図) ── */
  function liftSheet(p, d) {
    const items = [], hot = (k, x, y, t, w, h) => items.push({ k: k, x: f(x), y: f(y), r: 14, w: w, h: h, t: t });
    const cxC = 92, G = 268, tipx = cxC + d.radd * 18, tipy = 58, half = d.ang / 2 * Math.PI / 180, ly = 216, hy = ly - 24 / Math.tan(half);
    let o = rc(6, 6, 388, 508, 'm', 'fill:#fff') + tx(384, 22, '立面図', 'end');
    o += ln(20, G, 380, G, 'm'); for (let x = 28; x < 376; x += 18) o += pa('M' + x + ' ' + (G + 2) + 'l-4 6m7 -6l-4 6', 's', THIN);
    // クレーン
    o += ln(cxC, 196, cxC, G + 30, 'c', T1) + rc(52, 240, 80, 14, 's', 'stroke-width:1.4;fill:#fff') + ci(66, 260, 7, 's', 'fill:#fff') + ci(118, 260, 7, 's', 'fill:#fff') + rc(72, 222, 46, 18, 's', 'stroke-width:1.4;fill:#fff') + rc(104, 208, 15, 14, 's', 'fill:#fff');
    o += ln(40, 250, 144, 250, 's', 'stroke-width:2.4') + ln(41, 250, 41, G - 3, 's', 'stroke-width:2.4') + ln(143, 250, 143, G - 3, 's', 'stroke-width:2.4') + rc(35, G - 4, 12, 4, 'f') + rc(137, G - 4, 12, 4, 'f');
    if (d.plate) o += rc(27, G, 28, 3.5, 's', 'fill:#D5DCE2;stroke-width:1') + rc(129, G, 28, 3.5, 's', 'fill:#D5DCE2;stroke-width:1') + ln(30, G + 4, 26, G + 13, 's', THIN) + tx(12, G + 23, '敷板(鉄板)');
    hot('plate', 41, G + 3, 'アウトリガーの下の敷板');
    const bx = 86, by = 226, ang = Math.atan2(tipy - by, tipx - bx) * 180 / Math.PI;
    o += ln(bx, by, tipx, tipy, 's', 'stroke-width:5') + ln(bx, by, tipx, tipy, 's', 'stroke:#fff;stroke-width:2.4') + tx((bx + tipx) / 2 - 6, (by + tipy) / 2 - 8, 'ブーム ' + p.boom + 'm', 'sm mid', f(ang));
    o += tx(22, 40, p.crane, '');
    // 吊り荷
    o += ln(tipx, tipy, tipx, hy - 6, 's', T1) + ci(tipx, hy - 3, 3, 's', 'stroke-width:1.6;fill:#fff') + ln(tipx, hy, tipx - 24, ly, 's', 'stroke-width:1.3') + ln(tipx, hy, tipx + 24, ly, 's', 'stroke-width:1.3');
    o += rc(tipx - 28, ly, 56, 36, 'm', 'stroke-width:2;fill:#EEF3F8') + tx(tipx, ly + 16, p.tag, 'sm mid', 0, 'font-weight:900') + tx(tipx, ly + 28, kg(d.mass), 'sm mid');
    o += pa('M' + f(tipx - 9) + ' ' + f(hy + 15.6) + 'A18 18 0 0 0 ' + f(tipx + 9) + ' ' + f(hy + 15.6), 's', 'fill:none;' + THIN) + tx(tipx - 30, hy + 8, '吊り角度 ' + d.ang + '°', 'sm end');
    hot('ang', tipx - 56, hy + 5, '吊り角度');
    o += ln(tipx, ly + 40, tipx, G + 30, 's', THIN) + dh(cxC, tipx, G + 27, '作業半径 ' + d.radd.toFixed(1) + 'm'); hot('radd', (cxC + tipx) / 2, G + 23, '図の作業半径', 96, 16);
    if (d.keep) o += pa('M' + f(tipx - 46) + ' ' + (G - 1) + 'l4 -9l4 9zM' + f(tipx + 38) + ' ' + (G - 1) + 'l4 -9l4 9z', 'r', 'fill:#D7263D') + ln(tipx - 42, G - 8, tipx + 42, G - 8, 'r', 'stroke-width:1.2;stroke-dasharray:4 3') + tx(tipx + 32, ly + 30, '立入禁止', 'sm rt');
    hot('keep', tipx + 44, G - 8, '立入禁止の範囲');
    const sx = tipx - 72;
    if (d.sig) o += ci(sx, G - 30, 4, 's', 'stroke-width:1.4;fill:#fff') + pa('M' + sx + ' ' + (G - 26) + 'v13l-5 13m5 -13l5 13M' + (sx - 7) + ' ' + (G - 20) + 'l7 -3l8 -8', 's', 'stroke-width:1.4;fill:none') + tx(sx, G - 40, '合図者', 'sm mid');
    hot('sig', sx, G - 22, '合図者の位置');
    // 吊り計画表
    const rows = [['クレーン', p.crane + '(ブーム ' + p.boom + 'm)', null], ['アウトリガー', d.otr, 'otr'], ['吊る機器', p.tag + ' ' + p.kn + '　' + kg(d.mass), 'mass'], ['吊具(フック・ワイヤ等)', kg(p.gear), null], ['吊り荷重(合計)', kg(d.load), 'load'], ['作業半径', d.rad.toFixed(1) + 'm', 'rad'],
      ['定格総荷重(その半径での値)', d.rated.toFixed(1) + 't', 'rated'], ['負荷率', d.ratio + '%(基準 80%以下)', 'ratio'], ['ワイヤロープ', '2本2点吊り　φ' + d.wire + '(安全係数6以上)', 'wire']];
    const ty = 322, rh = 15.5, nm = { otr: 'アウトリガーの張出し', mass: '吊る機器の質量', load: '吊り荷重(合計)', rad: '表の作業半径', rated: '定格総荷重', ratio: '負荷率', wire: 'ワイヤロープの径' };
    o += tx(34, ty - 6, '吊り計画表', '');
    rows.forEach(function (r, i) { const y = ty + i * rh; o += rc(34, y, 136, rh, 's', 'fill:#EEF2F5;' + THIN) + rc(170, y, 196, rh, 's', 'fill:#fff;' + THIN) + tx(39, y + 11, r[0], 'sm') + tx(176, y + 11.5, r[1], 'sm'); if (r[2]) hot(r[2], 268, y + rh / 2, nm[r[2]], 196, rh); });
    const by2 = 472;
    o += rc(34, by2, 332, 20, 'm', 'stroke-width:1.6;fill:#fff') + ln(74, by2, 74, by2 + 20, 's', THIN) + tx(54, by2 + 13.5, '図名', 'sm mid gt') + tx(80, by2 + 14, '吊搬図(クレーン作業計画図)　' + p.tag + ' の荷下ろし', 'sm');
    return { svg: svgOf(o, '0 0 400 520'), items: items, vb: [400, 520] };
  }
  function mkLiftReview(p, ne) {
    const d = { radd: p.R, rad: p.R, ang: p.ang, mass: p.mass, load: p.load, rated: p.rated, ratio: p.ratio, wire: p.wire, otr: '最大張出し', plate: true, keep: true, sig: true }, errs = {}, ri = RADII.indexOf(p.R);
    const cand = [
      ['otr', function () { d.otr = '中間張出し'; return '定格総荷重表は、アウトリガー最大張出しのときの値。中間張出しでは、吊れる荷重がずっと小さくなる。当社の基準も最大張出し。'; }],
      ['load', function () { d.load = p.mass; return '吊り荷重は、機器 ' + kg(p.mass) + ' ＋ 吊具 ' + kg(p.gear) + ' ＝ ' + kg(p.load) + '。表は ' + kg(p.mass) + ' で、吊具を足していない。'; }],
      ['rated', function () { d.rated = CRANES[p.ci][1][ri - 1]; return '作業半径 ' + p.R + 'm の定格総荷重は ' + p.rated.toFixed(1) + 't。表の ' + d.rated.toFixed(1) + 't は、半径 ' + RADII[ri - 1] + 'm の欄の値。半径を小さく読むと、吊れない荷を吊ることになる。'; }],
      ['ratio', function () { d.ratio = Math.round(p.mass / (p.rated * 1000) * 100) === p.ratio ? p.ratio - 9 : Math.round(p.mass / (p.rated * 1000) * 100); return '負荷率は ' + kg(p.load) + ' ÷ ' + p.rated.toFixed(1) + 't × 100 ＝ ' + p.ratio + '%。表は ' + d.ratio + '%。'; }],
      ['radd', function () { d.radd = p.R + (p.R >= 12 ? -2 : 2); return '吊り計画の作業半径は ' + p.R + 'm。図の寸法は ' + d.radd + 'm。図と表が食い違うと、クレーンを据える位置が決まらない。'; }],
      ['ang', function () { d.ang = pick([90, 120]); return '吊り角度は60°以内が基準。図は ' + d.ang + '°。角度が開くほど、ワイヤ1本にかかる力が大きくなる(90°で1.41倍、120°で2倍)。'; }],
      ['wire', function () { const w = WIRES[Math.max(0, p.wi - 1 - (p.wi === 0 ? 0 : rnd(1)))]; d.wire = p.wi === 0 ? 6 : w[0]; return '1本あたりの張力は 約' + kg(p.tens) + '。安全係数6を満たすには、破断荷重が ' + r1(p.tens * 6 / 1000) + 't以上のワイヤ(φ' + p.wire + '以上)が要る。図は φ' + d.wire + '。'; }],
      ['mass', function () { d.mass = p.mass + pick([-300, -200, 200]); return '機器表では、' + p.tag + ' の質量は ' + kg(p.mass) + '。図と表は ' + kg(d.mass) + '。質量の取り違えは、吊り計画の全体を狂わせる。'; }],
      ['plate', function () { d.plate = false; return 'アウトリガーの下に、敷板(鉄板)が描かれていない。地盤が沈むと、クレーンが倒れる。当社の基準でも敷板が要る。'; }],
      ['keep', function () { d.keep = false; return '立入禁止の範囲が示されていない。吊り荷の下と旋回の範囲には、人を入れない。区画の方法を図に示す。'; }],
      ['sig', function () { d.sig = false; return '合図者の位置が示されていない。合図は1人に決め、運転者から見える位置に立つ。'; }]
    ];
    shuf(cand).slice(0, ne).forEach(function (c) { errs[c[0]] = c[1](); });
    const sh = liftSheet(p, d);
    return { svg: sh.svg, items: sh.items, errs: errs, vb: sh.vb };
  }
  function liftQs(p) {
    const ri = RADII.indexOf(p.R), names = CRANES.map(c => c[0]);
    return [
      num('吊り荷重(機器の質量＋吊具の質量)は何kg?', p.load, 'kg', kg(p.mass) + ' ＋ ' + kg(p.gear) + ' ＝ ' + kg(p.load) + '。吊具を足し忘れると、負荷率を小さく見てしまう。'),
      raw('吊り荷重 ' + kg(p.load) + '、作業半径 ' + p.R + 'm。負荷率80%以下で吊れる、いちばん小さいクレーンは?', names[p.ci], names.filter((n, i) => i !== p.ci), '半径 ' + p.R + 'm の定格総荷重は、' + CRANES.map(c => c[0].replace(' ラフタークレーン', '') + 'が' + c[1][ri].toFixed(1) + 't').join('、') + '。80%は ' + CRANES.map(c => r1(c[1][ri] * 0.8) + 't').join('、') + '。' + r1(p.load / 1000) + 't が入る、いちばん小さい機種を選ぶ。'),
      num(p.crane + 'で、作業半径 ' + p.R + 'm の定格総荷重は ' + p.rated.toFixed(1) + 't。吊り荷重 ' + kg(p.load) + ' の負荷率は何%?(小数点以下は四捨五入)', p.ratio, '%', kg(p.load) + ' ÷ ' + kg(p.rated * 1000) + ' × 100 ＝ ' + r1(p.load / (p.rated * 1000) * 100) + '。四捨五入して ' + p.ratio + '%。'),
      raw('2本2点吊り、吊り角度60°。1本あたりの張力は 約' + kg(p.tens) + '。安全係数6を満たす、いちばん細いワイヤロープは?', 'φ' + p.wire, shuf(WIRES.filter(w => w[0] !== p.wire)).slice(0, 2).map(w => 'φ' + w[0]), '破断荷重÷6 が、張力以上になる径を選ぶ。φ' + p.wire + ' は ' + WIRES[p.wi][1].toFixed(1) + 't ÷ 6 ＝ 約' + kg(WIRES[p.wi][1] * 1000 / 6) + '。' + (p.wi > 0 ? '1つ細い φ' + WIRES[p.wi - 1][0] + ' は 約' + kg(WIRES[p.wi - 1][1] * 1000 / 6) + ' で足りない。' : 'いちばん細い径で足りる。'))
    ];
  }

  /* ── 道工具の手配(要るものだけを選ぶ) ── */
  function toolList(site) {
    const anyRot = site.eq.some(e => e.rot), heavy = site.hv.mass > 1000, t = [];
    const add = (n, need, why) => t.push({ n: n, need: need, why: why });
    add('玉掛けワイヤロープ・シャックル', true, 'クレーンで荷下ろしする。吊り計画で決めた径のものを用意する。');
    add('介錯ロープ', true, '吊り荷の振れと回転を、離れた所から止める。');
    add('敷板(鉄板)', true, 'アウトリガーの下と、横引きの通り道の養生に使う。');
    add('チルローラー(重量物用のコロ)', true, '建屋の中は横引きで運ぶ(仕様書の作業の条件)。');
    add('爪付きジャッキ', true, '機器を持ち上げて、ローラーやライナーを出し入れする。');
    add(heavy ? 'チェーンブロック 3t' : 'チェーンブロック 1t', true, '基礎の上での位置合わせと吊り上げに使う。いちばん重い機器は ' + kg(site.hv.mass) + '。');
    add(heavy ? 'チェーンブロック 0.5t' : 'チェーンブロック 5t', false, heavy ? 'いちばん重い機器は ' + kg(site.hv.mass) + '。容量が足りない道具は、持ち込んではいけない。' : 'いちばん重い機器は ' + kg(site.hv.mass) + '。大きすぎる道具は、損料と運搬の無駄。');
    add('レベル(水準器)・水準測量器', true, '基礎の高さと、機器の水平を測る。');
    add('トランシット・墨出し器', true, '据付座標図の座標を、床に墨で出す。');
    add('ライナー(調整用の鋼板)', true, '高さと水平の調整に使う。');
    add('ダイヤルゲージ', anyRot, anyRot ? '回転機(ポンプ・送風機)の軸の芯出しに使う。' : 'この工事は静止機器だけ。軸の芯出しはない。');
    add('トルクレンチ', true, 'アンカーボルトを、決めた力で締める。');
    add('グラウト用の型枠・こて・練り混ぜの道具', true, 'グラウトまでが工事の範囲。');
    add('溶接機', false, '仕様書に「溶接作業なし」とある。火気の届けも要らない。');
    add('高所作業車', false, '仕様書に「高所作業なし」とある。');
    add('発電機', false, '電源は元請けが支給する(注文書 第5条)。');
    add('パイプねじ切り機', false, '配管の接続は別途工事。範囲の外。');
    return shuf(t);
  }

  /* ── 搬入・搬出 ── */
  function carryQs(run, n) {
    const s = run.site, hv = s.hv, fitT = { ok: '通れる', w: '幅が足りない', h: '高さが足りない' }, area = r1(hv.l * hv.w / 1e6), per = Math.round(hv.mass / area);
    const ord = s.eq.slice().sort((a, b) => b.X - a.X || b.mass - a.mass);
    const qs = [
      { type: 'raw', kind: 'order', q: '搬入口はX1通りの側にある。奥(X座標が大きい側)に据える機器から、先に入れる。搬入する順に並べると?', items: ord.map(e => e.tag + '(X=' + e.X + ')'), exp: '手前に先に据えると、奥へ運ぶ通り道がふさがる。奥から順に入れる。搬入の順は、据付座標図を見て決める。' },
      raw('いちばん重い ' + hv.tag + '(外形 ' + hv.l + '×' + hv.w + '×' + hv.h + ')を、台車に載せて搬入口(幅 ' + s.door.w + ' × 高さ ' + s.door.h + ')に通す。余裕は両側100ずつ、上に100。台車の高さは150。', fitT[s.fit], Object.keys(fitT).filter(k => k !== s.fit).map(k => fitT[k]),
        '必要な幅は ' + Math.min(hv.l, hv.w) + '＋200 ＝ ' + s.needW + '(搬入口 ' + s.door.w + ')。必要な高さは ' + hv.h + '＋150＋100 ＝ ' + s.needH + '(搬入口 ' + s.door.h + ')。' + (s.fit === 'ok' ? '通れる。' : '通れない。横に倒せるか、開口を広げられるか、分割できるかを、見積の前に元請け・メーカーと決める。')),
      raw(hv.tag + '(' + kg(hv.mass) + '、底面 ' + r1(hv.l / 1000) + 'm×' + r1(hv.w / 1000) + 'm)を床に直接置くと、約' + per + 'kg/m²。床の許容荷重は ' + s.floor + 'kg/m²。どうする?', '鉄板や角材で荷重を広げる計画にして、元請けに床の強さを確認する', ['短い時間なので、そのまま通す', '機器を傾けて、床に当たる面を小さくする'],
        hv.mass + 'kg ÷ ' + area + 'm² ＝ 約' + per + 'kg/m²。' + (per > s.floor ? '許容を超える。' : '数字の上では許容の内でも、ローラーの下には力が集まる。') + '荷重は、広い面で受けて分散させる。床を傷めれば、元請けと発注者への弁償になる。'),
      raw('クレーン作業と搬入の日が決まった。元請けへの手続きは?', '前日までに届け出て、時間・場所・車両の通り道の調整を受ける', ['当日の朝、現場に着いてから伝える', '自社の作業なので、届け出は要らない'], '注文書 第6条。搬入口や通路は、他の業者も使う。黙って始めると、車両が重なって、どちらも作業できなくなる。'),
      raw('据付が終わった。梱包材、養生材、残った材料は?', '元請けの分別のきまりに従って、指定の場所に集める', ['現場のすみにまとめて置いて帰る', '近くのごみ置き場に出す'], '注文書 第9条。建設工事で出る廃棄物は、元請けが排出事業者として処理する。分別のきまりは現場ごとに違うので、搬入の前に確かめる。'),
      raw('搬出のとき、借りたクレーンと道工具は?', '数と傷みを確かめて、決めた日に返す。延長するなら、先に連絡する', ['使い終わった物から、そのまま置いておく', '次の現場で使うかもしれないので、返さずに持っておく'], '返す日を過ぎれば、損料が延びる。数が合わなければ、弁償になる。道工具は、持ち込むときと持ち出すときに、同じ表で数える。')
    ];
    return qs.slice(0, 2).concat(shuf(qs.slice(2)).slice(0, Math.max(0, n - 2)));
  }

  /* ── 元請け・下請けとの調整 ── */
  const SUBEV = [
    { q: '元請けの工程会議で、建築の床の仕上げが3日遅れると知らされた。据付は、その床の上で行う。', ok: '工程の変更を書面(議事録)で確認し、下請けとクレーンの手配の日を変える', ng: ['予定どおりの日に、作業員とクレーンを入れる', '何も決めずに、連絡が来るまで待つ'],
      exp: '床ができていなければ、据え付けられない。予定どおり入れば、作業員とクレーンが1日むだになる(手待ち)。遅れの原因が元請けの側にあることを、記録に残す。', gain: { slack: 6, t: '工程の変更を書面で確認した' }, loss: { y: 8.6, t: '手待ち(作業員とクレーンが空振り)' } },
    { q: '下請けの職長に、現場で口頭で頼んだ。「ついでに、この架台も据えておいて」。金額の話はしていない。', ok: '作業の内容と金額を書面にして、合意してから作業させる', ng: ['口頭で頼んだまま、作業を進めさせる', '後でまとめて、こちらの言い値で精算する'],
      exp: '建設工事の請負は、内容と代金を書面で取り交わす(建設業法)。口頭のままだと、後で金額でもめ、下請けとの信頼を失う。自分が元請けにしてほしくないことを、下請けにしない。', gain: { trust: 1 }, loss: { y: 2.8, trust: -1, t: '下請けと、追加の金額でもめた' } },
    { q: '搬入の通り道と保守スペースに、配管業者の資材が仮置きされている。明日は搬入の日。', ok: '元請けの作業間連絡調整の会議で伝え、元請けから片付けを指示してもらう', ng: ['自分たちで資材を動かして、通り道をつくる', '配管業者の職長に、直接どなり込む'],
      exp: '他の業者の資材を勝手に動かすと、壊したときの責任を負う。業者の間の調整は、元請けの仕事。会議の場で、日と場所を示して頼む。', gain: {}, loss: { y: 2.8, trust: -1, t: '他の業者の資材を勝手に動かした' } },
    { q: '下請けの作業員のうち2人が、この現場は今日が初めて。朝から吊り作業がある。', ok: '新規入場者教育を受けさせ、玉掛けの資格証を確かめてから作業に入れる', ng: ['時間がないので、教育は昼休みに回して作業を始める', '経験者だと聞いたので、確かめずに作業に入れる'],
      exp: '注文書 第6条。教育を受けていない人を入れると、現場から退場させられることがある。つり上げ荷重1t以上のクレーンの玉掛けは、技能講習を修了した人しかできない(クレーン等安全規則)。', gain: { trust: 1 }, loss: { y: 2.8, trust: -2, t: '教育・資格の確認もれで、作業を止められた' } },
    { q: '元請けの担当者から頼まれた。「ついでに、隣の古いポンプも外して運び出しておいて」。仕様書の範囲には入っていない。', ok: '範囲の外なので、見積りを出し、書面の指示をもらってから行う', ng: ['付き合いなので、サービスで行う', '範囲の外なので、できないと断る'],
      exp: '注文書 第4条。追加は、書面の指示で、代金と工期を決める。無償で受ければ人工だけが出ていき、断れば仕事を逃す。', gain: { fee: 0.1, y: 4.2, t: '追加工事の指示書をもらった' }, loss: { y: 5.6, t: '範囲外の作業を無償で引き受けた' } },
    { q: '下請けの職長から電話が来た。「基礎のアンカーの箱抜きの位置が、図面と50mm違います」。', ok: '作業を止めて実測し、写真と寸法を付けて、元請けに書面で報告して指示を受ける', ng: ['機器のベースの孔を、現場であけ直させる', '図面のほうを、現地に合わせて直しておく'],
      exp: '基礎は、建築の側の工事。こちらの判断で機器や図面を変えると、責任がこちらに移る。事実を記録して、元請けに判断を求める。直すための費用と日数も、書面で残す。', gain: { slack: 4, t: '基礎の食い違いを書面で報告した' }, loss: { y: 5.6, trust: -1, t: '基礎の食い違いを、自分の判断で処理した' } },
    { q: '据付図が改訂された(改訂A)。下請けには、もう改訂0の図面を渡してある。', ok: '改訂Aを渡して、変わった所を説明し、古い図面を回収する', ng: ['メールで新しい図面を送っておく', '大きな変更ではないので、口頭で伝える'],
      exp: '古い版の図面が現場に残ることが、いちばん高くつく誤り。渡す、説明する、回収する、までが配布。だれに、いつ、どの版を渡したかを、表に残す。', gain: {}, loss: { y: 5.6, t: '古い版の図面で施工して、やり直した' } },
    { q: '下請けから出た見積りが、実行予算より2割高かった。', ok: '範囲と数量を突き合わせて、食い違いを直し、理由のある金額で協議する', ng: ['理由を聞かずに、予算の金額で発注すると伝える', '高いので、何も言わずに別の業者に切り替える'],
      exp: '高い見積りには、範囲の読み違いや、こちらが伝えていない条件があることが多い。一方的に低い金額を押し付けることは、法律でも禁じられている(建設業法)。', gain: { y: -1.4, t: '下請けと範囲をそろえて、金額がまとまった' }, loss: { trust: -2, y: 1.4, t: '下請けへの発注でもめた' } },
    { q: '明日、クレーンで荷下ろしをする。同じ時間に、建築の業者も、同じ場所で資材を揚げたいと言っている。', ok: '作業間連絡調整の会議で、時間と場所を分けてもらい、決まったことを下請けに伝える', ng: ['先に場所を取るために、朝早くからクレーンを据える', 'お互い様なので、同じ時間に並んで作業する'],
      exp: '吊り荷の下と旋回の範囲に、他の業者を入れてはいけない。時間か場所を分けるのは、元請けの調整。決まったことは、朝礼で作業員の全員に伝える。', gain: { trust: 1 }, loss: { y: 6, trust: -2, t: 'クレーン作業が他の業者と重なり、中止になった' } },
    { q: '下請けの職長から、工事が半分終わった所で、出来高の請求が来た。', ok: '現地で出来高を確かめ、契約で決めた日に支払う手続きをする', ng: ['全部終わるまで、支払いを待ってもらう', '請求どおりの金額を、確かめずに支払う'],
      exp: '下請けは、人を雇って仕事をしている。決めた支払いを遅らせれば、次の工事に来てもらえない。確かめずに払えば、こちらの原価が狂う。', gain: { trust: 1 }, loss: { trust: -2, t: '下請けへの支払いでもめた' } }
  ];
  function subQs(n) { return shuf(SUBEV).slice(0, n).map(e => raw('<span class="tag">調整</span> ' + e.q, e.ok, e.ng, e.exp, { ev: e })); }

  /* ── 施工の管理 ── */
  function execQs(run, n) {
    const s = run.site, crew = s.crew, work = r1(s.ninku - bu.common), days = Math.ceil(work / crew), e = s.eq.filter(q => q.rot)[0] || s.eq[0], Lm = r1(e.sp.L / 1000), tol = +e.sp.acc, pass = rnd(2) === 0, r2 = v => Math.round(v * 100) / 100, diff = r2(Lm * tol * (pass ? 0.5 : 2)), meas = r2(diff / Lm);
    const qs = [
      num('段取り・片付けを除いた人工は ' + work + '人工。据付工 ' + crew + '人の班で、何日かかる?(1日未満は切り上げ)', days, '日', work + ' ÷ ' + crew + ' ＝ ' + r1(work / crew) + '。切り上げて ' + days + '日。この日数で、クレーンと搬入の日、元請けへの届けを決める。'),
      raw(e.tag + ' の水平を測った。基礎の長さ ' + Lm + 'm の両端で、高さの差は ' + diff + 'mm。仕様の据付精度は、水平度 ' + e.sp.acc + 'mm/m以内。', pass ? '合格。記録して、元請けの立会いを受ける' : '不合格。ライナーで調整して、測り直す', pass ? ['不合格。ライナーで調整して、測り直す', '測り方が悪いので、記録せずにやり直す'] : ['合格。記録して、元請けの立会いを受ける', '少しだけなので、合格として記録する'],
        diff + 'mm ÷ ' + Lm + 'm ＝ ' + meas + 'mm/m。許容は ' + e.sp.acc + 'mm/m。' + (pass ? '許容の内。' : '許容を超えている。') + '測った値は、そのまま記録する。数字を丸めて合格にしない。'),
      raw('クレーンで荷下ろしをする朝、風が強い。10分間の平均風速が10m/sを超えている。', '作業を中止し、元請けと下請けに伝えて、日を組み直す', ['短い時間で終わらせれば大丈夫なので、作業する', '風が弱まる合間をねらって、急いで吊る'], '強い風のときは、クレーンの作業を中止する(クレーン等安全規則)。目安は、10分間の平均風速10m/s以上。中止の基準は、作業の前に決めて、全員に伝えておく。'),
      raw('機器の1台が、メーカーの都合で2日遅れて着くと分かった。', 'その日のうちに元請けに報告し、工程を組み直して、下請けとクレーンの日を変える', ['予定どおり作業員を入れて、着くまで待たせる', '着いてから考える'], '遅れは、分かったその日に伝える。作業員とクレーンを待たせれば、その分の人工と損料が、そのまま原価になる。先にできる作業(他の機器の据付)に組み替える。'),
      raw('計画 ' + s.ninku + '人工のうち、もう ' + r1(s.ninku * 0.7) + '人工を使った。進み具合は、まだ半分。', '原因を確かめ、残りの見込みを出して、上司と元請けに早めに伝える', ['終わるまで様子を見る', '作業員を急がせて、検査を省く'], 'このままだと、' + r1(s.ninku * 1.4) + '人工かかる。人工の超過は、気づいた時点でしか止められない。毎日、使った人工と進み具合を並べて見る。'),
      raw('朝礼で、今日の吊り作業について伝えること。足りないものは?「作業の手順、合図者、立入禁止の範囲」', '中止の基準(風など)と、何かあったときの連絡先', ['作業員の昼食の時間', '見積の金額'], '手順、役割、立入禁止、中止の基準、連絡先。作業の前の危険予知(KY)で、全員が同じ絵を見ている状態にする。'),
      raw('アンカーボルトを締め終わった。検査の記録に残すものは?', '締付けの力(トルク)の値と、測った人・日付・使った道具', ['「締付けよし」とだけ書く', '記録は要らない'], '記録は、だれが見ても同じ判断ができるように、数字と道具で残す。元請けの立会い検査(注文書 第7条)で、そのまま使える。')
    ];
    return qs.slice(0, 2).concat(shuf(qs.slice(2)).slice(0, Math.max(0, n - 2)));
  }

  /* ── 工事の案件 ── */
  const WALL = ['est', 'shop', 'coord', 'lift', 'tools', 'carry', 'sub', 'exec'];
  const wdefs = [
    { id: 'w1', t: 'ポンプ2台の据付工事(見積と座標)', c: 'A化学', pc: 'K建設', w: '第2工場 ポンプ据付工事', eq: ['pump', 'pump'], steps: ['est', 'coord'], size: 1, ne: 2, showN: true, pp: 12, lead: '歩掛表から人工を拾って見積り、据付座標図を配置計画と照合する。見積の誤りは、そのまま契約金額に響く。' },
    { id: 'w2', t: 'ポンプと空気槽(吊搬計画)', c: 'B食品', pc: 'K建設', w: '圧縮空気設備 据付工事', eq: ['pump', 'tank'], steps: ['est', 'coord', 'lift'], size: 1, ne: 2, nl: 2, showN: true, pp: 13, lead: 'クレーンで荷下ろしする。吊り荷重、作業半径、定格総荷重から機種を決め、吊搬図をチェックする。' },
    { id: 'w3', t: '送風機室の機器据付(道工具と搬入)', c: 'C製紙', pc: 'M工業', w: '排気設備 据付工事', eq: ['fan', 'tank', 'pump'], steps: ['est', 'lift', 'tools', 'carry'], size: 1, ne: 3, nl: 3, ncq: 4, pp: 15, lead: '道工具を過不足なく手配し、搬入の順と通り道を決める。忘れ物は、当日の手待ちになる。' },
    { id: 'w4', t: '純水設備の据付工事(元請け・下請けの調整)', c: 'D電子', pc: 'M工業', w: '純水設備 据付工事', eq: ['pump', 'tank', 'pump'], steps: ['est', 'coord', 'lift', 'tools', 'carry', 'sub'], size: 2, ne: 3, nl: 3, ncq: 4, ns: 2, pp: 20, lead: '元請けと下請けの間に立つ。工程の変更、追加の指示、他の業者との重なりを、書面と会議でさばく。' },
    { id: 'w5', t: '原料タンクヤードの据付工事(全工程)', c: 'E薬品', pc: 'S建設', w: '原料タンク 据付工事', eq: ['tank', 'pump', 'tank', 'pump'], steps: WALL, size: 2, ne: 3, nl: 3, ncq: 4, ns: 3, nx: 4, cd: 2, big: true, pp: 29, lead: '施工図のチェックから、検査の記録まで。見積で読んだ人工の中に、工事を収める。' },
    { id: 'w6', t: '大型：新工場の機械据付工事', c: 'D電子', pc: 'S建設', w: '新工場 機械据付工事', eq: ['tank', 'fan', 'pump', 'panel'], steps: WALL, size: 3, ne: 4, nl: 4, ncq: 5, ns: 3, nx: 5, cd: 2, big: true, tight: true, ld: 1, cap: 10, pp: 33, lead: '部の今期の利益を左右する工事。工期が短い。段取りの抜けが、そのまま人工と損料になる。' }
  ];
  wdefs.forEach(function (d) { d.trk = 'w'; });

  function wstart(def, trust) {
    let site, lp; do { site = mkSite(def); lp = mkLift(site); } while (!lp);
    const k = trust >= 70 ? 1.05 : (trust < 30 ? 0.95 : 1), base = T.baseH(def), plan = T.planH(def);
    const A = r1(site.ninku * RATE), B = CRANE_DAY * site.cd + TOOLS, direct = r1(A + B + TRUCK), Dm = r1(plan * 0.8), total = Math.ceil((direct + Dm) * 1.25 - 1e-9);
    const con = { c: def.pc, w: def.w, fee: Math.round(total * k), days: pick([10, 14, 20]), ld: def.ld || 0.5, cap: def.cap || 10 };
    const run = { id: def.id, def: def, site: site, lp: lp, sp: site.eq[0].sp, con: con, i: 0, log: [], extra: 0, add: 0, addH: 0, slack: 0, trust: 0, miss: 0, done: false, k: k, works: true,
      base: base, plan: plan, limit: plan * (def.tight ? 1.05 : 1.2), direct: direct, xcost: 0, est: { A: A, B: B, direct: direct, Dm: Dm, total: total } };
    const has = s => def.steps.indexOf(s) >= 0;
    if (has('shop')) run.rv = T.mkReview(run.sp, { c: def.pc, w: def.w }, def.ne, 1, '設計担当');
    if (has('coord')) run.cs = mkCoord(site, def.ne);
    if (has('lift')) run.ls = mkLiftReview(lp, def.nl);
    if (has('tools')) run.tools = toolList(site);
    return run;
  }
  function wdocs(run) {
    const a = [['仕様書', siteDoc(run)], ['歩掛・単価', rateDoc(run)]];
    if (run.ls) a.push(['吊り計画', liftDoc(run)]);
    if (run.rv) a.push(['据付図', T.specDoc(run.sp, { c: run.def.c, w: run.con.w })]);
    a.push(['注文書', orderDoc(run)]);
    return a;
  }

  /* Job に足す：案件の一覧、開始、文書、目標利益と職位 */
  const start0 = Job.start, docs0 = Job.docs, f1 = v => Math.round(v * 10) / 10;
  Job.wdefs = wdefs;
  Job.defs.forEach(function (d) { d.trk = 'd'; });
  wdefs.forEach(function (d) { Job.defs.push(d); });
  Job.start = (def, trust) => (def.trk === 'w' ? wstart(def, trust) : start0(def, trust));
  Job.docs = run => (run.works ? wdocs(run) : docs0(run));
  Job.goal = f1(Job.defs.reduce((a, d) => a + (d.trk === 'w' ? d.pp : Job.planP(d)), 0));
  Job.titles = [[0, '新人'], [0.04, '担当'], [0.14, '主担当'], [0.32, '主任'], [0.55, '係長'], [0.78, '課長'], [1, '部長']].map(t => [f1(Job.goal * t[0]), t[1]]);
  Job.estQs = estQs; Job.coordQs = coordQs; Job.liftQs = liftQs; Job.carryQs = carryQs; Job.subQs = subQs; Job.execQs = execQs; Job.RATE = RATE; Job.CRANE_DAY = CRANE_DAY;
  Job._w = { mkSite: mkSite, mkLift: mkLift, mkCoord: mkCoord, mkLiftReview: mkLiftReview, toolList: toolList, CRANES: CRANES, RADII: RADII, WIRES: WIRES };
})();
