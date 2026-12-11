// AKS TIZIM — sinov: 📨 direktorga so'rovlar Telegramda tugmalar bilan (lib/tg_sorov.js, lib/tg_kirish.js dagi «sv» yo'li, /tasdiq).
// Tarmoqsiz: Redis, Telegram, Google varaqlari va ilova amallari SOXTA. Haqiqiy modullar yuklanadi — sinov ular eksport qiladigan
// nomlar borligini ham tekshiradi (nom o'zgarsa — shu yerda bilinadi, jonli serverda emas).
// Ishga tushirish: node sinov/tg_sorov_sinov.js
'use strict';
const Module = require('module');
const asl = Module._load;
const soxta = () => new Proxy(function () {}, { get: (t, k) => k === 'then' ? undefined : soxta(), apply: () => soxta(), construct: () => soxta() });

// ---------------------------------------------------------------- soxta Redis
const R = new Map();
const redis = {
  get: async k => R.has(k) ? R.get(k) : null,
  set: async (k, v, ...a) => { if (a.indexOf('NX') >= 0 && R.has(k)) return null; R.set(k, String(v)); return 'OK'; },
  del: async (...k) => { let n = 0; k.forEach(x => { if (R.delete(x)) n++; }); return n; },
};
Module._load = function (nom) {
  if (/(^|\/)db$/.test(nom)) return { redis, pool: soxta(), pg: soxta(), q: soxta() };
  try { return asl.apply(this, arguments); } catch (e) { if (e.code === 'MODULE_NOT_FOUND' && !/^[./]/.test(nom)) return soxta(); throw e; }
};

let xato = 0, jami = 0;
const tek = (nom, shart) => { jami++; if (!shart) xato++; console.log('  ' + (shart ? '✅' : '❌') + ' ' + nom); };
const XL = []; console.error = (...a) => { XL.push(a.join(' ')); };   // kutilgan xatolar ekranni to'ldirmasin

const TG = require('../lib/telegram');
const TT = require('../lib/tg_tasdiq');
const BQ = require('../lib/bayroq');
const J = require('../lib/jurnallar');
const TK = require('../lib/tg_kirish');
const SV = require('../lib/tg_sorov');
const IM = require('../api/imzosiz_yoz'), TY = require('../api/tahrir_yoz'), QY = require('../api/qadam_yoz'), TP = require('../api/topshiriq_yoz');
const TM = require('../api/taminot_yoz'), YU = require('../api/yurist_yoz'), BK = require('../api/bekor_yoz'), DV = require('../api/devon_yoz');
const QH = require('../api/qadam_hujjat'), HY = require('../api/hujjat_yoz'), KP = require('../api/koprik'), SS = require('../api/sessiya'), TQ = require('../api/tasdiq_qaror');

const fn = v => typeof v === 'function';
console.log('0. Haqiqiy modullarda kerakli nomlar bor:');
tek('o\'quvchilar: imzSorovlarYangi, sorovlar, topRowsYangi, qatorlarYangi, bekorJurnalYangi, devonRowsYangi, hjYangi, yuIshlar, hujjatJurnal',
  fn(IM._ichki.imzSorovlarYangi) && fn(QY._ichki.sorovlar) && !!QY._ichki.SOR_V && fn(TP._ichki.topRowsYangi) && !!TP._ichki.TOP_V && fn(TM._ichki.qatorlarYangi) && !!TM._ichki.TAM_V
  && fn(BK._ichki.bekorJurnalYangi) && fn(DV._ichki.devonRowsYangi) && fn(QH._ichki.hjYangi) && fn(J.yuIshlar) && fn(J.hujjatJurnal));
tek('amallar: ijaraImzosizJavob, monSorovJavob, topMalumotTasdiq, taminotTasdiq, yuristTasdiq, bekorTasdiq, devonTasdiq',
  fn(IM.ijaraImzosizJavob) && fn(TY.monSorovJavob) && fn(TY.topMalumotTasdiq) && fn(TM.taminotTasdiq) && fn(YU.yuristTasdiq) && fn(BK.bekorTasdiq) && fn(DV.devonTasdiq));
tek('yordamchilar: topMlSorov, sessiyaOch, koprik.chaqir, tasdiqYangila, srvFayl, TG.api, TG.serverda, faylYubor, adminChatlar, tgXodim',
  fn(TY._ichki.topMlSorov) && fn(SS.sessiyaOch) && fn(KP.chaqir) && fn(TQ._ichki.tasdiqYangila) && fn(HY.srvFayl) && fn(TG.api) && fn(TG.serverda) && fn(TT.faylYubor) && fn(TT.adminChatlar) && fn(TT.tgXodim));
tek('tg_kirish «sv» ni biladi: tugma, xabar eksport qilingan', fn(TK.tugma) && fn(TK.xabar));

