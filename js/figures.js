'use strict';
/* 図記号ライブラリと講義用の図。すべてSVG文字列。クラスは css/style.css の .sv を参照 */
function svgOf(inner, vb) {
  return '<svg class="sv" viewBox="' + (vb || '0 0 120 96') + '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + inner + '</svg>';
}
const SYMG = {
  line: { label: '線の種類', q: 'この線の種類は?' },
  plan: { label: '平面表示記号(開口部)', q: '平面図のこの表示記号は?' },
  mat: { label: '材料構造表示記号(断面)', q: '断面のこの表示は何を表す?' },
  steel: { label: '鋼材の断面', q: 'この断面形状の鋼材は?' },
  weld: { label: '溶接記号', q: 'この溶接記号の意味は?' },
  elec: { label: '電気設備の図記号', q: '電気設備図のこの記号は?' },
  wire: { label: '電気配線の線', q: '電気設備図で、この線が表す配線は?' },
  pipe: { label: '給排水・ガスの配管', q: '給排水衛生設備図で、この表示は?' }
};
const SYM = (function () {
  const L = '0 0 120 36';
  const WL = '<rect class="f" x="4" y="44" width="36" height="8"/><rect class="f" x="80" y="44" width="36" height="8"/>';
  const SILL = '<path class="s" d="M40 44H80M40 52H80"/>';
  const WB = '<path class="s" d="M44 40H106"/><path class="s" d="M44 40L18 78"/><path class="f" d="M18 78L20 67L27 72Z"/>';
  const PL = function (mid) { return '<path class="m" d="M6 18H46M74 18H114"/>' + mid; };
  return [
    // 線
    { id: 'ln-k', g: 'line', n: '太い実線', vb: L, v: '<path class="k" d="M8 18H112"/>', e: '太い実線は、断面線(切断された壁・柱の輪郭)や外形線に使う。' },
    { id: 'ln-s', g: 'line', n: '細い実線', vb: L, v: '<path class="s" d="M8 18H112"/>', e: '細い実線は、寸法線・寸法補助線・引出線・ハッチングなどに使う。' },
    { id: 'ln-d', g: 'line', n: '破線', vb: L, v: '<path class="m d" d="M8 18H112"/>', e: '破線は、隠れて見えない部分(隠れ線)に使う。' },
    { id: 'ln-c', g: 'line', n: '一点鎖線', vb: L, v: '<path class="c" d="M8 18H112"/>', e: '一点鎖線は、基準線(通り芯)・中心線・切断線に使う。' },
    { id: 'ln-c2', g: 'line', n: '二点鎖線', vb: L, v: '<path class="c2" d="M8 18H112"/>', e: '二点鎖線は、想像線(動く部分の位置、隣り合う物、加工前の形など)に使う。' },
    { id: 'ln-w', g: 'line', n: '破断線', vb: L, v: '<path class="s" d="M8 18H50L55 8L63 28L68 18H112"/>', e: '破断線は、対象を途中で切って省略したことを示す。波形またはジグザグの細い実線。' },
    // 平面表示記号
    { id: 'p-deiri', g: 'plan', n: '出入口一般', v: WL, e: '壁を切り、何も描かない開口。扉の種類を問わない出入口。' },
    { id: 'p-kata', g: 'plan', n: '片開き扉', v: WL + '<path class="m" d="M40 48V88"/><path class="s" d="M40 88A40 40 0 0 0 80 48"/>', e: '扉1枚と、開く軌跡の円弧(1/4円)。円弧のある側へ開く。吊元は線の付け根。' },
    { id: 'p-ryo', g: 'plan', n: '両開き扉', v: WL + '<path class="m" d="M40 48V68M80 48V68"/><path class="s" d="M40 68A20 20 0 0 0 60 48M80 68A20 20 0 0 1 60 48"/>', e: '左右2枚の扉が中央で合わさる。円弧が2つ。' },
    { id: 'p-jiyu', g: 'plan', n: '自由扉', v: WL + '<path class="m" d="M40 8V88"/><path class="s" d="M40 88A40 40 0 0 0 80 48A40 40 0 0 0 40 8"/>', e: '内外どちらにも開く扉。円弧が壁の両側に描かれる。' },
    { id: 'p-kaiten', g: 'plan', n: '回転扉', v: WL + '<circle class="s" cx="60" cy="48" r="20"/><path class="m" d="M46 34L74 62M74 34L46 62"/>', e: '円の中に十字(×)の羽根。' },
    { id: 'p-ori', g: 'plan', n: '折りたたみ戸', v: WL + '<path class="m" d="M40 48L46 60L52 48L58 60L64 48"/>', e: '山形に折れた線で、折りたたまれるパネルを表す。' },
    { id: 'p-hiki', g: 'plan', n: '引違い戸', v: WL + '<path class="m" d="M40 46H63M57 50.5H80"/>', e: '2枚の戸が前後にずれて重なる。敷居の線がない(床までの開口)。' },
    { id: 'p-katabiki', g: 'plan', n: '片引戸', v: WL + '<path class="m" d="M56 56.5H108"/>', e: '1枚の戸が壁の面に沿って片側へ引かれる。戸の線が壁に重なる。' },
    { id: 'p-hikikomi', g: 'plan', n: '引込み戸', v: '<rect class="f" x="4" y="44" width="36" height="8"/><rect class="s" x="80" y="44" width="36" height="8"/><path class="m" d="M56 48H106"/>', e: '戸が壁の中(戸袋)へ引き込まれる。壁の内部に戸の線が入る。' },
    { id: 'p-mado', g: 'plan', n: '窓一般', v: WL + SILL + '<path class="m" d="M40 48H80"/>', e: '腰壁があるので開口の両面に細い線(見え掛かり)が入る。中央の線が建具。' },
    { id: 'p-hikimado', g: 'plan', n: '引違い窓', v: WL + SILL + '<path class="m" d="M40 46.5H63M57 49.8H80"/>', e: '窓の線(両面の細線)の中に、ずれて重なる2枚の障子。' },
    { id: 'p-katamado', g: 'plan', n: '片開き窓', v: WL + SILL + '<path class="m" d="M40 52V88"/><path class="s" d="M40 88A40 40 0 0 0 80 48"/>', e: '扉と同じ開き表示だが、腰壁の線(開口両面の細線)がある点が窓。' },
    { id: 'p-ryomado', g: 'plan', n: '両開き窓', v: WL + SILL + '<path class="m" d="M40 52V68M80 52V68"/><path class="s" d="M40 68A20 20 0 0 0 60 48M80 68A20 20 0 0 1 60 48"/>', e: '左右2枚が開く窓。腰壁の線がある。' },
    { id: 'p-kaidan', g: 'plan', n: '階段(昇り表示)', v: '<path class="s" d="M18 22H102V74H18ZM35 22V74M52 22V74M69 22V74M86 22V74"/><circle class="f" cx="24" cy="48" r="2.6"/><path class="m" d="M24 48H96M89 43L96 48L89 53"/><text x="52" y="16" class="mid">UP</text>', e: '階段の矢印は昇り方向を示す。黒丸が昇り始め。' },
    // 材料構造表示記号
    { id: 'm-rc', g: 'mat', n: 'コンクリート・鉄筋コンクリート', v: '<defs><pattern id="pRC" width="17" height="17" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><path class="s" d="M0 3H17M0 6H17M0 9H17"/></pattern></defs><rect class="m" x="20" y="24" width="80" height="48" fill="url(#pRC)"/>', e: '3本1組の斜線。尺度が小さい図(1:100など)では塗りつぶしで表すことも多い。' },
    { id: 'm-steel', g: 'mat', n: '鉄骨', v: '<path class="f" d="M40 24H80V30H63V66H80V72H40V66H57V30H40Z"/>', e: '鋼材の断面形を太く(塗りつぶして)描く。' },
    { id: 'm-kesho', g: 'mat', n: '木材(化粧材)', v: '<defs><clipPath id="cW"><rect x="30" y="24" width="60" height="48"/></clipPath></defs><g clip-path="url(#cW)"><circle class="s" cx="38" cy="92" r="26"/><circle class="s" cx="38" cy="92" r="38"/><circle class="s" cx="38" cy="92" r="50"/><circle class="s" cx="38" cy="92" r="62"/></g><rect class="m" x="30" y="24" width="60" height="48"/>', e: '見える所に使う材。断面に年輪(木目)を描く。' },
    { id: 'm-kozo', g: 'mat', n: '木材(構造材)', v: '<rect class="m" x="30" y="24" width="60" height="48"/><path class="s" d="M30 24L90 72M90 24L30 72"/>', e: '柱・梁などの構造材。断面に対角線2本(×)。' },
    { id: 'm-hojo', g: 'mat', n: '木材(補助構造材)', v: '<rect class="m" x="30" y="24" width="60" height="48"/><path class="s" d="M90 24L30 72"/>', e: '間柱・根太・胴縁などの補助材。断面に対角線1本。' },
    { id: 'm-jiban', g: 'mat', n: '地盤', v: '<path class="m" d="M10 40H110"/><path class="s" d="M24 44L15 58M30 44L21 58M36 44L27 58M64 44L55 58M70 44L61 58M76 44L67 58M104 44L95 58M98 44L89 58M92 44L83 58"/>', e: '地盤面の線の下に、斜めの短い線を束で入れる。' },
    { id: 'm-wari', g: 'mat', n: '割栗', v: '<path class="s" d="M14 36H106M14 60H106"/><path class="m" d="M14 60L22 36L30 60L38 36L46 60L54 36L62 60L70 36L78 60L86 36L94 60L102 36"/>', e: '基礎の下に敷く割栗石。山形(ジグザグ)の連続で表す。' },
    { id: 'm-jari', g: 'mat', n: '砂利・砂', v: '<path class="s" d="M14 34H106M14 62H106"/><g class="f"><circle cx="22" cy="42" r="1.3"/><circle cx="31" cy="54" r="1.6"/><circle cx="40" cy="44" r="1.2"/><circle cx="48" cy="56" r="1.4"/><circle cx="57" cy="41" r="1.6"/><circle cx="64" cy="52" r="1.2"/><circle cx="73" cy="45" r="1.5"/><circle cx="81" cy="56" r="1.3"/><circle cx="89" cy="42" r="1.2"/><circle cx="97" cy="53" r="1.6"/><circle cx="26" cy="49" r="1"/><circle cx="68" cy="58" r="1"/><circle cx="93" cy="48" r="1"/><circle cx="52" cy="48" r="1"/></g>', e: '点々で表し、材料名を文字で書き添える。' },
    { id: 'm-dan', g: 'mat', n: '保温吸音材(断熱材)', v: '<path class="s" d="M14 30H106M14 66H106"/><path class="m" d="M14 48Q19 20 24 48T34 48T44 48T54 48T64 48T74 48T84 48T94 48T104 48"/>', e: 'グラスウールなどの断熱材。連続した波形で表す。' },
    // 鋼材
    { id: 's-h', g: 'steel', n: 'H形鋼(H-)', v: '<path class="f" d="M36 22H84V30H64V66H84V74H36V66H56V30H36Z"/>', e: 'H-せい×幅×ウェブ厚×フランジ厚 と書く。柱・梁の主役。' },
    { id: 's-l', g: 'steel', n: '山形鋼・アングル(L-)', v: '<path class="f" d="M42 22H50V66H86V74H42Z"/>', e: 'L-辺×辺×厚さ。ブレースや下地、ピースに使う。' },
    { id: 's-c', g: 'steel', n: '溝形鋼・チャンネル([-)', v: '<path class="f" d="M44 22H80V30H52V66H80V74H44Z"/>', e: '[-せい×幅×ウェブ厚×フランジ厚。コの字形。' },
    { id: 's-box', g: 'steel', n: '角形鋼管(□-)', v: '<rect x="40" y="28" width="40" height="40" rx="5" style="stroke-width:5.5"/>', e: '□-辺×辺×厚さ。鉄骨造の柱に多い(BCR・BCPなど)。' },
    { id: 's-pipe', g: 'steel', n: '鋼管(○-、φ)', v: '<circle cx="60" cy="48" r="21" style="stroke-width:5"/>', e: '円形の鋼管。φ外径×厚さ で表す。' },
    { id: 's-lip', g: 'steel', n: 'リップ溝形鋼・Cチャン(C-)', v: '<path d="M80 38V26H46V70H80V58" style="stroke-width:3.2"/>', e: '薄い板を曲げた軽量形鋼。先端に折返し(リップ)がある。母屋・胴縁に使う。' },
    { id: 's-fb', g: 'steel', n: '平鋼・フラットバー(FB-)', v: '<rect class="f" x="28" y="43" width="64" height="10"/>', e: 'FB-幅×厚さ。帯状の鋼板。' },
    // 溶接
    { id: 'w-fil', g: 'weld', n: 'すみ肉溶接(矢の側)', v: WB + '<path class="m" d="M66 40V56L82 40"/>', e: '三角形がすみ肉溶接。基線の下側に書くと、矢が指している側(手前)を溶接する。' },
    { id: 'w-fil2', g: 'weld', n: 'すみ肉溶接(矢の反対側)', v: WB + '<path class="m" d="M66 40V24L82 40"/>', e: '記号が基線の上側にあると、矢の反対側(向こう側)を溶接する。' },
    { id: 'w-re', g: 'weld', n: 'レ形開先溶接(矢の側)', v: WB + '<path class="m" d="M66 40V56M66 40L82 56"/>', e: '片方の板だけを斜めに削る開先。カタカナの「レ」の形。' },
    { id: 'w-v', g: 'weld', n: 'V形開先溶接(矢の側)', v: WB + '<path class="m" d="M70 40L60 56M70 40L80 56"/>', e: '両方の板を斜めに削りV字の溝にして溶接する。' },
    { id: 'w-site', g: 'weld', n: 'すみ肉溶接(矢の側)を現場で行う', v: WB + '<path class="s" d="M44 40V20"/><path class="f" d="M44 20L58 25L44 30Z"/><path class="m" d="M66 40V56L82 40"/>', e: '基線と矢の折れ点に旗が立つと、工場ではなく現場で溶接する指示。' },
    { id: 'w-all', g: 'weld', n: 'すみ肉溶接(矢の側)を全周に行う', v: WB + '<circle class="s w" cx="44" cy="40" r="5.5"/><path class="m" d="M66 40V56L82 40"/>', e: '基線と矢の折れ点の丸は、部材の周囲をぐるりと全周溶接する指示。' },
    // 電気
    { id: 'e-out', g: 'elec', n: 'コンセント(壁付)', v: '<circle class="m w" cx="60" cy="48" r="16"/><path class="m" d="M55 33V58M65 33V58"/><path class="f" d="M47.5 58A16 16 0 0 0 72.5 58Z"/>', e: '丸に2本線。黒く塗った側が壁。傍記で口数や種類を示す(2=2口、E=接地極付 など)。' },
    { id: 'e-sw', g: 'elec', n: 'スイッチ(点滅器)', v: '<circle class="f" cx="60" cy="48" r="7"/>', e: '黒丸。傍記の数字や文字で種類を示す。' },
    { id: 'e-sw3', g: 'elec', n: '3路スイッチ', v: '<circle class="f" cx="54" cy="48" r="7"/><text x="66" y="56" class="lg">3</text>', e: '2か所から点滅できるスイッチ。黒丸に「3」。' },
    { id: 'e-light', g: 'elec', n: '照明器具(一般)', v: '<circle class="m w" cx="60" cy="48" r="14"/>', e: '白丸。ダウンライトは丸の中に DL と書く。' },
    { id: 'e-fl', g: 'elec', n: '蛍光灯(直管形)', v: '<rect class="m w" x="24" y="43" width="72" height="10"/><circle class="m w" cx="60" cy="48" r="9"/>', e: '細長い器具の中央に丸。LEDのベースライトも同様の形で表す。' },
    { id: 'e-bun', g: 'elec', n: '分電盤', v: '<rect class="m w" x="34" y="33" width="52" height="30"/><path class="f" d="M34 63L86 33V63Z"/>', e: '長方形を対角線で分け、片側を黒く塗る。' },
    { id: 'e-hai', g: 'elec', n: '配電盤', v: '<rect class="m w" x="34" y="33" width="52" height="30"/><path class="m" d="M34 33L86 63M86 33L34 63"/>', e: '長方形に対角線2本(×)。' },
    { id: 'e-sei', g: 'elec', n: '制御盤', v: '<rect class="m w" x="34" y="33" width="52" height="30"/><rect class="f" x="34" y="43" width="52" height="10"/>', e: '長方形の中央に黒い帯。' },
    { id: 'e-fan', g: 'elec', n: '換気扇', v: '<circle class="m w" cx="60" cy="48" r="17"/><path class="f" d="M60 48L46 39V57ZM60 48L74 39V57Z"/>', e: '丸の中に∞(蝶ネクタイ)形。' },
    { id: 'e-earth', g: 'elec', n: '接地極(アース)', v: '<path class="m" d="M60 26V46M42 46H78M49 55H71M55 64H65"/>', e: '縦線の下に、だんだん短くなる横線3本。' },
    // 配線
    { id: 'wi-ten', g: 'wire', n: '天井隠ぺい配線', vb: L, v: '<path class="m" d="M8 18H112"/>', e: '天井裏に隠れる配線は実線。' },
    { id: 'wi-yuka', g: 'wire', n: '床隠ぺい配線', vb: L, v: '<path class="m" stroke-dasharray="12 5" d="M8 18H112"/>', e: '床に埋設する配線は破線。' },
    { id: 'wi-ro', g: 'wire', n: '露出配線', vb: L, v: '<path class="dot" d="M8 18H112"/>', e: '見える所を通す露出配線は点線。' },
    // 配管
    { id: 'pi-kyu', g: 'pipe', n: '給水管', vb: L, v: '<path class="c" style="stroke-width:1.8" d="M6 18H114"/>', e: '給水管は一点鎖線で表す。' },
    { id: 'pi-yu', g: 'pipe', n: '給湯管(往き)', vb: L, v: PL('<path class="m" d="M46 18H74M60 11V25"/>'), e: '線に短い縦線1本が給湯(往き)。2本なら返湯。' },
    { id: 'pi-hai', g: 'pipe', n: '排水管', vb: L, v: '<path class="k" d="M6 18H114"/>', e: '排水管は実線。' },
    { id: 'pi-tsu', g: 'pipe', n: '通気管', vb: L, v: '<path class="m d" d="M6 18H114"/>', e: '通気管は破線。' },
    { id: 'pi-sho', g: 'pipe', n: '消火管', vb: L, v: PL('<path class="m" d="M54 12L66 24M66 12L54 24"/>'), e: '線の途中に × が消火管。' },
    { id: 'pi-gas', g: 'pipe', n: 'ガス管', vb: L, v: PL('<text x="60" y="23" class="lg mid">G</text>'), e: '線の途中に G がガス管。' },
    { id: 'pi-gv', g: 'pipe', n: '仕切弁(バルブ)', vb: L, v: '<path class="m" d="M6 18H46M74 18H114"/><path class="m" d="M46 9V27L74 9V27Z"/>', e: '三角形2つを向かい合わせた形(蝶形)が弁。' }
  ];
})();
const SYMBY = {}; SYM.forEach(function (s) { SYMBY[s.id] = s; });

