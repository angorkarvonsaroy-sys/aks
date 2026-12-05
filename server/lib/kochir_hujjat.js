// AKS TIZIM — 🔁 IJARANI BOSHQA DO'KONGA KO'CHIRISH hujjatlari (05.12.2026, direktor qarori):
// shartnoma buzilmaydi — raqami, muddati, bepul davri va ijara haqi o'zgarmaydi, faqat do'kon almashadi (shartnoma 9.2 — yozma qo'shimcha kelishuv).
// Uch varaq: (1) Қўшимча келишув; (2) эски дўконни қайтариш далолатномаси (Ижарачи → МЧЖ); (3) янги дўконни топшириш далолатномаси (МЧЖ → Ижарачи).
// Ma'lumot — lib/kb_hujjat.js kbTekshir bergan x (eski do'kon, ijarachi) + Y (yangi do'kon 01 dan). Chizish — kbHujjat bilan bir xil usul. Muhr yo'q.
'use strict';
const DM = require('./docs_model');
const DP = require('./docs_pdf');
const DX = require('./docs_docx');
const MI = require('./mijoz_imzo');
const KB = require('./kb_hujjat');

const s = v => String(v == null ? '' : v);
const BO = '__________';
const MCHJ = KB.KB_MCHJ;

// x — kbTekshir natijasi (eski do'kon x.dk, ijarachi); Y = { id, blok, qavat, nomer, maydon }; D = { sana 'yyyy-MM-dd', sabab (kirill), xodim (kirill yoki '') }
async function kochirHujjat(x, Y, D) {
  const { body: b, model } = DM.hujjat();
  b.setMarginTop(36).setMarginBottom(34).setMarginLeft(57).setMarginRight(45);
  const HA = DM.HorizontalAlignment; const AL = { c: HA.CENTER, r: HA.RIGHT, j: HA.JUSTIFY, l: HA.LEFT };
  const par = (matn, o = {}) => { const p = b.appendParagraph(matn);
    p.setAlignment(AL[o.al] || AL.l).setSpacingBefore(o.before || 0).setSpacingAfter(o.after || 0).setLineSpacing(o.ls || 1.1);
    p.setIndentStart(0).setIndentFirstLine(o.ind ? 28.35 : 0).setIndentEnd(0);
    p.editAsText().setFontFamily('Times New Roman').setFontSize(o.sz || 11).setBold(!!o.b); return p; };
  const jadval = (qatorlar, kenglik, opt = {}) => { const t = b.appendTable(qatorlar.map(q => q.map(c => s(c).trim() ? s(c) : ' '))); t.setBorderWidth(0);
    try { kenglik.forEach((w, i) => t.setColumnWidth(i, w)); } catch (e) { }
    for (let r = 0; r < t.getNumRows(); r++) for (let c = 0; c < t.getRow(r).getNumCells(); c++) { const cc = t.getCell(r, c);
      cc.setPaddingTop(1).setPaddingBottom(1).setPaddingLeft(2).setPaddingRight(2);
      const p = cc.getChild(0).asParagraph(); p.setAlignment((opt.al && opt.al[c]) || AL.l).setSpacingAfter(0).setSpacingBefore(0).setLineSpacing(1.05);
      p.editAsText().setFontFamily('Times New Roman').setFontSize(opt.sz || 10.5).setBold(opt.qalin ? opt.qalin(r, c) : false); }
    return t; };
  const dk = x.dk || {};
  const dokonS = (d, id) => '«ANGOR KARVON SAROY» савдо мажмуасининг ' + (d.blok || '—') + '-блоки, ' + (d.qavat || '—') + '-қаватдаги № ' + (d.nomer || id) + '-дўкон';
  const eskiD = dokonS(dk, x.dokon), yangiD = dokonS(Y, Y.id);
  const eskiM = KB.kbM2(x.maydon), yangiM = KB.kbM2(Y.maydon);
  const ijarachiPre = x.yur
    ? x.fishK + ' (СТИР: ' + (x.stir || BO) + ') номидан раҳбари ' + (x.rahbarK || BO)
    : 'Ўзбекистон Республикаси фуқароси ' + x.fishK + ' (паспорт серияси ва рақами: ' + (x.pasport || BO) + (x.iib ? ', ' + x.iib + ' томонидан ' + (x.pasSana ? KB.kbSanaQ(x.pasSana) + ' санасида' : BO) + ' берилган' : '')
      + '; ЖШШИР: ' + (x.jshshir || '______________') + '; яшаш манзили: ' + (x.manzil || BO) + ')';
  const ijQisqa = x.yur ? x.fishK + ' номидан раҳбари ' + (x.rahbarK || BO) : x.fishK;
  const ijImzo = x.yur ? x.fishK + ' раҳбари ' + (x.rahbarK ? KB.kbQisqa(x.rahbarK) : BO) : x.fishK;
  const ijRek = x.yur
    ? [x.fishK, 'Манзил: ' + (x.manzil || BO), 'СТИР: ' + (x.stir || BO), 'Банк: ' + (x.bank || BO), 'Ҳ/р: ' + (x.hr || BO), 'Телефон: ' + (x.tel || BO), 'Раҳбар: ' + (x.rahbarK || BO)]
    : [x.fishK, 'Манзил: ' + (x.manzil || BO), 'Паспорт серияси ва рақами: ' + (x.pasport || BO), x.iib ? x.iib + ' томонидан ' + (x.pasSana ? KB.kbDmy(x.pasSana) : '____') + ' да берилган' : '', 'ЖШШИР: ' + (x.jshshir || '______________'), 'Телефон: ' + (x.tel || BO), ''];
  const fishQ = u => { const q = c => u ? ['', c] : [c, '']; const ch = '_'.repeat(43); return [q('Ф.И.Ш. (тўлиқ, ўз қўли билан):'), q(' '), q(ch), q(' '), q(ch)]; };
  const sanaSoz = KB.kbSoz(D.sana);
  const shSana = x.sana ? KB.kbSozDa(x.sana) : '20__ йил «___» __________да';
  const manzilUy = 'Сурхондарё вилояти, Ангор тумани, Гулистон МФЙ, Ат-Термизий кўчаси, 198-уйда жойлашган ';

  // ---------------- 1-VARAQ: QO'SHIMCHA KELISHUV
  par('№ ' + x.no + '-сонли ижара шартномасига', { al: 'c', b: true, sz: 12 });
  par('ҚЎШИМЧА КЕЛИШУВ', { al: 'c', b: true, sz: 14, before: 2 });
  par('(ижара объекти — дўконни алмаштириш тўғрисида)', { al: 'c', sz: 10.5, after: 6 });
  jadval([['Ангор тумани, Гулистон МФЙ', KB.kbSanaQ(D.sana)]], [250, 230], { al: [AL.l, AL.r], sz: 11 });
  par(MCHJ.nom + ' номидан Устав асосида иш юритувчи директори ' + MCHJ.dir + ' (кейинги ўринларда — «Ижарага берувчи») бир томондан, ва '
    + ijarachiPre + ' (кейинги ўринларда — «Ижарачи») иккинчи томондан, биргаликда «Томонлар» деб аталган ҳолда, Томонлар ўртасида '
    + shSana + ' тузилган № ' + x.no + '-сонли ижара шартномасининг (кейинги ўринларда — «Шартнома») 9.2-бандига асосан қуйидагилар тўғрисида ушбу қўшимча келишувни туздилар:',
    { al: 'j', ind: true, before: 6, after: 3, sz: 10.5 });
  const B = [];
  B.push('Томонларнинг ўзаро келишувига асосан ' + sanaSoz + 'дан бошлаб Шартноманинг ижара объекти ўзгартирилади: Ижарачи фойдаланишида бўлган ' + eskiD + ' (умумий майдони ' + eskiM + ' м²; кейинги ўринларда — «Эски дўкон») ўрнига Ижарачига '
    + yangiD + ' (умумий майдони ' + yangiM + ' м²; кейинги ўринларда — «Янги дўкон») фойдаланишга берилади.' + (D.sabab ? ' Алмаштириш сабаби: ' + D.sabab + '.' : ''));
  B.push('Шартноманинг рақами, тузилган санаси, амал қилиш муддати' + (x.bepulGacha ? ', ' + KB.kbDmy(x.bepulGacha) + ' гача бўлган бепул фойдаланиш даври' : '') + ', ижара ҳақи' + (x.oylik > 0 ? ' (ойига ' + KB.kbPul(x.oylik) + ' сўм)' : '') + ' ва бошқа барча шартлари ўзгармайди ва Янги дўконга нисбатан тўлиқ қўлланилади. Шартнома матнида «Дўкон» деб келган ўринлар ушбу келишув кучга кирган кундан Янги дўконни англатади.');
  B.push('Ижарачи Эски дўконни ' + sanaSoz + 'да қабул қилиш-топшириш далолатномаси асосида Ижарага берувчига қайтариб топширади; Ижарага берувчи шу куни Янги дўконни қабул қилиш-топшириш далолатномаси асосида Ижарачига топширади. Иккала далолатнома ушбу келишувнинг ажралмас қисми ҳисобланади.');
  B.push('Эски дўкон бўйича Томонларнинг бир-бирига нисбатан ижара ҳақи юзасидан даъволари йўқ' + (x.oylik > 0 ? '' : ' (Шартноманинг 2.1 ва 6.6-бандлари — бепул фойдаланиш)') + '; электр энергияси ҳақи ва Эски дўконга етказилган зарар (бўлса) далолатномада кўрсатилган тартибда ҳисоб-китоб қилинади.');
  if (x.egasi === 'SOTILMAGAN') B.push('Шартноманинг 4-бўлимида назарда тутилган Ижарачининг дўконни устувор тартибда сотиб олиш ҳуқуқи ушбу келишув кучга кирган кундан Янги дўконга нисбатан амал қилади.');
  B.push('Ушбу келишув Томонлар имзолаган кундан кучга киради, Шартноманинг ажралмас қисми ҳисобланади ва 2 (икки) нусхада, бир хил юридик кучга эга ҳолда тузилди — ҳар бир Томонда биттадан сақланади.');
  B.forEach((m, i) => par((i + 1) + '. ' + m, { al: 'j', ind: true, after: 2, sz: 10.5, ls: 1.05 }));
  par('ТОМОНЛАРНИНГ МАНЗИЛЛАРИ ВА РЕКВИЗИТЛАРИ', { al: 'c', b: true, sz: 10.5, before: 5, after: 2 });
  const chap = [MCHJ.nom, 'Манзил: ' + MCHJ.manzil, 'Банк: ' + MCHJ.bank, 'Ҳ/р: ' + MCHJ.hr, 'МФО: ' + MCHJ.mfo + '   СТИР: ' + MCHJ.stir, 'Телефон: ' + MCHJ.tel, 'Директор: ' + MCHJ.dirQ];
  jadval([['ИЖАРАГА БЕРУВЧИ:', 'ИЖАРАЧИ:']].concat(chap.map((c, i) => [c, ijRek[i] || '']))
    .concat([['Имзо: ____________________', 'Имзо: ____________________']]).concat(fishQ(1)), [245, 235], { sz: 9.5, qalin: r => r <= 1 });

  // ---------------- 2-VARAQ: ESKI DO'KONNI QAYTARISH DALOLATNOMASI
  b.appendPageBreak();
  par('ДЎКОННИ ҚАБУЛ ҚИЛИШ-ТОПШИРИШ ДАЛОЛАТНОМАСИ', { al: 'c', b: true, sz: 13, after: 2 });
  par('(эски дўконни қайтариш — № ' + x.no + '-сонли ижара шартномасига ' + KB.kbSozDa(D.sana) + 'ги қўшимча келишувга 1-илова)', { al: 'c', sz: 10.5, after: 6 });
  jadval([['Ангор тумани, Гулистон МФЙ', KB.kbSanaQ(D.sana)]], [250, 230], { al: [AL.l, AL.r], sz: 11 });
  par('Биз, қуйида имзо чекувчилар: топширувчи — Ижарачи ' + ijQisqa + ' ҳамда қабул қилувчи — ' + MCHJ.nom + ' (Ижарага берувчи) номидан директор ' + MCHJ.dir
    + (D.xodim ? ', Ижарага берувчи ходими ' + D.xodim + ' иштирокида' : '') + ', № ' + x.no + '-сонли ижара шартномасига ' + KB.kbSozDa(D.sana) + 'ги қўшимча келишувнинг 3-бандига мувофиқ ушбу далолатномани туздик:',
    { al: 'j', ind: true, before: 8, after: 4 });
  const H = [
    'Ижарачи фойдаланишида бўлган, ' + manzilUy + eskiD + 'ни (умумий майдони ' + eskiM + ' м²; кейинги ўринларда — «Дўкон») ' + sanaSoz + 'да Ижарага берувчига қайтариб топширди, Ижарага берувчи қабул қилиб олди.',
    'Топширилган калитлар сони: ______ дона.   Электр энергияси ҳисоблагичининг кўрсаткичи: ____________________.',
    'Дўкон соз ҳолатда, табиий эскиришни ҳисобга олган ҳолда Ижарачига топширилган ҳолатида қайтарилди; Томонларда Дўконнинг ҳолати юзасидан эътироз йўқ. Аниқланган камчиликлар (бўлса): ____________________________________________________________ — Шартноманинг 6.5-бандига мувофиқ Ижарачи ҳисобидан бартараф этилади.',
    'Ижарачи Дўкондаги ўз товарлари ва мол-мулкини олиб чиқди; Дўконда Ижарачига тегишли мол-мулк қолмади.',
    'Далолатнома 2 (икки) нусхада тузилди — ҳар бир Томонда биттадан сақланади.'
  ];
  H.forEach((m, i) => par((i + 1) + '. ' + m, { al: 'j', ind: true, after: 5, ls: 1.15 }));
  par(' ', { before: 14 });
  jadval([['ТОПШИРДИ (Ижарачи):', 'ҚАБУЛ ҚИЛДИ (Ижарага берувчи):'], [ijImzo, MCHJ.nom + ' директори ' + MCHJ.dirQ], [' ', ' '], ['Имзо: ____________________', 'Имзо: ____________________']]
    .concat(fishQ(0)), [245, 235], { sz: 10.5, qalin: r => r === 0 });
  if (D.xodim) { par(' ', { before: 10 }); par('Иштирок этди (Ижарага берувчи ходими): ____________________ ' + KB.kbQisqa(D.xodim), { sz: 10.5 }); }

  // ---------------- 3-VARAQ: YANGI DO'KONNI TOPSHIRISH DALOLATNOMASI
  b.appendPageBreak();
  par('ДЎКОННИ ҚАБУЛ ҚИЛИШ-ТОПШИРИШ ДАЛОЛАТНОМАСИ', { al: 'c', b: true, sz: 13, after: 2 });
  par('(янги дўконни топшириш — № ' + x.no + '-сонли ижара шартномасига ' + KB.kbSozDa(D.sana) + 'ги қўшимча келишувга 2-илова)', { al: 'c', sz: 10.5, after: 6 });
  jadval([['Ангор тумани, Гулистон МФЙ', KB.kbSanaQ(D.sana)]], [250, 230], { al: [AL.l, AL.r], sz: 11 });
  par('Биз, қуйида имзо чекувчилар: топширувчи — ' + MCHJ.nom + ' (Ижарага берувчи) номидан Устав асосида иш юритувчи директори ' + MCHJ.dir
    + ' ҳамда қабул қилувчи — Ижарачи ' + ijQisqa + (D.xodim ? ', Ижарага берувчи ходими ' + D.xodim + ' иштирокида' : '')
    + ', № ' + x.no + '-сонли ижара шартномасига ' + KB.kbSozDa(D.sana) + 'ги қўшимча келишувнинг 3-бандига ҳамда Шартноманинг 1.2, 3.1.1 ва 3.2.4-бандларига мувофиқ ушбу далолатномани туздик:',
    { al: 'j', ind: true, before: 8, after: 4 });
  const T = [
    'Ижарага берувчи ' + manzilUy + yangiD + 'ни (умумий майдони ' + yangiM + ' м²; кейинги ўринларда — «Дўкон») фойдаланиш учун Ижарачига топширди, Ижарачи қабул қилиб олди.',
    'Ижарачи Дўконни кўздан кечирди; Дўконнинг ҳолати юзасидан Томонларнинг бир-бирига эътирози йўқ. Электр энергияси ҳисоблагичининг кўрсаткичи: ____________________.',
    'Дўкон Ижарачига ' + sanaSoz + 'дан бошлаб № ' + x.no + '-сонли Шартнома шартларида фойдаланишга топширилган ҳисобланади; Шартноманинг муддати' + (x.bepulGacha ? ', бепул фойдаланиш даври (' + KB.kbDmy(x.bepulGacha) + ' гача)' : '') + ' ва бошқа шартлари ўзгармайди.',
    'Ушбу далолатнома Шартноманинг ажралмас қисми бўлиб, 2 (икки) нусхада, бир хил юридик кучга эга ҳолда тузилди — ҳар бир Томонда биттадан сақланади.'
  ];
  T.forEach((m, i) => par((i + 1) + '. ' + m, { al: 'j', ind: true, after: 5, ls: 1.15 }));
  par(' ', { before: 14 });
  jadval([['ТОПШИРДИ (Ижарага берувчи):', 'ҚАБУЛ ҚИЛДИ (Ижарачи):'], [MCHJ.nom + ' директори ' + MCHJ.dirQ, ijImzo], [' ', ' '], ['Имзо: ____________________', 'Имзо: ____________________']]
    .concat(fishQ(1)), [245, 235], { sz: 10.5, qalin: r => r === 0 });
  if (D.xodim) { par(' ', { before: 10 }); par('Иштирок этди (Ижарага берувчи ходими): ____________________ ' + KB.kbQisqa(D.xodim), { sz: 10.5 }); }

  const b0 = b.getChild(0); if (b0.getType() === DM.ElementType.PARAGRAPH && !b0.asParagraph().getText().trim()) b0.removeFromParent();
  const { pdf, bet } = await DP.yasa(model, MI.chromKol({ imzo: 'Ижарачи', sarlavha: '№ ' + x.no + ' — дўконни алмаштириш (' + x.dokon + ' → ' + Y.id + ')', chap: 57, ong: 45 }));
  return { pdf, bet, docx: DX.yasa(model), model };
}

module.exports = { kochirHujjat };
