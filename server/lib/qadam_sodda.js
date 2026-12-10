// AKS TIZIM — undiruvchining SODDA kunlik rejasi (direktor bilan kelishilgan sinov, 12.2026).
// Uch qoida (faqat bayroq yoniq bo'lganda; o'chiq bo'lsa — hamma narsa avvalgidek):
//   1) kunlik reja — har undiruvchiga MAQSAD (6) ta mijoz (avval 15);
//   2) mijoz bugun «bajarildi» sanaladi — undiruvchi o'zi shu mijoz bo'yicha bugun kamida BITTA ish yozgan bo'lsa
//      (avval: mijozning hamma majburiy qadami yopilishi kerak edi — shuning uchun haqiqiy qo'ng'iroqlar rejada ko'rinmasdi);
//   3) qog'oz ishlari (skan, hujjat, yetishmagan ma'lumot, xat isboti) — «keyinroq» belgisi bilan alohida sanaladi, kunlik hisobni to'smaydi.
// Bayroq: standart holat KODDA (STANDART). Redis'dagi kalit uni vaqtincha o'zgartiradi: '1' — yoniq, '0' — o'chiq.
//   Yoqish:   redis-cli set sozlama:qadam_sodda 1      O'chirish: redis-cli set sozlama:qadam_sodda 0
//   Direktor butunlay tasdiqlagach — STANDART = true qilinadi (Redis kaliti yo'qolsa ham qoida o'zgarmasligi uchun).
'use strict';
const STANDART = false;
const MAQSAD = 6;
const KALIT = 'sozlama:qadam_sodda';
const KEYIN_TUR = { skan: 'skan', hj: 'hujjat', malumot: 'malumot' };   // qadam turi → «keyinroq» guruhi; xat isboti (holat «kutish») — 'isbot'

async function yoniq() {
  let v = null;
  try { v = await require('./db').redis.get(KALIT); } catch (e) { return STANDART; }
  if (v === '1') return true;
  if (v === '0') return false;
  return STANDART;
}
// qadam «keyinroq» guruhiga kiradimi: '' — yo'q
function keyinGuruh(z) {
  if (!z || (z.holat !== 'kutadi' && z.holat !== 'kutish' && z.holat !== 'ixtiyoriy')) return '';
  if (z.holat === 'kutish') return 'isbot';
  return KEYIN_TUR[z.tur] || '';
}
module.exports = { yoniq, keyinGuruh, MAQSAD, STANDART, KALIT };