/* 講義用の図 */
const FIG = {
  paper: ['用紙の大きさ(A列)。半分に折るごとに番号が1つ増える', svgOf(
    '<rect class="m w" x="4" y="4" width="238" height="168"/><path class="s" d="M123 4V172M4 88H123M63.5 88V172M4 130H63.5"/>' +
    '<text x="182" y="92" class="lg mid">A1</text><text x="182" y="106" class="sm mid">594×841</text>' +
    '<text x="63" y="48" class="lg mid">A2</text><text x="63" y="62" class="sm mid">420×594</text>' +
    '<text x="93" y="130" class="lg mid">A3</text><text x="93" y="143" class="sm mid">297×420</text>' +
    '<text x="34" y="113" class="mid">A4</text><text x="34" y="155" class="mid">A4</text>' +
    '<text x="123" y="186" class="mid">全体が A0 = 841×1189(面積 約1㎡)</text>', '0 0 246 192')],
  sheet: ['図面の様式。輪郭線の中に描き、表題欄は右下', svgOf(
    '<rect class="s w" x="4" y="4" width="252" height="164"/><rect class="k" x="16" y="16" width="228" height="140"/>' +
    '<path class="m" d="M130 4V16M130 156V168M4 86H16M244 86H256"/>' +
    '<rect class="m pale" x="164" y="122" width="80" height="34" style="stroke:var(--ink)"/><path class="s" d="M164 139H244M204 122V156"/>' +
    '<text x="204" y="118" class="mid sm">表題欄(右下)</text><text x="22" y="46" class="sm">輪郭線(0.5mm以上の実線)</text>' +
    '<text x="136" y="28" class="sm">中心マーク</text><path class="s r" d="M4 66H16M4 63V69M16 63V69"/><text x="22" y="70" class="sm rt">余白 A0・A1は20以上</text><text x="22" y="82" class="sm rt">A2〜A4は10以上</text>', '0 0 260 172')],
  proj: ['第三角法の並べ方。見た側にそのまま置く', svgOf(
    '<rect class="m w" x="30" y="92" width="90" height="56"/><rect class="m w" x="30" y="20" width="90" height="56"/><rect class="m w" x="140" y="92" width="56" height="56"/>' +
    '<text x="75" y="124" class="mid lg">正面図</text><text x="75" y="52" class="mid lg">平面図</text><text x="168" y="118" class="mid">右側</text><text x="168" y="131" class="mid">面図</text>' +
    '<text x="75" y="14" class="mid sm gt">上から見た図は上へ</text><text x="168" y="86" class="mid sm gt">右から見た図は右へ</text>', '0 0 226 160')],
  dim: ['寸法の部品。数値は寸法線の上、中央に', svgOf(
    '<rect class="k" x="40" y="80" width="180" height="40"/>' +
    '<path class="s" d="M40 74V34M220 74V34M40 44H220"/><path class="s" d="M36 48L44 40M216 48L224 40"/>' +
    '<text x="130" y="39" class="mid lg">3600</text>' +
    '<path class="s bl" d="M232 44H250M228 62H250M130 22V10"/>' +
    '<text x="252" y="48" class="sm bt">寸法線</text><text x="252" y="66" class="sm bt">寸法補助線</text><text x="134" y="12" class="sm bt">寸法数値(単位mm、記号なし)</text>' +
    '<text x="30" y="60" class="sm bt end">端末記号</text><path class="s bl" d="M32 54L38 48"/>', '0 0 310 130')],
  grid: ['通り芯と3段の寸法。内側が細かく、外側が全体', svgOf(
    '<path class="c" d="M50 30V150M130 30V150M210 30V150M24 60H236M24 130H236"/>' +
    '<circle class="s w" cx="50" cy="20" r="10"/><circle class="s w" cx="130" cy="20" r="10"/><circle class="s w" cx="210" cy="20" r="10"/><circle class="s w" cx="14" cy="60" r="10"/><circle class="s w" cx="14" cy="130" r="10"/>' +
    '<text x="50" y="24" class="mid sm">X1</text><text x="130" y="24" class="mid sm">X2</text><text x="210" y="24" class="mid sm">X3</text><text x="14" y="64" class="mid sm">Y2</text><text x="14" y="134" class="mid sm">Y1</text>' +
    '<path class="k" d="M50 60H210V130H50ZM130 60V130"/>' +
    '<path class="s" d="M50 164H210M50 182H210M50 160V186M130 160V168M210 160V186"/>' +
    '<text x="90" y="161" class="mid sm">3600</text><text x="170" y="161" class="mid sm">3600</text><text x="130" y="179" class="mid">7200</text>', '0 0 246 192')],
  level: ['高さの記号。GL→FL→SL→CHの関係', svgOf(
    '<path class="m" d="M10 182H250"/><path class="s" d="M20 186L12 196M40 186L32 196M60 186L52 196M220 186L212 196M240 186L232 196"/>' +
    '<rect class="f" x="60" y="146" width="150" height="8"/><rect class="f" x="60" y="56" width="150" height="8"/><rect class="f" x="60" y="64" width="12" height="82"/><rect class="f" x="198" y="64" width="12" height="82"/>' +
    '<path class="s" d="M72 141H198"/><path class="s d" d="M72 84H198"/>' +
    '<path class="s bl" d="M214 182H256M214 141H256M214 51H256M100 84V141M228 141V51M60 146H40M72 141H40"/>' +
    '<text x="258" y="186" class="sm bt">GL</text><text x="258" y="145" class="sm bt">1FL</text><text x="258" y="55" class="sm bt">2FL</text>' +
    '<text x="104" y="116" class="sm bt">CH(天井高)</text><text x="232" y="100" class="sm bt">階高</text>' +
    '<text x="76" y="80" class="sm gt">天井</text><text x="36" y="139" class="sm bt end">FL</text><text x="36" y="151" class="sm bt end">SL</text>' +
    '<text x="135" y="170" class="mid sm gt">SL(スラブ天端)は床仕上げの下</text>', '0 0 290 200')],
  kaburi: ['かぶり厚さ。鉄筋の表面からコンクリート表面まで', svgOf(
    '<rect class="m pale" x="40" y="20" width="140" height="120" style="stroke:var(--ink)"/>' +
    '<rect class="s" x="62" y="42" width="96" height="76" rx="6"/>' +
    '<g class="f"><circle cx="70" cy="50" r="6"/><circle cx="110" cy="50" r="6"/><circle cx="150" cy="50" r="6"/><circle cx="70" cy="110" r="6"/><circle cx="110" cy="110" r="6"/><circle cx="150" cy="110" r="6"/></g>' +
    '<path class="s r" d="M40 150V164M62 150V164M40 158H62"/><text x="51" y="176" class="mid sm rt">かぶり</text>' +
    '<text x="186" y="50" class="sm">主筋</text><text x="186" y="84" class="sm">あばら筋(STP)</text><text x="186" y="97" class="sm gt">最も外側の鉄筋</text><text x="186" y="110" class="sm gt">から測る</text>', '0 0 270 182')],
  weld: ['溶接記号の読み方', svgOf(
    '<path class="s" d="M70 60H200M70 60L30 110M200 60L214 46M200 60L214 74"/><path class="f" d="M30 110L33 97L41 103Z"/>' +
    '<path class="m" d="M110 60V78L128 60"/><path class="m g" d="M150 60V42L168 60"/>' +
    '<text x="120" y="96" class="mid sm bt">下側=矢の側を溶接</text><text x="160" y="34" class="mid sm gt">上側=矢の反対側</text>' +
    '<text x="44" y="78" class="sm">矢</text><text x="182" y="54" class="sm">基線</text><text x="218" y="64" class="sm">尾(注記)</text>', '0 0 260 122')],
  sleeve: ['梁貫通スリーブの一般的な制限(必ず特記・標準図で確認)', svgOf(
    '<rect class="f" x="10" y="20" width="26" height="130"/><rect class="m w" x="36" y="50" width="250" height="70"/>' +
    '<circle class="m w" cx="170" cy="85" r="11"/><circle class="m w" cx="236" cy="85" r="11"/>' +
    '<path class="s bl" d="M36 132H170M36 128V136M170 128V136M170 40H236M170 36V44M236 36V44M296 50V120M292 50H300M292 120H300"/>' +
    '<text x="103" y="145" class="mid sm bt">柱面から1.5D以上</text><text x="203" y="34" class="mid sm bt">中心間隔 3φ以上</text><text x="302" y="89" class="sm bt">D</text>' +
    '<text x="203" y="108" class="mid sm">孔径φはD/3以下</text>', '0 0 320 152')]
};
/* 線の見本(表の中で使う) */
const LNS = {
  K: '<path class="k" d="M2 6H62"/>', S: '<path class="s" d="M2 6H62"/>', D: '<path class="m d" d="M2 6H62"/>',
  C: '<path class="c" d="M2 6H62"/>', C2: '<path class="c2" d="M2 6H62"/>', W: '<path class="s" d="M2 6H24L27 1L33 11L36 6H62"/>'
};
function lnSvg(k) { return '<svg class="sv ln" viewBox="0 0 64 12" aria-hidden="true">' + LNS[k] + '</svg>'; }

