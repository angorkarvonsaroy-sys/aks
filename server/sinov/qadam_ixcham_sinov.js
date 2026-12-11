#!/usr/bin/env node
// AKS TIZIM — ixcham undiruv bo'limi (lib/qadam_ixcham.js) sinovi: bazasiz, tarmoqsiz. Ishga tushirish: node sinov/qadam_ixcham_sinov.js
// Tekshiradi: bayroq O'CHIQ bo'lsa hamma narsa avvalgidek (sodda reja); YONIQ bo'lsa — nazorat qo'ng'irog'i, sanash va «o'ziga bog'liq emas» qoidalari.
'use strict';
const Module = require('module');
const asl = Module._load;
const soxta = () => new Proxy(function () {}, { get: (t, k) => k === 'then' ? undefined : soxta(), apply: () => soxta(), construct: () => soxta() });
global.SOXTA_REDIS = {};
Module._load = function (nom, ota, asosiy) {   // o'rnatilmagan paketlar (pg, ioredis, …) va baza ulanishi o'rniga bo'sh nusxa
  if (/(^|\/)db$/.test(nom)) return { redis: { get: async k => (k in global.SOXTA_REDIS ? global.SOXTA_REDIS[k] : null), set: async () => 'OK' }, pool: soxta(), pg: soxta() };
  try { return asl.apply(this, arguments); } catch (e) { if (e.code === 'MODULE_NOT_FOUND' && !/^[./]/.test(nom)) return soxta(); throw e; }
};
const Q = require('../api/qadam')._ichki, P = require('../lib/portfel'), QI = require('../lib/qadam_ixcham'), SD = require('../lib/qadam_sodda');
let xato = 0; const tek = (nom, shart) => { console.log((shart ? '  ✅ ' : '  ❌ ') + nom); if (!shart) xato++; };

const FISH = 'Sinov Undiruvchi', bugun = '2026-12-11';
const ish = (tur, qosh) => Object.assign({ tur, kim: FISH, vaqt: '10:15', srt: '10:15', ik: '', matn: tur }, qosh || {});
const qongiroq = ish('chora', { chora: 'Телефон' }), smsIsh = ish('chora', { chora: 'СМС/Телеграм' });
const o = (sodda, ixcham) => ({ huquq: { xat: true, hujjat: true }, sodda, ixcham });
const M0 = { no: '27/999', fish: 'Sinov Mijoz', tel: '901234567', muddati: 2400000, jami: 2400000, kechikkan: 42, jimKun: 12, skan: true };
const hisob = (x, act, sodda, ixcham) => Q.qdMijoz(Object.assign({}, M0, x), FISH, act, [], false, o(sodda, ixcham), [], [], bugun);

const oddiy = { buyruq: [{ d: 's', t: 'Qo\'ng\'iroq qiling va jurnalga yozing', a: 'karta' }] };
const buzilgan = { buzilgan: true, buyruq: [{ d: 'q', t: 'Va\'da buzildi — bugun qo\'ng\'iroq qiling', a: 'karta' }, { d: 's', t: 'SMS/Telegram yozing va jurnalga yozing', a: 'karta' }] };
const davo = { davoOtgan: true, buyruq: [{ d: 'q', t: 'Da\'vo muddati o\'tgan — shoshilinch yuristga o\'tkazishni so\'rang', a: 'karta' }] };
const davoSkan = { davoShosh: true, davoQolgan: 40, skan: false, buyruq: [{ d: 'q', t: 'Da\'vo muddati tugayapti (40 kun qoldi) — avval shartnoma skanini yuklang', a: 'hujjat' }, { d: 's', t: 'Qo\'ng\'iroq qiling va jurnalga yozing', a: 'karta' }] };
const davoKutadi = { davoOtgan: true, yuSorov: true, buyruq: [{ d: 'q', t: 'Da\'vo muddati o\'tgan — yuristga o\'tkazish so\'rovi direktorda, tezlashtiring', a: 'karta' }, { d: 's', t: 'Qo\'ng\'iroq qiling va jurnalga yozing', a: 'karta' }] };

