// AKS TIZIM — sinov: 📊 Telegram hisobotida (lib/kunlik_xabar.js) tushum ikkiga ajraladi: 1-dekabrdan keyingi shartnomalar (yangi marketing jamoasi) va eski
// shartnomalar. Tarmoqsiz, bazasiz; hech narsa yuborilmaydi (quruq). Raqam va summalar TO'QIMA. Ishga tushirish: node sinov/jamoa_tushum_sinov.js
'use strict';
const Module = require('module');
const asl = Module._load;
const soxta = () => new Proxy(function () {}, { get: (t, k) => k === 'then' ? undefined : soxta(), apply: () => soxta(), construct: () => soxta() });
let VAR = {}, BUGUN = '';
Module._load = function (nom) {
  if (/(^|\/)db$/.test(nom)) return { redis: soxta(), pool: soxta(), q: async () => ({ rows: [] }) };
  if (/(^|\/)koprik$/.test(nom)) return { chaqir: async f => { throw new Error('yuborish bo\'lmasligi kerak: ' + f); } };
  if (/(^|\/)varaq$/.test(nom)) { const Q = asl.call(this, require.resolve('../lib/qiymat'), module);
    return Object.assign({}, Q, { bugun: () => BUGUN, qatorlar: async v => VAR[v] || [] }); }
  try { return asl.apply(this, arguments); } catch (e) { if (e.code === 'MODULE_NOT_FOUND' && !/^[./]/.test(nom)) return soxta(); throw e; }
};
const KX = require('../lib/kunlik_xabar'), HP = require('../api/hisobot_pdf')._ichki;
const seriya = dmy => { const [d, m, y] = dmy.split('.').map(Number); return Date.UTC(y, m - 1, d) / 86400000 + 25569; };
let n = 1; const q = (uz, o) => { const x = Array(uz).fill(''), r = Array(uz).fill('');
  Object.keys(o).forEach(k => { const v = o[k], sana = /^\d\d\.\d\d\.\d{4}$/.test(v); x[k] = sana ? seriya(v) : v; r[k] = String(v); }); return { n: ++n, x, r }; };
const sot = (no, sana, holat = 'Aktiv', izoh = '') => q(43, { 0: no, 2: sana, 13: holat, 19: izoh, 25: 1000 });
const tol = (id, sana, no, summa, shSana = '') => q(26, { 0: id, 1: sana, 2: no, 3: summa, 17: shSana });
const qt = eski => 'QAYTA TUZISH: 02.12.2026 o\'zaro kelishuv — ' + eski + ' o\'rniga (to\'langan 10 dastlabki to\'lovga o\'tdi; loyiha №1)';
VAR = {
  '03_Sotuv_shartnomalar': [
    sot('27/801', '30.11.2026'), sot('27/802', '01.12.2026'), sot('27/803', '08.12.2026', 'Bekor qilindi', "QAYTA TUZILDI: 09.12.2026 o'zaro kelishuv — o'rniga 27/804 tuzildi (loyiha №2)"),
    sot('27/804', '09.12.2026', 'Aktiv', qt('27/803')),                                                            // dekabrning o'zida qayta tuzilgan — yangi jamoa
    sot('27/700', '05.05.2025', 'Bekor qilindi'), sot('27/805', '02.12.2026', 'Aktiv', qt('27/700')),               // eski mijoz, yangi raqam — eski
    sot('27/806', '12.12.2026', 'Aktiv', qt('27/805')),                                                            // ikki marta qayta tuzilgan eski mijoz — eski
    sot('27/807', '12.12.2026', 'Aktiv', 'QAYTA TUZISH'), sot('27/808', '12.12.2026', 'Aktiv', qt('27/808')),       // eskisi noma'lum / o'ziga ishora — eski
    sot('27/809', '15.12.2026', 'Bekor qilindi') ],
  '05_Tolovlar': [
    tol(1, '21.12.2026', '27/801', 1), tol(2, '21.12.2026', '27/802', 10), tol(3, '21.12.2026', '27/804', 100),
    tol(4, '22.12.2026', '27/805', 5, '02.12.2026'), tol(5, '22.12.2026', '27/806', 7, '12.12.2026'), tol(6, '22.12.2026', '27/807', 9), tol(7, '22.12.2026', '27/808', 11),
    tol(8, '23.12.2026', '27/809', 40), tol(9, '23.12.2026', '27/999', 3, '20.12.2026'), tol(10, '23.12.2026', '27/998', 2) ],
};
let xato = 0, jami = 0;
const teng = (nom, a, b) => { jami++; const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) xato++; console.log('  ' + (ok ? '✅' : '❌') + ' ' + nom + (ok ? '' : ' — ' + JSON.stringify(a) + ', kerak ' + JSON.stringify(b))); };
const h = async (a, b) => { const x = await KX.hisob09b(a, b || a); return [x.tushum, x.jamoa, x.eski]; };
(async () => {
  teng('30-noyabr — eski; 1-dekabr va dekabrda qayta tuzilgan — yangi', await h('2026-12-21'), [111, 110, 1]);
  teng('eski mijozning qayta tuzilgan shartnomasi — eski (zanjir va noma\'lum ham)', await h('2026-12-22'), [32, 0, 32]);
  teng('bekor shartnoma puli o\'z ulushida; 03 da yo\'g\'i — 05 dagi sana bilan', await h('2026-12-23'), [45, 43, 2]);
  teng('davr jami', await h('2026-12-21', '2026-12-25'), [188, 153, 35]);
  const K = await HP.pdfYigish(['2026-12-21']); teng('PDF uchun jami o\'zgarmagan', [K['2026-12-21'].jami, K['2026-12-21'].jamoa], [111, 0]);
  const matn = async b => { BUGUN = b; return (await KX.kechkiHisobot('k', { quruq: true })).xabarlar[0].matn; };
  teng('matn: ikki qator', /TUSHUM — 111 so'm<\/b>\n   🆕 Yangi marketing jamoasi shartnomalaridan \(1-dekabrdan keyingi\) — 110\n   📥 Avvalgi eski shartnomalardan — 1(\n|$)/.test(await matn('2026-12-21')), true);
  teng('matn: ulush 0 bo\'lsa ham ko\'rinadi', /keyingi\) — 0\n   📥 Avvalgi eski shartnomalardan — 32(\n|$)/.test(await matn('2026-12-22')), true);
  teng('tushumsiz kunda tushum bo\'limi yo\'q', /TUSHUM|eski shartnomalardan/.test(await matn('2026-12-25')), false);
  console.log('\n' + (jami - xato) + ' / ' + jami + ' o\'tdi'); process.exit(xato ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
