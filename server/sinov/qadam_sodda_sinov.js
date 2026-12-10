#!/usr/bin/env node
// AKS TIZIM — sodda kunlik reja (lib/qadam_sodda.js) sinovi: bazasiz, tarmoqsiz. Ishga tushirish: node sinov/qadam_sodda_sinov.js
// Tekshiradi: bayroq O'CHIQ bo'lsa qdMijoz avvalgidek ishlaydi; YONIQ bo'lsa — bitta ish yozilgan mijoz «bajarildi», qog'oz ishlari «keyinroq».
'use strict';
const Module = require('module');
const asl = Module._load;
const soxta = () => new Proxy(function () {}, { get: (t, k) => k === 'then' ? undefined : soxta(), apply: () => soxta(), construct: () => soxta() });
Module._load = function (nom, ota, asosiy) {   // o'rnatilmagan paketlar (pg, ioredis, …) va baza ulanishi o'rniga bo'sh nusxa
  if (/(^|\/)db$/.test(nom)) return { redis: { get: async () => global.SOXTA_KALIT || null, set: async () => 'OK' }, pool: soxta(), pg: soxta() };
  try { return asl.apply(this, arguments); } catch (e) { if (e.code === 'MODULE_NOT_FOUND' && !/^[./]/.test(nom)) return soxta(); throw e; }
};
const Q = require('../api/qadam')._ichki, SD = require('../lib/qadam_sodda');
let xato = 0; const tek = (nom, shart) => { console.log((shart ? '  ✅ ' : '  ❌ ') + nom); if (!shart) xato++; };

const FISH = 'Sinov Undiruvchi', bugun = '2026-12-11';
const mijoz = () => ({ no: '27/999', fish: 'Sinov Mijoz', tel: '901234567', muddati: 2400000, jami: 2400000, kechikkan: 42, jimKun: 12, skan: false,
  buyruq: [{ d: 's', t: 'Qo\'ng\'iroq qiling va jurnalga yozing', a: 'karta' }, { d: 'q', t: 'Xatni bugun yetkazing va isbotini yuklang', a: 'xat' }, { d: 'k', t: 'Shartnoma skanini yuklang', a: 'hujjat' }, { d: 'k', t: 'JSHSHIR yo\'q — direktorga ayting', a: 'karta' }] });
const qongiroq = [{ tur: 'chora', kim: FISH, vaqt: '10:15', srt: '10:15', ik: '📞', chora: 'Телефон', matn: 'Телефон — Боғланилди' }];
const boshqaniki = [{ tur: 'chora', kim: 'Boshqa Xodim', vaqt: '10:15', srt: '10:15', ik: '📞', chora: 'Телефон', matn: 'Телефон' }];
const o = sodda => ({ huquq: { xat: true, hujjat: true }, sodda });
const hisob = (sodda, act) => Q.qdMijoz(mijoz(), FISH, act, [], false, o(sodda), [], [], bugun);

console.log('Bayroq o\'chiq (avvalgi qoida):');
let m = hisob(false, qongiroq);
tek('qo\'ng\'iroq yozilgan, lekin xat isboti ochiq — bajarilgan SANALMAYDI', m.tugadi === false);
tek('«keyinroq» belgisi qo\'yilmaydi', m.keyin === 0 && m.qadam.every(z => !z.keyin));
m = hisob(false, []);
tek('hech narsa yozilmagan — bajarilmagan', m.tugadi === false && m.faol === false);

console.log('Bayroq yoniq (sodda qoida):');
m = hisob(true, qongiroq);
tek('bitta qo\'ng\'iroq yozildi — mijoz bugun BAJARILGAN', m.tugadi === true);
tek('skan, JSHSHIR va xat isboti — «keyinroq» (3 ta)', m.keyin === 3 && m.qadam.filter(z => z.keyin).map(z => z.keyin).sort().join() === 'isbot,malumot,skan');
tek('navbat tepasiga «boshlangan» deb qaytmaydi', m.boshlangan === 0);
m = hisob(true, []);
tek('hech narsa yozilmagan — bajarilmagan', m.tugadi === false);
m = hisob(true, boshqaniki);
tek('boshqa xodim yozgan ish undiruvchiga sanalmaydi', m.tugadi === false);
tek('kunlik reja soni — 6', SD.MAQSAD === 6);

(async () => {
  tek('bayroq standart holatda YONIQ (Redis\'da kalit yo\'q)', (await SD.yoniq()) === true && SD.STANDART === true);
  global.SOXTA_KALIT = '0';
  tek('Redis kaliti 0 — qoida o\'chadi (tez o\'chirish yo\'li)', (await SD.yoniq()) === false);
  global.SOXTA_KALIT = '1';
  tek('Redis kaliti 1 — qoida yoniq', (await SD.yoniq()) === true);
  console.log(xato ? '\n❌ ' + xato + ' ta sinov o\'tmadi' : '\n✅ hamma sinov o\'tdi');
  process.exit(xato ? 1 : 0);
})();
