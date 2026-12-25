// AKS TIZIM — sinov: 📊 Telegram hisobotida (lib/kunlik_xabar.js) bekor qilingan shartnoma sanalmaydi. Tarmoqsiz, bazasiz; hech narsa yuborilmaydi (quruq).
// Raqam va summalar TO'QIMA. Ishga tushirish: node sinov/bekor_hisobot_sinov.js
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
const sot = (no, sana, holat, qiymat, izoh = '') => q(43, { 0: no, 2: sana, 13: holat, 19: izoh, 25: qiymat });
const ij = (no, sana, holat) => q(38, { 0: no, 1: sana, 2: holat });
const tol = (id, sana, no, summa, shSana) => q(26, { 0: id, 1: sana, 2: no, 3: summa, 17: shSana });
VAR = {
  '03_Sotuv_shartnomalar': [
    sot('27/901', '03.11.2026', 'Bekor qilindi', 700), sot('27/902', '03.11.2026', 'Aktiv', 500),            // 03.11: biri shu kuni bekor
    sot('27/903', '04.11.2026', 'Aktiv', 300), sot('27/904', '04.11.2026', 'Kutilmoqda', 50), sot('27/905', '04.11.2026', 'Passiv', 60),   // 04.11: bekor yo'q
    sot('27/906', '05.11.2026', 'Bekor qilindi', 900, "QAYTA TUZILDI: o'rniga 27/907 tuzildi"), sot('27/907', '05.11.2026', 'Aktiv', 800, "QAYTA TUZISH: 27/906 o'rniga"),
    sot('27/908', '06.11.2026', 'Bekor qilindi', 111) ],
  '04_Ijara_shartnomalar': [ij('IJ-1', '03.11.2026', 'Bekor qilindi'), ij('IJ-2', '03.11.2026', 'Aktiv'), ij('IJ-3', '04.11.2026', 'Aktiv')],
  '05_Tolovlar': [tol(1, '03.11.2026', '27/901', 70, '03.11.2026'), tol(2, '03.11.2026', '27/800', 30, '01.01.2026'), tol(3, '04.11.2026', '27/903', 40, '04.11.2026')],
};
let xato = 0, jami = 0;
const teng = (nom, a, b) => { jami++; const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) xato++; console.log('  ' + (ok ? '✅' : '❌') + ' ' + nom + (ok ? '' : ' — ' + JSON.stringify(a) + ', kerak ' + JSON.stringify(b))); };
const h = async (a, b) => { const x = await KX.hisob09b(a, b || a); return [x.ijara, x.sotuv, x.qiymat, x.tushum, x.yangi]; };
(async () => {
  teng('bekor sotuv va bekor ijara sanalmaydi, puli tushumda qoladi', await h('2026-11-03'), [1, 1, 500, 100, 70]);
  teng('bekorsiz kun avvalgidek', await h('2026-11-04'), [1, 1, 300, 40, 40]);
  teng('qayta tuzilgan sotuv bir marta sanaladi', await h('2026-11-05'), [0, 1, 900, 0, 0]);
  teng('faqat bekor shartnoma bo\'lgan kun — bo\'sh', await h('2026-11-06'), [0, 0, 0, 0, 0]);
  teng('davr (hafta) jami', await h('2026-11-02', '2026-11-06'), [2, 3, 1700, 140, 110]);
  const K = await HP.pdfYigish(['2026-11-03']); teng('PDF hisoboti o\'zgarmagan', [K['2026-11-03'].ij, K['2026-11-03'].sv, K['2026-11-03'].qiy], [2, 2, 1200]);
  BUGUN = '2026-11-03'; const m = (await KX.kechkiHisobot('k', { quruq: true })).xabarlar[0].matn;
  teng('xabar matni', /Oldi-sotdi shartnomasi — 1\n.*Shartnoma qiymati — 500 so'm/.test(m) && /Ijara shartnomasi — 1/.test(m), true);
  BUGUN = '2026-11-06'; teng('bo\'sh kun matni', /shartnoma va tushum qayd etilmadi/.test((await KX.kechkiHisobot('k', { quruq: true })).xabarlar[0].matn), true);
  console.log('\n' + (jami - xato) + ' / ' + jami + ' o\'tdi'); process.exit(xato ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