// ---------------------------------------------------------------- soxta baza
const DB = {};
function bazaYangi() {
  DB.imz = [{ id: 12, no: 'IJ-27', fish: 'Aliyev Vali', dokon: 'A-12', kim: 'Karimov S.', sabab: 'Ijarachi kelmadi, shartnomani imzolamadi', holati: 'Kutilmoqda' },
    { id: 13, no: 'IJ-28', fish: 'Band Mijoz', dokon: 'A-13', kim: 'Karimov S.', sabab: 'Kelmadi', holati: 'Kutilmoqda' }];
  DB.sor = [
    { id: 31, kim: 'Karimov S.', tur: 'xat_bekor', kalit: 'X-5', sabab: 'Mijoz qarzini to\'ladi', holati: 'Kutilmoqda', malumot: '' },
    { id: 32, kim: 'Karimov S.', tur: 'tahrir', kalit: 'S-100', sabab: 'Pasport almashgan', holati: 'Kutilmoqda', malumot: JSON.stringify({ d: { pasport: 'AB1234567' } }) },
    { id: 33, kim: 'Karimov S.', tur: 'tahrir', kalit: 'S-200', sabab: 'Yangi raqam', holati: 'Kutilmoqda', malumot: JSON.stringify({ d: { tel: '902223344' }, f: [['Telefon', '90 111 22 33', '90 222 33 44']] }) },
    { id: 34, kim: 'Karimov S.', tur: 'taqiq_sotuv', kalit: 'D-7', sabab: 'Xaridor tayyor', holati: 'Kutilmoqda', malumot: JSON.stringify({ mid: 5, fish: 'Xaridor X.' }) },
    { id: 35, kim: 'Karimov S.', tur: 'xat_bekor', kalit: 'X-6', sabab: 'Xato yuborilgan', holati: 'Tasdiqlandi', javobKim: 'Direktor D.', javobVaqt: '10.12.2026 09:00', malumot: '' },
  ];
  DB.top = [{ id: 501, kalit: 'malumot|S-200|tel', holati: 'Tekshiruvda' }, { id: 502, kalit: 'malumot|S-100|tel', holati: 'Bajarildi' }];
  DB.tam = [{ id: 1, partiya: 'П-0007', nom: 'Sement', taminotchi: 'Qurilish MChJ', summa: 1500000, holati: 'Kutilmoqda' },
    { id: 2, partiya: 'П-0007', nom: 'Qum', taminotchi: 'Qurilish MChJ', summa: 500000, holati: 'Kutilmoqda' },
    { id: 3, partiya: 'П-0008', nom: 'Bo\'yoq', taminotchi: 'Rang MChJ', summa: 300000, holati: 'Kutilmoqda' }];
  DB.yu = [{ id: 71, no: 'S-300', holati: 'Tasdiq kutilmoqda', fish: 'Qarzdor A.', dokon: 'B-3', undiruvchi: 'Undiruvchi U.', sorovSabab: 'Uchta xat yuborildi, to\'lamadi', sorovVaqt: '30.11.2026 10:00:00' },
    { id: 72, no: 'S-301', holati: 'Yopish so\'ralgan', fish: 'Qarzdor B.', dokon: 'B-4', yurist: 'Yurist Y.', yopishSabab: 'Mol-mulki yo\'q' }];
  DB.bek = [{ id: 81, no: 'S-400', holati: 'Tasdiq kutilmoqda', shablon: '', tur: 'Sotuv', fish: 'Mijoz M.', dokon: 'C-1', raqam: 'B-9', sana: '10.12.2026', sabab: 'To\'lov to\'xtagan', jami: 100000000, tolangan: 40000000, jarima: 5000000, qaytar: 35000000, kim: 'Karimov S.' },
    { id: 82, no: 'S-401', holati: 'Tasdiq kutilmoqda', shablon: 'XARIDOR', tur: 'Sotuv', fish: 'Xaridor', dokon: 'C-2', raqam: 'B-10', sana: '10.12.2026', sabab: 'O\'zi so\'radi', jami: 1, tolangan: 1, jarima: 0, qaytar: 1, kim: 'Direktor D.' }];
  DB.hj = [{ id: 901, no: 'S-400', turi: 'BEKOR_BUYRUQ', faylId: 'f1', holati: 'Faol', nom: 'buyruq.pdf' }, { id: 902, no: 'S-400', turi: 'BEKOR_XABARNOMA', faylId: 'f2', holati: 'Faol', nom: 'xabarnoma.pdf' },
    { id: 903, no: 'S-400', turi: 'BEKOR_BUYRUQ', faylId: 'f0', holati: 'Bekor', nom: 'eski.pdf' }];
  DB.dev = [{ id: 91, turi: 'Kirim', holati: 'Tekshiruvda', tartib: 15, tashkilot: 'Tuman hokimligi', ijrochi: 'Karimov S.', muddat: '15.12.2026', mazmun: 'Ma\'lumot so\'raladi', rez: 'Javob tayyorlansin', yordam: [],
    ijro: JSON.stringify({ top: { 'Karimov S.': { v: '11.12.2026 09:00', h: 'Javob xati yuborildi', jr: '45', js: '10.12.2026', f: 'f3' } } }) },
    { id: 92, turi: 'Chiqim', holati: 'Tekshiruvda', tartib: 16, tashkilot: 'Boshqa', ijrochi: 'X', yordam: [], ijro: '{}' }];
}
const holat = { tg: true, adminlar: ['777'], amalXato: '', tgXato: null, oqishXato: '' };
const TGK = [], AMAL = [], KOP = [];
let msgN = 1000, cbN = 0;
const DIR = { fish: 'Direktor D.', kod: 'DIR', huquq: 'admin', admin: true, yurist: false, tg: '777' };

// Telegram, direktor, bazadan o'qish — soxta
TG.serverda = async () => holat.tg;
TG.api = async (metod, p, fayl) => { TGK.push({ metod, p: p || {}, fayl: fayl || null }); if (holat.tgXato && holat.tgXato(metod, p || {})) throw new Error('Telegram javob bermadi'); return { message_id: ++msgN, ok: true }; };
TT.tgXodim = async id => String(id) === '777' ? DIR : String(id) === '555' ? { fish: 'Karimov S.', kod: 'XOD', huquq: 'xodim', admin: false, yurist: false, tg: '555' } : null;
TT.adminChatlar = async () => holat.adminlar;
const oqi = (nom, ish) => async () => { if (holat.oqishXato === nom) throw new Error('Google o\'qilmadi'); return ish(); };
IM._ichki.imzSorovlarYangi = oqi('imz', () => ({ L: DB.imz }));
QY._ichki.sorovlar = oqi('sor', () => ({ L: DB.sor }));
TP._ichki.topRowsYangi = async () => ({ L: DB.top });
TM._ichki.qatorlarYangi = oqi('tam', () => DB.tam);
BK._ichki.bekorJurnalYangi = oqi('bek', () => DB.bek);
DV._ichki.devonRowsYangi = oqi('dev', () => ({ L: DB.dev }));
QH._ichki.hjYangi = async () => DB.hj;
J.yuIshlar = oqi('yu', () => DB.yu);
J.hujjatJurnal = async () => DB.hj;
HY.srvFayl = fid => ({ nom: fid + '.pdf', bytes: Buffer.from('fayl ' + fid) });
KP.chaqir = async (f, kod, args) => { KOP.push({ f, kod, args }); return { ok: true }; };