console.log('1. Sanash — bayroq o\'chiq (kechagi sodda qoida o\'zgarmaydi):');
tek('oddiy mijoz: bitta qo\'ng\'iroq — bajarilgan', hisob(oddiy, [qongiroq], true, false).tugadi === true);
tek('va\'dasi buzilgan mijoz: faqat SMS yozilgan — bajarilgan (avvalgidek)', hisob(buzilgan, [smsIsh], true, false).tugadi === true);
tek('da\'vo muddati mijozi: bitta qo\'ng\'iroq — bajarilgan (avvalgidek)', hisob(davo, [qongiroq], true, false).tugadi === true);
tek('sodda reja ham o\'chiq bo\'lsa ixcham ishlamaydi', hisob(davo, [qongiroq], false, true).ogir === '' );

console.log('2. Sanash — bayroq yoniq:');
tek('oddiy mijoz: bitta qo\'ng\'iroq — bajarilgan', hisob(oddiy, [qongiroq], true, true).tugadi === true);
let m = hisob(buzilgan, [smsIsh], true, true);
tek('va\'dasi buzilgan: faqat SMS — bajarilgan SANALMAYDI (qo\'ng\'iroq kerak)', m.tugadi === false && m.ogir === 'buzildi');
tek('va\'dasi buzilgan: shu kungi qo\'ng\'iroq yozildi — bajarilgan', hisob(buzilgan, [qongiroq], true, true).tugadi === true);
m = hisob(davo, [qongiroq], true, true);
tek('da\'vo muddati: yana bir qo\'ng\'iroq — bajarilgan SANALMAYDI', m.tugadi === false && m.ogir === 'davo');
tek('da\'vo muddati: yuristga so\'rov yuborildi — bajarilgan', hisob(davo, [ish('yurist')], true, true).tugadi === true);
m = hisob(Object.assign({ yuRad: { sabab: 'avval qayta tuzing', sana: '' } }, davo), [qongiroq], true, true);
tek('da\'vo muddati, so\'rov «qayta tuzing» deb qaytgan: chaqiruv qo\'ng\'irog\'i — bajarilgan, oynaga «qayta tuzish» belgisi', m.tugadi === true && m.qaytaTuz === true);
m = hisob(davoSkan, [qongiroq], true, true);
tek('da\'vo muddati, skan yo\'q: skan «keyinroq»qa tushmaydi va qo\'ng\'iroq bilan sanalmaydi', m.tugadi === false && m.keyin === 0);
tek('da\'vo muddati, skan yuklandi — bajarilgan', hisob(davoSkan, [ish('skan')], true, true).tugadi === true);
tek('da\'vo muddati, so\'rov direktorda kutyapti (undiruvchiga bog\'liq emas): qo\'ng\'iroq — bajarilgan', hisob(davoKutadi, [qongiroq], true, true).tugadi === true);
tek('oddiy mijozda skan avvalgidek «keyinroq»', hisob({ skan: false, buyruq: [{ d: 'k', t: 'Shartnoma skanini yuklang', a: 'hujjat' }] }, [], true, true).keyin === 1);

