// AKS TIZIM — 🏦 bankVaraq(kod, { no, summa }) — mijoz pulini bankka topshirish varag'i, PDF (22.12.2026, direktor so'rovi).
// Summani xodim o'zi yozadi (bazadagi to'lovlar bilan bog'lanmaydi — bir necha to'lov birga topshirilishi mumkin); qolgani shartnomadan to'ladi.
// FAQAT PDF: bazaga, jadvalga hech narsa yozilmaydi. Huquq — «tolov» (To'lov kiritish bilan bir xil), yashirin shartnoma ochilmaydi.
'use strict';
const S = require('./sessiya');
const V = require('../lib/varaq');
const KR = require('../lib/korinish');
const BV = require('../lib/bank_varaq');

const s = v => String(v == null ? '' : v).trim();
const butun = v => { const n = Number(v); return isNaN(n) || s(v) === '' ? s(v) : String(n); };
const ENG_KOP = 1e12;

async function bankVaraq([kodSes, d]) {
  const u = await S.ruxsat(kodSes, 'tolov');
  const no = s(d && d.no), xom = s(d && d.summa).replace(/\s/g, '');
  if (!no) throw new S.Xato('Shartnoma ko\'rsatilmagan.');
  if (!/^\d+$/.test(xom) || !(Number(xom) > 0)) throw new S.Xato('Summani yozing.');
  const summa = Number(xom);
  if (summa >= ENG_KOP) throw new S.Xato('Summa juda katta. Nollarini tekshiring.');
  const [R3, R1] = await Promise.all([V.qatorlar('03_Sotuv_shartnomalar'), V.qatorlar('01_Dokonlar')]);
  const x = (R3.find(({ x: y }) => s(y[0]) === no) || {}).x;
  if (!x) throw new S.Xato('Sotuv shartnomasi topilmadi: ' + no + '.');
  if ((await KR.yopiqlar(u)).has(no)) throw new S.Xato('Bu shartnoma sizga ko\'rinmaydi.');
  if (/bekor/i.test(s(x[13]))) throw new S.Xato('Shartnoma ' + no + ' bekor qilingan. Unga bank varag\'i chiqarilmaydi.');
  if (!s(x[20])) throw new S.Xato('Shartnomada mijoz ismi yozilmagan: ' + no + '.');
  const id = s(x[5]), dk = (R1.find(({ x: y }) => s(y[0]) === id) || {}).x, b = id.split('-');
  const maqsad = BV.maqsad({ fish: x[20], no, blok: dk ? s(dk[2]) : b[0], qavat: dk ? butun(dk[3]) : b[1], dokon: dk ? butun(dk[4]) : b.slice(2).join('-') });
  const qiymat = V.son(x[25]) || V.son(x[22]), ogoh = [];
  if (qiymat > 0 && summa > qiymat) ogoh.push('Summa shartnoma qiymatidan ko\'p (' + BV.pul(qiymat) + ' so\'m). Nollarini tekshiring.');
  const pdf = await BV.pdf({ summa, sana: V.bugun().split('-').reverse().join('.'), maqsad });
  return { ok: true, no, summa, maqsad, ogoh, nom: 'Bankka_tolov_' + no.replace(/\D+/g, '-') + '_' + summa + '.pdf', b64: Buffer.from(pdf).toString('base64') };
}

module.exports = { bankVaraq };