// ilova amallari — soxta: chaqiruvni yozadi, qatorni yopadi va haqiqiy amal kabi SV.qarorFon ni chaqiradi
const amal = (nom, ish) => async a => {
  const tok = String(a[0]).split('|')[1];
  AMAL.push({ f: nom, a, ses: R.has('ses:' + tok) && R.get('ses:' + tok) === String(a[0]).split('|')[0] });
  if (holat.amalXato) throw new Error(holat.amalXato);
  return ish(a);
};
const yop = (L, id, ha, bor, yoq) => { const x = L.find(z => String(z.id) === String(id)); if (x) { x.holati = ha ? bor : yoq; x.javobKim = 'Direktor D.'; x.javobVaqt = '11.12.2026 12:00'; } return x; };
IM.ijaraImzosizJavob = amal('ijaraImzosizJavob', a => { yop(DB.imz, a[1], a[2], 'Tasdiqlandi', 'Rad etildi'); SV.qarorFon('i' + a[1], a[2], DIR.fish, a[3], 'Ijara bekor qilindi, do\'kon bo\'shadi.'); return { ok: true, natija: 'Ijara bekor qilindi, do\'kon bo\'shadi.' }; });
TY.monSorovJavob = amal('monSorovJavob', a => { yop(DB.sor, a[1], a[2], 'Tasdiqlandi', 'Rad etildi'); SV.qarorFon('s' + a[1], a[2], DIR.fish, a[3], 'Bajarildi.'); return { ok: true, natija: 'Bajarildi.' }; });
TY.topMalumotTasdiq = amal('topMalumotTasdiq', a => { yop(DB.sor, 33, a[2], 'Tasdiqlandi', 'Rad etildi'); SV.qarorFon('s33', a[2], DIR.fish, a[3], 'Ma\'lumot yozildi.'); return { ok: true, natija: 'Ma\'lumot yozildi.' }; });
TM.taminotTasdiq = amal('taminotTasdiq', a => { DB.tam.forEach(z => { if (z.partiya === a[1]) z.holati = a[2] ? 'Tasdiqlandi' : 'Rad etildi'; }); SV.qaror('t' + a[1], a[2], DIR.fish, a[3], 'qarzga qo\'shildi').then(ok => { if (!ok) KOP.push({ f: 'taminot-eski-natija' }); }); return { ok: true, natija: 'Tasdiqlandi.' }; });
YU.yuristTasdiq = amal('yuristTasdiq', a => { const x = DB.yu.find(z => String(z.id) === String(a[1])); const k = (x.holati === 'Tasdiq kutilmoqda' ? 'y' : 'z') + x.id; x.holati = a[2] ? 'Yuristda' : 'Qaytarildi'; SV.qarorFon(k, a[2], DIR.fish, a[3], 'Ish yuristga o\'tdi.'); return { ok: true }; });
BK.bekorTasdiq = amal('bekorTasdiq', a => { const x = yop(DB.bek, a[1], a[2], 'Bekor qilindi', 'Rad etildi'); x.tKim = DIR.fish; SV.qarorFon('b' + a[1], a[2], DIR.fish, a[3], 'Shartnoma bekor qilindi.'); return { ok: true, natija: 'Shartnoma bekor qilindi.' }; });
DV.devonTasdiq = amal('devonTasdiq', a => { yop(DB.dev, a[1], a[2], 'Ijro etildi', 'Ijroda'); SV.qarorFon('d' + a[1], a[2], DIR.fish, a[3], 'Kirim xat №15 — ijro etildi.'); return { ok: true, natija: 'Kirim xat №15 — ijro etildi.' }; });