console.log('3. Nazorat qo\'ng\'irog\'i:');
const xatX = q => Object.assign({ muddati: 2400000, qoshimcha: 0, jami: 2400000, tolovSoni: 3, oxirgiXat: { bosqich: 1, yet: '2026-12-01' }, bugunAloqa: [], bugunSmsBor: false }, q);
tek('o\'chiq: xat olgan mijozga har kuni qo\'ng\'iroq shart', P.undNazorat(xatX({}), bugun).kerak === 'qongiroq');
tek('yoniq: kecha gaplashilgan — bugun shart emas, 2 kundan keyin', (n => n.kerak === '' && n.keyingi === 2)(P.undNazorat(xatX({ ixcham: true, aloqaKun: 1 }), bugun)));
tek('yoniq: oxirgi aloqadan 3 kun o\'tgan — bugun shart', P.undNazorat(xatX({ ixcham: true, aloqaKun: 3 }), bugun).kerak === 'qongiroq');
tek('yoniq: hech qachon gaplashilmagan — bugun shart', P.undNazorat(xatX({ ixcham: true, aloqaKun: 9999 }), bugun).kerak === 'qongiroq');
tek('yoniq: bugun qo\'ng\'iroq qilingan — bajarilgan', (n => n.kerak === 'qongiroq' && n.qilindi === true)(P.undNazorat(xatX({ ixcham: true, aloqaKun: 1, bugunAloqa: [{ vaqt: '10:00' }] }), bugun)));
const esl = (kun, q) => xatX(Object.assign({ oxirgiXat: null, esl: { manba: 'vada', kun, sana: '2026-12-14', summa: 500000 } }, q));
tek('o\'chiq: va\'dadan 3 kun oldin — qo\'ng\'iroq HAM SMS (faqat SMS yetmaydi)', P.undNazorat(esl(3, { bugunSmsBor: true }), bugun).qilindi === false);
tek('yoniq: va\'dadan 3 kun oldin — faqat SMS yetadi', (n => n.qilindi === true && n.usul === 'sms')(P.undNazorat(esl(3, { ixcham: true, bugunSmsBor: true }), bugun)));
tek('yoniq: va\'dadan 2 kun oldin, SMS yo\'q — bajarilmagan', P.undNazorat(esl(2, { ixcham: true, bugunAloqa: [{ vaqt: '10:00' }] }), bugun).qilindi === false);
tek('yoniq: va\'da kuni — qo\'ng\'iroq yetadi, SMS shart emas', (n => n.qilindi === true && n.usul === 'qongiroq')(P.undNazorat(esl(0, { ixcham: true, bugunAloqa: [{ vaqt: '10:00' }] }), bugun)));
tek('yoniq: va\'da kuni — faqat SMS yetmaydi', P.undNazorat(esl(0, { ixcham: true, bugunSmsBor: true }), bugun).qilindi === false);

console.log('4. O\'ziga bog\'liq bo\'lmagan sabablar:');
tek('«Direktor imzosi kutilmoqda» — begona sabab', QI.begonaSabab('Direktor imzosi kutilmoqda') === true);
tek('«Printer ishlamayapti — ertaga chiqaraman» — begona sabab', QI.begonaSabab('Printer ishlamayapti — ertaga chiqaraman') === true);
tek('«Ulgurmadim, ertaga qilaman» — begona sabab EMAS', QI.begonaSabab('Ulgurmadim, ertaga qilaman') === false);
tek('har tayyor sabab kamida 10 belgi (serverdagi sabab qoidasidan o\'tadi)', QI.BEGONA_SABAB.every(t => t.length >= 10));

(async () => {
  console.log('5. Bayroq:');
  tek('standart holatda O\'CHIQ (Redis\'da kalit yo\'q)', (await QI.yoniq()) === false && QI.STANDART === false);
  global.SOXTA_REDIS[QI.KALIT] = '1';
  tek('Redis kaliti 1 — yoniq', (await QI.yoniq()) === true);
  global.SOXTA_REDIS[SD.KALIT] = '0';
  tek('sodda reja o\'chirilsa — ixcham ham o\'chadi', (await QI.yoniq()) === false);
  delete global.SOXTA_REDIS[SD.KALIT]; global.SOXTA_REDIS[QI.KALIT] = '0';
  tek('Redis kaliti 0 — o\'chiq', (await QI.yoniq()) === false);
  console.log(xato ? '\n❌ ' + xato + ' ta sinov o\'tmadi' : '\n✅ hamma sinov o\'tdi');
  process.exit(xato ? 1 : 0);
})();
