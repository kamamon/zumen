'use strict';
/* コースの一覧と、講義を短い記法で書くための道具。
   章の追加: CH(コースid, 章id, 題, 副題, [[講義の題, 行, 行...], ...], [問題...])
   行頭の記号: ・箇条書き  !注意  *要点  |表の行(最初の行が見出し)  {{fig:..}} 図  それ以外は本文。【 】は強調 */
const COURSES = [
  { id: 'base', t: '基礎', s: 'JISと図面のきまり。まずここから' },
  { id: 'bz', t: '設計の仕事', s: '仕様書と契約書・据付図・レビューと原価' },
  { id: 'kj', t: '据付工事', s: '見積と座標・吊搬と搬入・調整と施工管理' },
  { id: 'sf', t: '安全と法令', s: 'リスクアセスメント・危険物・化学物質・届出と手続き' },
  { id: 'mc', t: '機械・製作図', s: '公差・ねじ・材料・承認図' },
  { id: 'pj', t: '立体と投影', s: '三面図・断面・屋根と階段・アイソメ' },
  { id: 'rc', t: 'RC造', s: '鉄筋コンクリート造の構造図・配筋・躯体図' },
  { id: 'ar', t: '意匠詳細', s: '平面詳細・矩計・建具・防水・内外装' },
  { id: 'me', t: '設備', s: '電気・給排水・空調・消火と建築の取り合い' },
  { id: 'ka', t: '仮設・計画', s: '総合仮設・足場・揚重・工程・施工計画' },
  { id: 'st', t: 'S造', s: '鉄骨の図面・接合部・溶接・工作図' },
  { id: 'wd', t: '木造', s: '伏図・耐力壁・金物・基礎・矩計' },
  { id: 'gr', t: '地盤・基礎', s: '地盤調査・杭・山留め・根切り' },
  { id: 'sj', t: '修正指示', s: '赤入れ・指示ミス・質疑・図面管理' },
  { id: 'dr', t: '製図実技', s: '用具・レイアウト・各図の引き方・CAD' },
  { id: 'ex', t: '外構・測量', s: '配置図・座標・墨出し・舗装・排水' },
  { id: 'rv', t: '改修・解体', s: '既存図・解体・耐震改修・外壁防水改修' },
  { id: 'lw', t: '法規・申請', s: '斜線・防火・避難・手続き' },
  { id: 'us', t: '用途別', s: '住宅・事務所・店舗・工場・学校病院' }
];
CHAPTERS.forEach(function (c) { c.course = 'base'; });
function CH(course, id, title, sub, lessons, quiz, sym) {
  CHAPTERS.push({ id: id, course: course, title: title, sub: sub, quiz: quiz || [], sym: sym || [],
    lessons: lessons.map(function (a) { return { t: a[0], b: a.slice(1) }; }) });
}
function lessonBody(lines) {
  const e = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(/【([^】]+)】/g, '<b>$1</b>');
  let out = '', mode = '';
  const close = () => { if (mode === 'ul') out += '</ul>'; if (mode === 'tb') out += '</table>'; mode = ''; };
  lines.forEach(function (ln) {
    const h = ln[0], rest = ln.slice(1);
    if (h === '・') { if (mode !== 'ul') { close(); out += '<ul>'; mode = 'ul'; } out += '<li>' + e(rest) + '</li>'; return; }
    if (h === '|') { const first = mode !== 'tb'; if (first) { close(); out += '<table class="t">'; mode = 'tb'; }
      out += '<tr>' + rest.split('|').map(c => (first ? '<th>' : '<td>') + e(c) + (first ? '</th>' : '</td>')).join('') + '</tr>'; return; }
    close();
    if (h === '!') out += '<p class="warn">' + e(rest) + '</p>';
    else if (h === '*') out += '<p class="pt">' + e(rest) + '</p>';
    else if (h === '{') out += ln;
    else out += '<p>' + e(ln) + '</p>';
  });
  close(); return out;
}