// ---------------------------------------------------------------- yordamchilar
const toza = () => { TGK.length = 0; AMAL.length = 0; KOP.length = 0; };
const hammasiToza = () => { toza(); R.clear(); bazaYangi(); holat.tg = true; holat.adminlar = ['777']; holat.amalXato = ''; holat.tgXato = null; holat.oqishXato = ''; };
const tin = async () => { for (let i = 0; i < 8; i++) await new Promise(r => setImmediate(r)); };
const son = metod => TGK.filter(z => z.metod === metod).length;
const oxir = metod => { for (let i = TGK.length - 1; i >= 0; i--) if (TGK[i].metod === metod) return TGK[i]; return null; };
const kodlar = p => (((p || {}).reply_markup || {}).inline_keyboard || []).map(r => r.map(b => b.callback_data).join(',')).join(' / ');
const yozuvlar = p => (((p || {}).reply_markup || {}).inline_keyboard || []).map(r => r.map(b => b.text).join(',')).join(' / ');
const bos = (data, msg, kim) => TK.tugma(TT.haqiqiy(), { id: 'cb' + (++cbN), data, from: { id: kim || 777 }, message: { message_id: msg, chat: { id: 777 } } });
const yoz = (matn, kim, chat) => TK.xabar(TT.haqiqiy(), { chat: { id: chat || kim || 777, type: 'private' }, from: { id: kim || 777 }, text: matn });
const refMsg = ref => Number(String(ref).split(' ')[0].split(':')[2]);
const teglarYopiq = h => { const st = []; let ok = true; String(h).replace(/<(\/?)([a-z]+)[^>]*>/gi, (m, y, t) => { if (y) { if (st.pop() !== t) ok = false; } else st.push(t); return m; });
  return ok && !st.length && !/<[^>]*$/.test(String(h)) && !/&[a-z#0-9]*$/i.test(String(h)); };

(async () => {
  // ================================================================ 1
  console.log('1. So\'rov yuborish (yubor):');
  hammasiToza();
  let ref = await SV.yubor('XOD', 'i12', 'ESKI MATN', DB.imz[0]);
  let x = oxir('sendMessage');
  tek('tugmali bitta xabar direktorga ketdi', son('sendMessage') === 1 && x.p.chat_id === '777' && /^m:777:\d+$/.test(ref));
  tek('tugmalar: ✅ Tasdiqlayman / ✖ Rad etish', kodlar(x.p) === 'sv|A|i12,sv|R|i12' && yozuvlar(x.p) === '✅ Tasdiqlayman,✖ Rad etish');
  tek('matnda shartnoma, mijoz, sabab va «pastdagi tugmalar» bor', /IJ-27/.test(x.p.text) && /Aliyev Vali/.test(x.p.text) && /imzolamadi/.test(x.p.text) && /pastdagi tugmalar/.test(x.p.text) && x.p.parse_mode === 'HTML');
  tek('eski matnli xabar KETMADI', KOP.length === 0);
  tek('xabar manzili va matni esda qoldi (Redis)', R.get('sv_tgx:i12') === ref && /IJ-27/.test(R.get('sv_matn:i12') || ''));

  toza(); R.set('yozuv_yondi:tg_sorov', '0');
  ref = await SV.yubor('XOD', 'i12', 'ESKI MATN', DB.imz[0]);
  tek('bayroq o\'chiq — avvalgi matnli xabar ketadi, tugma yo\'q', ref === '' && TGK.length === 0 && KOP.length === 1 && KOP[0].f === 'koprikTgYubor' && KOP[0].kod === 'XOD' && KOP[0].args[0] === 'ESKI MATN');
  R.delete('yozuv_yondi:tg_sorov');

  toza(); holat.tg = false;
  await SV.yubor('XOD', 'i12', 'ESKI MATN', DB.imz[0]);
  tek('server Telegram yo\'li o\'chiq — avvalgi xabar', TGK.length === 0 && KOP.length === 1);
  holat.tg = true;

  toza(); holat.adminlar = [];
  await SV.yubor('XOD', 'i12', 'ESKI MATN', DB.imz[0]);
  tek('direktorning Telegram\'i yo\'q — avvalgi xabar', TGK.length === 0 && KOP.length === 1);
  holat.adminlar = ['777'];

  toza();
  await SV.yubor('XOD', 's35', 'ESKI MATN');
  tek('javob berilgan so\'rov — tugma yuborilmaydi (avvalgi xabar)', TGK.length === 0 && KOP.length === 1);
  toza();
  await SV.yubor('XOD', 's35', '');
  tek('avvalgi matn bo\'sh bo\'lsa — hech narsa ketmaydi', TGK.length === 0 && KOP.length === 0);

  toza(); holat.tgXato = () => true;
  ref = await SV.yubor('XOD', 'i12', 'ESKI MATN', DB.imz[0]);
  tek('Telegram xato bersa — avvalgi xabar ketadi (so\'rov yo\'qolmaydi)', ref === '' && KOP.length === 1);
  holat.tgXato = null;

  toza(); holat.adminlar = ['777', '888'];
  ref = await SV.yubor('XOD', 's31', 'ESKI');
  tek('ikki direktor — ikkalasiga, qator bazadan o\'qildi', son('sendMessage') === 2 && ref.split(' ').length === 2 && /Xatni bekor qilish/.test(oxir('sendMessage').p.text));
  holat.adminlar = ['777'];

  toza();
  await SV.yubor('XOD', 'q5', 'ESKI');
  tek('noma\'lum tur — avvalgi xabar', TGK.length === 0 && KOP.length === 1);
  toza(); holat.oqishXato = 'sor';
  await SV.yubor('XOD', 's31', 'ESKI');
  tek('baza o\'qilmasa — avvalgi xabar', TGK.length === 0 && KOP.length === 1);
  holat.oqishXato = '';

  // ================================================================ 2
  console.log('2. Ijarani bekor qilish — ikki bosqichli tasdiq:');
  hammasiToza();
  ref = await SV.yubor('XOD', 'i12', 'ESKI', DB.imz[0]); let msg = refMsg(ref); toza();
  let r = await bos('sv|A|i12', msg, 555);
  tek('direktor bo\'lmagan odam bossa — rad, amal yo\'q', AMAL.length === 0 && /faqat direktor/.test(oxir('answerCallbackQuery').p.text) && r.natija === 'direktor emas');
  toza();
  r = await bos('sv|A|i12', msg);
  x = oxir('editMessageReplyMarkup');
  tek('birinchi ✅ — hali hech narsa bekor bo\'lmaydi', AMAL.length === 0 && DB.imz[0].holati === 'Kutilmoqda');
  tek('o\'rniga «✅ Ha — ijarani bekor qilaman» va «↩ Orqaga» chiqadi', !!x && x.p.message_id === msg && kodlar(x.p) === 'sv|Y|i12 / sv|B|i12' && /Ha — ijarani bekor qilaman/.test(yozuvlar(x.p)));
  toza();
  await bos('sv|B|i12', msg);
  tek('«↩ Orqaga» — avvalgi ikki tugma qaytadi, amal yo\'q', AMAL.length === 0 && kodlar(oxir('editMessageReplyMarkup').p) === 'sv|A|i12,sv|R|i12');
  toza();
  r = await bos('sv|Y|i12', msg); await tin();
  tek('«✅ Ha» — amal bir marta, direktor nomidan (qisqa sessiya bilan)', AMAL.length === 1 && AMAL[0].f === 'ijaraImzosizJavob' && /^DIR\|[0-9a-f]{32}$/.test(AMAL[0].a[0]) && AMAL[0].a[1] === '12' && AMAL[0].a[2] === true && AMAL[0].a[3] === '' && AMAL[0].ses === true);
  tek('sessiya amaldan keyin o\'chirildi', ![...R.keys()].some(k => k.indexOf('ses:') === 0));
  x = oxir('editMessageText');
  tek('xabar BIR marta yangilandi: natija yozildi, tugmalar o\'chdi', son('editMessageText') === 1 && x.p.message_id === msg && /✅ Tasdiqlandi — Direktor D\./.test(x.p.text) && x.p.reply_markup.inline_keyboard.length === 0);
  tek('yangilangan matnda «✅ bossangiz» qatori yo\'q, so\'rov matni qolgan, teglar yopiq', !/bossangiz/.test(x.p.text) && /IJ-27/.test(x.p.text) && teglarYopiq(x.p.text));
  tek('xabar manzili unutildi (qayta yangilanmaydi)', !R.has('sv_tgx:i12') && !R.has('sv_ish:i12'));
  toza();
  r = await bos('sv|A|i12', msg);
  tek('yana bosilsa — «Allaqachon javob berilgan», amal yo\'q, tugmalar o\'chadi', AMAL.length === 0 && /Allaqachon javob berilgan: Tasdiqlandi \(Direktor D\./.test(oxir('answerCallbackQuery').p.text) && kodlar(oxir('editMessageReplyMarkup').p) === '');

  // ================================================================ 3
  console.log('3. Rad etish — tayyor sabab bilan (xatni bekor qilish):');
  hammasiToza();
  ref = await SV.yubor('XOD', 's31', 'ESKI'); msg = refMsg(ref); toza();
  await bos('sv|A|s31', msg);
  tek('xatni bekor qilish ham ikkinchi «Ha» ni so\'raydi', AMAL.length === 0 && /Ha — xatni bekor qilaman/.test(yozuvlar(oxir('editMessageReplyMarkup').p)));
  toza();
  await bos('sv|R|s31', msg);
  x = oxir('editMessageReplyMarkup');
  tek('✖ — sabablar ro\'yxati, «✍ Boshqa — yozaman», «↩ Orqaga»', AMAL.length === 0 && kodlar(x.p) === 'sv|S|s31|0 / sv|S|s31|1 / sv|S|s31|2 / sv|W|s31 / sv|B|s31');
  toza();
  await bos('sv|S|s31|9', msg);
  tek('yo\'q sabab raqami — amal yo\'q', AMAL.length === 0 && /Sabab topilmadi/.test(oxir('answerCallbackQuery').p.text));
  toza();
  await bos('sv|S|s31|1', msg); await tin();
  tek('tayyor sabab — rad amali sababi bilan', AMAL.length === 1 && AMAL[0].f === 'monSorovJavob' && AMAL[0].a[1] === '31' && AMAL[0].a[2] === false && AMAL[0].a[3] === 'Sabab asosli emas');
  x = oxir('editMessageText');
  tek('xabarda «✖ Rad etildi … «sabab»», tugmalar o\'chdi', son('editMessageText') === 1 && /✖ Rad etildi — Direktor D\..*«Sabab asosli emas»/.test(x.p.text) && x.p.reply_markup.inline_keyboard.length === 0);

  // ================================================================ 4
  console.log('4. Ta\'minot — rad etish sababni yozib, tasdiq ikki bosishda:');
  hammasiToza();
  ref = await SV.yubor('XOD', 'tП-0007', 'ESKI', SV._ichki.partiyaYig('П-0007', DB.tam.filter(z => z.partiya === 'П-0007'))); msg = refMsg(ref);
  x = oxir('sendMessage');
  tek('ta\'minot xabari: partiya, ta\'minotchi, 2 pozitsiya, 2 000 000', /П-0007/.test(x.p.text) && /Qurilish MChJ/.test(x.p.text) && /2 pozitsiya/.test(x.p.text) && /2 000 000/.test(x.p.text) && /Sement/.test(x.p.text));
  toza();
  await bos('sv|W|tП-0007', msg);
  tek('«✍ Boshqa — yozaman» — sabab so\'raladi, amal yo\'q', AMAL.length === 0 && R.get('tg_tsw:777') === JSON.stringify({ sv: 'tП-0007' }) && !!oxir('sendMessage').p.reply_markup.force_reply);
  toza();
  r = await yoz('yo\'q');
  tek('juda qisqa sabab — qabul qilinmaydi, amal yo\'q', AMAL.length === 0 && /Sabab juda qisqa/.test(oxir('sendMessage').p.text));
  await bos('sv|W|tП-0007', msg); toza();
  r = await yoz('Narxi bozordan qimmat', 555, 777);
  tek('sababni direktor bo\'lmagan odam yozsa — rad', AMAL.length === 0 && /faqat direktor/.test(oxir('sendMessage').p.text));
  await bos('sv|W|tП-0007', msg); toza();
  r = await yoz('Narxi bozordan  qimmat'); await tin();
  tek('yozilgan sabab bilan rad amali', AMAL.length === 1 && AMAL[0].f === 'taminotTasdiq' && AMAL[0].a[1] === 'П-0007' && AMAL[0].a[2] === false && AMAL[0].a[3] === 'Narxi bozordan qimmat' && AMAL[0].ses === true);
  tek('xabar yangilandi, eski natija xabari QO\'SHILMADI', son('editMessageText') === 1 && /✖ Rad etildi.*Narxi bozordan qimmat/.test(oxir('editMessageText').p.text) && !KOP.some(z => z.f === 'taminot-eski-natija'));
  tek('sabab kutish belgisi o\'chdi', !R.has('tg_tsw:777'));
  toza();
  ref = await SV.yubor('XOD', 'tП-0008', 'ESKI'); msg = refMsg(ref); toza();
  await bos('sv|A|tП-0008', msg);
  tek('ta\'minot: birinchi ✅ — qarz hali yozilmaydi, «✅ Ha — tasdiqlayman, qarzga qo\'shilsin» so\'raladi', AMAL.length === 0 && /Ha — tasdiqlayman, qarzga qo\'shilsin/.test(yozuvlar(oxir('editMessageReplyMarkup').p)) && DB.tam[2].holati === 'Kutilmoqda');
  await bos('sv|Y|tП-0008', msg); await tin();
  tek('«Ha» dan keyin — tasdiq amali, xabar yangilandi', AMAL.length === 1 && AMAL[0].a[1] === 'П-0008' && AMAL[0].a[2] === true && /✅ Tasdiqlandi/.test(oxir('editMessageText').p.text));
  toza();
  await SV.yubor('XOD', 'tП-0009', 'ESKI');
  tek('yo\'q partiya — tugma yo\'q, avvalgi xabar', TGK.length === 0 && KOP.length === 1);

  // ================================================================ 5
  console.log('5. Shartnoma tahriri — qaysi amal orqali:');
  hammasiToza();
  ref = await SV.yubor('XOD', 's33', 'ESKI'); msg = refMsg(ref);
  x = oxir('sendMessage');
  tek('tahrir xabarida o\'zgarish ko\'rinadi: eski → yangi', /Shartnoma tahriri/.test(x.p.text) && /S-200/.test(x.p.text) && /90 111 22 33 → <b>90 222 33 44<\/b>/.test(x.p.text));
  toza();
  await bos('sv|A|s33', msg); await tin();
  tek('ma\'lumot topshirig\'i kutayotgan bo\'lsa — topshiriq orqali (u ham yopiladi)', AMAL.length === 1 && AMAL[0].f === 'topMalumotTasdiq' && String(AMAL[0].a[1]) === '501' && AMAL[0].a[2] === true);
  ref = await SV.yubor('XOD', 's32', 'ESKI'); msg = refMsg(ref);
  tek('maydon nomi o\'zbekcha: «Pasport: AB1234567»', /Pasport: <b>AB1234567<\/b>/.test(oxir('sendMessage').p.text));
  toza();
  await bos('sv|A|s32', msg); await tin();
  tek('topshiriqsiz tahrir — oddiy so\'rov amali, bir bosishda', AMAL.length === 1 && AMAL[0].f === 'monSorovJavob' && AMAL[0].a[1] === '32' && AMAL[0].a[2] === true);
  ref = await SV.yubor('XOD', 's34', 'ESKI'); msg = refMsg(ref);
  tek('taqiqdagi do\'kon xabari: do\'kon va mijoz', /D-7/.test(oxir('sendMessage').p.text) && /Xaridor X\./.test(oxir('sendMessage').p.text));

  // ================================================================ 6
  console.log('6. Yurist so\'rovlari:');
  hammasiToza();
  ref = await SV.yubor('UND', 'y71', '', DB.yu[0]); msg = refMsg(ref);
  x = oxir('sendMessage');
  tek('yuristga o\'tkazish so\'rovi direktorga tugma bilan keladi (avval xabar yo\'q edi)', !!x && /Yuristga o\'tkazish so\'rovi/.test(x.p.text) && /S-300/.test(x.p.text) && /Undiruvchi U\./.test(x.p.text) && kodlar(x.p) === 'sv|A|y71,sv|R|y71');
  toza();
  await bos('sv|A|y71', msg); await tin();
  tek('yuristga o\'tkazish — bir bosishda', AMAL.length === 1 && AMAL[0].f === 'yuristTasdiq' && AMAL[0].a[1] === '71' && AMAL[0].a[2] === true);
  ref = await SV.yubor('YUR', 'z72', '', DB.yu[1]); msg = refMsg(ref);
  tek('yopish so\'rovi xabari: yurist va sabab', /undirib bo\'lmadi/.test(oxir('sendMessage').p.text) && /Yurist Y\./.test(oxir('sendMessage').p.text) && /Mol-mulki/.test(oxir('sendMessage').p.text));
  toza();
  await bos('sv|A|z72', msg);
  tek('ishni yopish — ikkinchi «✅ Ha — ishni yopaman» so\'raladi', AMAL.length === 0 && /Ha — ishni yopaman/.test(yozuvlar(oxir('editMessageReplyMarkup').p)));
  await bos('sv|Y|z72', msg); await tin();
  tek('«Ha» dan keyin yopish amali', AMAL.length === 1 && AMAL[0].f === 'yuristTasdiq' && AMAL[0].a[1] === '72' && AMAL[0].a[2] === true);
  toza();
  await bos('sv|A|y72', msg);
  tek('boshqa holatdagi ishga eski tugma — «Allaqachon javob berilgan»', AMAL.length === 0 && /Allaqachon javob berilgan/.test(oxir('answerCallbackQuery').p.text));

  // ================================================================ 7
  console.log('7. Shartnomani bekor qilish (skanlar bilan):');
  hammasiToza();
  ref = await SV.yubor('XOD', 'b81', ''); msg = refMsg(ref);
  const D = TGK.filter(z => z.metod === 'sendDocument');
  tek('ikkala skan yuboriladi, tugmalar oxirgisi ostida', D.length === 2 && D[0].fayl.nom === 'buyruq.pdf' && D[1].fayl.nom === 'xabarnoma.pdf' && !D[0].p.reply_markup && kodlar(D[1].p) === 'sv|A|b81,sv|R|b81' && /^d:777:\d+$/.test(ref));
  tek('izohda summalar: shartnoma, to\'langan, jarima, qaytariladi', /100 000 000/.test(D[1].p.caption) && /40 000 000/.test(D[1].p.caption) && /5 000 000/.test(D[1].p.caption) && /35 000 000/.test(D[1].p.caption) && D[1].p.caption.length <= 1024 && teglarYopiq(D[1].p.caption));
  toza();
  await bos('sv|A|b81', msg);
  tek('birinchi ✅ — shartnoma hali bekor bo\'lmaydi, «✅ Ha — shartnomani bekor qilaman»', AMAL.length === 0 && /Ha — shartnomani bekor qilaman/.test(yozuvlar(oxir('editMessageReplyMarkup').p)));
  await bos('sv|Y|b81', msg); await tin();
  x = oxir('editMessageCaption');
  tek('«Ha» — bekor qilish amali, fayl ostidagi izoh yangilandi', AMAL.length === 1 && AMAL[0].f === 'bekorTasdiq' && AMAL[0].a[1] === '81' && AMAL[0].a[2] === true && son('editMessageCaption') === 1 && /✅ Tasdiqlandi/.test(x.p.caption) && x.p.caption.length <= 1024 && teglarYopiq(x.p.caption));
  toza();
  ref = await SV.yubor('XOD', 'b82', '');
  tek('«xaridor tashabbusi» (direktor o\'zi yakunlaydi) — so\'rov sifatida yuborilmaydi', ref === '' && TGK.length === 0 && KOP.length === 0);

  // ================================================================ 8
  console.log('8. Kirim xat ijrosi:');
  hammasiToza();
  ref = await SV.yubor('XOD', 'd91', 'ESKI DIREKTOR XABARI'); msg = refMsg(ref);
  x = oxir('sendDocument');
  tek('ijrochi yuklagan fayl bilan, tugmalar: ✅ Qabul qilaman / ↩ Qaytarish', !!x && x.fayl.nom === 'f3.pdf' && yozuvlar(x.p) === '✅ Qabul qilaman,↩ Qaytarish' && /Kirim xat №15/.test(x.p.caption) && /Javob xati yuborildi/.test(x.p.caption) && KOP.length === 0);
  toza();
  await bos('sv|R|d91', msg);
  tek('qaytarish sabablari «↩» bilan', /^↩ Ijro to\'liq emas/.test(yozuvlar(oxir('editMessageReplyMarkup').p)));
  toza();
  await bos('sv|S|d91|0', msg); await tin();
  tek('qaytarish amali sababi bilan, xabarda «↩ Qaytarildi»', AMAL.length === 1 && AMAL[0].f === 'devonTasdiq' && AMAL[0].a[1] === '91' && AMAL[0].a[2] === false && AMAL[0].a[3] === 'Ijro to\'liq emas' && /↩ Qaytarildi/.test(oxir('editMessageCaption').p.caption));
  toza();
  await SV.yubor('XOD', 'd92', 'ESKI');
  tek('chiqim xat — so\'rov emas (avvalgi xabar)', TGK.length === 0 && KOP.length === 1);

  // ================================================================ 9
  console.log('9. Qaror ilovada chiqsa, xatolar, qulf:');
  hammasiToza();
  ref = await SV.yubor('XOD', 's34', 'ESKI'); msg = refMsg(ref); toza();
  let ok = await SV.qaror('s34', true, 'Direktor D.', '', 'Ruxsat berildi.');
  tek('ilovada tasdiqlansa — Telegramdagi xabar ham yangilanadi, tugmalar o\'chadi', ok === true && son('editMessageText') === 1 && oxir('editMessageText').p.message_id === msg && /✅ Tasdiqlandi — Direktor D\..*Ruxsat berildi/.test(oxir('editMessageText').p.text));
  toza();
  ok = await SV.qaror('s34', true, 'Direktor D.', '', 'Ruxsat berildi.');
  tek('ikkinchi marta — hech narsa (xabar yo\'q deb javob)', ok === false && TGK.length === 0);
  tek('tugmali xabari bo\'lmagan so\'rov — false, xato yo\'q', (await SV.qaror('s999', false, 'D', 'sabab')) === false && (await SV.qaror('q1', true, 'D')) === false);

  hammasiToza();
  ref = await SV.yubor('XOD', 'i12', 'ESKI', DB.imz[0]); msg = refMsg(ref); toza();
  holat.amalXato = 'Do\'kon band — avval to\'lovni tekshiring';
  r = await bos('sv|Y|i12', msg); await tin();
  tek('amal xato bersa — xato ko\'rsatiladi, so\'rov ochiq, tugmalar qoladi', /Do\'kon band/.test(oxir('answerCallbackQuery').p.text) && /Do\'kon band/.test(oxir('sendMessage').p.text) && son('editMessageText') === 0 && son('editMessageReplyMarkup') === 0 && R.has('sv_tgx:i12') && DB.imz[0].holati === 'Kutilmoqda');
  tek('xatodan keyin ham sessiya va qulf tozalangan', ![...R.keys()].some(k => k.indexOf('ses:') === 0) && !R.has('sv_ish:i12'));
  holat.amalXato = '';
  toza(); R.set('sv_ish:i12', '1');
  r = await bos('sv|Y|i12', msg);
  tek('shu so\'rov bo\'yicha qaror bajarilayotgan bo\'lsa — ikkinchi bosish kutadi, amal yo\'q', AMAL.length === 0 && /hozir bajarilmoqda/.test(oxir('answerCallbackQuery').p.text));
  R.delete('sv_ish:i12');

  toza(); R.delete('sv_tgx:i13');
  r = await bos('sv|Y|i13', 4242); await tin();
  tek('xabar esda bo\'lmasa ham (masalan /tasdiq dan oldingi) — amal bajariladi, tugmalar shu yerda o\'chadi, natija alohida yoziladi',
    AMAL.length === 1 && AMAL[0].a[1] === '13' && kodlar(oxir('editMessageReplyMarkup').p) === '' && oxir('editMessageReplyMarkup').p.message_id === 4242 && /✅ Tasdiqlandi/.test(oxir('sendMessage').p.text));
  toza();
  r = await bos('sv|A|q5', 1);
  tek('noma\'lum tur — «So\'rov topilmadi»', AMAL.length === 0 && /So\'rov topilmadi/.test(oxir('answerCallbackQuery').p.text));
  r = await bos('sv|A|i999', 77);
  tek('yo\'q so\'rov — «So\'rov topilmadi», tugmalar o\'chadi', AMAL.length === 0 && oxir('editMessageReplyMarkup').p.message_id === 77 && kodlar(oxir('editMessageReplyMarkup').p) === '');
  toza(); holat.oqishXato = 'imz';
  r = await bos('sv|A|i12', 5);
  tek('baza o\'qilmasa — xato aytiladi, amal yo\'q', AMAL.length === 0 && /Google o\'qilmadi/.test(oxir('answerCallbackQuery').p.text));
  holat.oqishXato = '';

  hammasiToza();
  const q = TT.quruq();
  r = await TK.tugma(q, { id: 'q1', data: 'sv|Y|i12', from: { id: 777 }, message: { message_id: 1, chat: { id: 777 } } });
  tek('quruq (sinov) rejimida — amal chaqirilmaydi, faqat jurnal', AMAL.length === 0 && TGK.length === 0 && q.log.some(z => /SO'ROV ✅ i12/.test(z.yozuv || '')));

  // ================================================================ 10
  console.log('10. Uzun matnlar Telegram chegarasidan oshmaydi:');
  hammasiToza();
  const uzun = 'Juda <uzun> & murakkab sabab. '.repeat(40);
  DB.imz[0].sabab = uzun; DB.imz[0].fish = 'F'.repeat(300);
  ref = await SV.yubor('XOD', 'i12', 'ESKI', DB.imz[0]); msg = refMsg(ref);
  x = oxir('sendMessage');
  tek('uzun so\'rov: matn qisqartirilgan, teglar yopiq, belgilar buzilmagan', x.p.text.length <= 760 && teglarYopiq(x.p.text) && /pastdagi tugmalar/.test(x.p.text));
  toza();
  await bos('sv|W|i12', msg); await yoz('Rad sababi ham juda uzun <b> & '.repeat(30)); await tin();
  x = oxir('editMessageText');
  tek('uzun sabab bilan rad: yangilangan xabar 1000 belgidan oshmaydi, teglar yopiq', !!x && x.p.text.length <= 1000 && teglarYopiq(x.p.text) && AMAL.length === 1 && AMAL[0].a[2] === false);
  const sg = SV._ichki.sigdir;
  tek('sigdir: qisqa matn o\'zgarmaydi', sg('<b>abc</b>', 50) === '<b>abc</b>');
  tek('sigdir: teg o\'rtasidan kesilmaydi, ochiq teg yopiladi', sg('<b>' + 'a'.repeat(100) + '</b> davomi', 50).length <= 54 && teglarYopiq(sg('<b>' + 'a'.repeat(100) + '</b> davomi', 50)) && teglarYopiq(sg('aaaaaaaa<b>bbbb</b>', 11)) && teglarYopiq(sg('aaaa &amp; bbbb &lt; cccc', 9)));
  const Q = SV._ichki.tahrirQatorlar(JSON.stringify({ f: [1, 2, 3, 4, 5, 6, 7].map(i => ['Maydon' + i, 'eski', 'yangi']) }));
  tek('tahrir: 5 tadan ko\'p maydon — «va yana 2 ta maydon»', Q.length === 6 && /yana 2 ta maydon/.test(Q[5]) && SV._ichki.tahrirQatorlar('buzuq').length === 0);

  // ================================================================ 11
  console.log('11. /tasdiq buyrug\'i:');
  hammasiToza(); holat.adminlar = ['777', '888'];
  r = await yoz('/tasdiq', 555);
  tek('direktor bo\'lmagan odamga — «faqat direktor uchun»', /faqat direktor/.test(oxir('sendMessage').p.text) && TGK.length === 1);
  toza();
  r = await yoz('/tasdiq'); await tin();
  const tugmali = TGK.filter(z => /^sv\|A\|/.test(kodlar(z.p)));
  const K = tugmali.map(z => kodlar(z.p).split(',')[0].slice(5)).sort().join(' ');
  tek('kutayotgan hamma so\'rov tugmasi bilan keladi (12 ta: 2 ijara, 4 xodim so\'rovi, 2 ta\'minot, 2 yurist, 1 bekor, 1 kirim xat; javob berilgani va «xaridor»niki yo\'q)',
    K === ['b81', 'd91', 'i12', 'i13', 's31', 's32', 's33', 's34', 'tП-0007', 'tП-0008', 'y71', 'z72'].sort().join(' '));
  tek('faqat so\'ragan chatga (ikkinchi direktorga emas)', TGK.every(z => z.p.chat_id === '777'));
  x = oxir('sendMessage');
  tek('oxirida xulosa: nechta kutmoqda, nechta yuborildi, boshqa buyruqlar', /Tasdiq kutayotgan so\'rovlar: <b>12<\/b> ta/.test(x.p.text) && /yuborildi: <b>12<\/b>/.test(x.p.text) && /\/tekshiruv/.test(x.p.text) && /\/qt/.test(x.p.text) && r.natija === '12 / 12 ta yuborildi');
  tek('/tasdiq eski matnli xabarni qayta yubormaydi', KOP.length === 0);
  const m13 = Number(R.get('sv_tgx:i13').split(':')[2]); toza();
  await bos('sv|A|i13', m13); await bos('sv|Y|i13', m13); await tin();
  tek('/tasdiq dan kelgan tugma ishlaydi: ikki bosish → amal → xabar yangilandi', AMAL.length === 1 && AMAL[0].a[1] === '13' && son('editMessageText') === 1 && oxir('editMessageText').p.message_id === m13);
  toza();
  r = await yoz('/tasdiq'); await tin();
  tek('javob berilgani keyingi /tasdiq da chiqmaydi (11 ta)', /<b>11<\/b> ta/.test(oxir('sendMessage').p.text) && !TGK.some(z => /sv\|A\|i13/.test(kodlar(z.p))));
  tek('qayta yuborilganda avvalgi xabar ham esda (ikkalasi yangilanadi)', R.get('sv_tgx:i12').split(' ').length === 2);
  toza();
  await bos('sv|Y|i12', Number(R.get('sv_tgx:i12').split(' ')[1].split(':')[2])); await tin();
  tek('bitta qaror — shu so\'rovning ikkala xabari yangilanadi', AMAL.length === 1 && son('editMessageText') === 2);

  toza(); holat.oqishXato = 'yu';
  r = await yoz('/tasdiq'); await tin();
  tek('bitta varaq o\'qilmasa — qolganlari keladi va ogohlantirish chiqadi', /O\'qib bo\'lmadi: yurist ishlari/.test(oxir('sendMessage').p.text) && TGK.some(z => /sv\|A\|s31/.test(kodlar(z.p))) && !TGK.some(z => /sv\|A\|y71/.test(kodlar(z.p))));
  holat.oqishXato = '';

  toza(); DB.imz = []; DB.sor = []; DB.tam = []; DB.yu = []; DB.bek = []; DB.dev = [];
  r = await yoz('/tasdiq');
  tek('kutayotgani yo\'q bo\'lsa — «Tasdiq kutayotgan so\'rov yo\'q.»', TGK.length === 1 && /Tasdiq kutayotgan so\'rov yo\'q\./.test(oxir('sendMessage').p.text) && r.natija === 'bo\'sh');
  toza(); R.set('yozuv_yondi:tg_sorov', '0');
  r = await yoz('/tasdiq');
  tek('o\'chirilgan bo\'lsa — «hozir o\'chirilgan, javob ilovada»', TGK.length === 1 && /o\'chirilgan/.test(oxir('sendMessage').p.text) && /ilovada/.test(oxir('sendMessage').p.text));
  R.delete('yozuv_yondi:tg_sorov');

  hammasiToza(); DB.imz = []; DB.tam = []; DB.yu = []; DB.bek = []; DB.dev = [];
  DB.sor = []; for (let i = 1; i <= 23; i++) DB.sor.push({ id: 100 + i, kim: 'Karimov S.', tur: 'tahrir', kalit: 'S-' + i, sabab: 'Sabab ' + i, holati: 'Kutilmoqda', malumot: '' });
  r = await yoz('/tasdiq'); await tin();
  tek('20 tadan ko\'p bo\'lsa — 20 tasi keladi, qolgani haqida aytiladi', TGK.filter(z => /^sv\|A\|/.test(kodlar(z.p))).length === 20 && /Qolgan 3 tasi/.test(oxir('sendMessage').p.text));

  // ================================================================ 12
  console.log('12. Bayroq va eslatma:');
  hammasiToza();
  tek('tg_sorov bayrog\'i ro\'yxatda va standart holatda YONIQ', BQ.YOZUV_NOMLAR.indexOf('tg_sorov') >= 0 && BQ.yozuvStandart('tg_sorov') === true && (await BQ.yozuv('tg_sorov')) === true);
  R.set('yozuv_yondi:tg_sorov', '0');
  tek('o\'chirilsa — yoqilgan() false', (await SV.yoqilgan()) === false);
  R.delete('yozuv_yondi:tg_sorov');
  tek('bekor_tasdiq bayrog\'iga tegilmagan (standart holatda o\'chiq)', BQ.yozuvStandart('bekor_tasdiq') === false);
  const esl = require('fs').readFileSync(require('path').join(__dirname, '../lib/kutilmoqda_eslatma.js'), 'utf8');
  tek('ertalabki eslatmada /tasdiq aytilgan', /\/tasdiq/.test(esl));
  tek('har tur uchun: nom, o\'qish, kutmoqda, matn, sabablar, amal bor', Object.keys(SV.TUR).join('') === 'istyzbd' && Object.keys(SV.TUR).every(k => { const T = SV.TUR[k]; return !!T.nom && fn(T.ol) && fn(T.kutmoqda) && fn(T.holat) && fn(T.matn) && fn(T.ikki) && fn(T.sabab) && fn(T.amal); }));
  tek('tugma kodi Telegram chegarasida (64 bayt): eng uzun kalit bilan', Buffer.byteLength('sv|S|tП-0007|3') <= 64 && Buffer.byteLength('sv|S|b1234567890123|3') <= 64);

  console.log('\nJami: ' + jami + ' ta tekshiruv' + (XL.length ? ' (kutilgan xato yozuvlari: ' + XL.length + ')' : ''));
  if (xato) XL.slice(0, 20).forEach(z => console.log('   · ' + z));
  console.log(xato ? '\n❌ ' + xato + ' ta sinov o\'tmadi' : '\n✅ hamma sinov o\'tdi');
  process.exit(xato ? 1 : 0);
})().catch(e => { console.log('❌ sinov yiqildi: ' + (e && e.stack || e)); process.exit(1); });