/* ホームの図：平面図が作図の順序どおりに現れる */
const HERO = svgOf(
  '<g class="st s1"><path class="c" d="M70 22V150M190 22V150M290 22V150M36 46H316M36 126H316"/>' +
  '<circle class="s w" cx="70" cy="14" r="9"/><circle class="s w" cx="190" cy="14" r="9"/><circle class="s w" cx="290" cy="14" r="9"/><circle class="s w" cx="27" cy="46" r="9"/><circle class="s w" cx="27" cy="126" r="9"/>' +
  '<text x="70" y="17.5" class="mid sm">X1</text><text x="190" y="17.5" class="mid sm">X2</text><text x="290" y="17.5" class="mid sm">X3</text><text x="27" y="49.5" class="mid sm">Y2</text><text x="27" y="129.5" class="mid sm">Y1</text></g>' +
  '<g class="st s2"><path class="f" d="M67 43H293V129H230V123H287V49H73V123H160V129H67Z"/><path class="f" d="M187 49H193V80H187ZM187 110H193V123H187Z"/></g>' +
  '<g class="st s3"><path class="s" d="M160 123H230M160 129H230"/><path class="m" d="M160 125H198M192 127.2H230" style="stroke-width:1.4"/>' +
  '<path class="m" d="M190 110H220"/><path class="s" d="M220 110A30 30 0 0 0 190 80"/></g>' +
  '<g class="st s4"><path class="s" d="M70 166H290M70 162V170M190 162V170M290 162V170"/><path class="s" d="M67 169L73 163M187 169L193 163M287 169L293 163"/>' +
  '<text x="130" y="162" class="mid sm">4800</text><text x="240" y="162" class="mid sm">4000</text></g>' +
  '<g class="st s5"><text x="128" y="90" class="mid">事務室</text><text x="242" y="74" class="mid">倉庫</text>' +
  '<text x="70" y="192" class="lg">1階平面図</text><text x="140" y="192" class="sm">1:100</text><path class="m" d="M70 196H168"/></g>', '0 0 330 202');
