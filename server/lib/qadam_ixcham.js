// AKS TIZIM — IXCHAM undiruv bo'limi (11.12.2026, direktor qarori: «Ha, boshla» — reja; jonli tizimga chiqishi alohida «ha» bilan).
// Sodda kunlik reja (lib/qadam_sodda.js) ustiga quriladi: bu bayroq faqat sodda reja ham yoniq bo'lganda ishlaydi.
// Bayroq yoniq bo'lganda (o'chiq bo'lsa — hamma narsa avvalgidek):
//   1) NAZORAT: xat olgan mijozga qo'ng'iroq har kuni emas — oxirgi aloqadan NAZ_ORALIQ_KUN (3) kun o'tsa (haftada ~2 marta);
//      va'da / to'lov kunidan 3 va 2 kun oldin — faqat SMS; o'sha kuni — faqat qo'ng'iroq (avval: har safar qo'ng'iroq HAM SMS).
//   2) SANASH: va'dasi buzilgan (yoki qisman to'lagan) mijoz — faqat shu kungi aloqa yozilsa sanaladi;
//      da'vo muddati (o'tgan yoki tugayotgan) mijozi — qizil qadami (skan, talabnoma, yuristga so'rov) ochiq tursa sanalmaydi:
//      yana bir qo'ng'iroq uni kun ro'yxatidan chiqarmaydi. Bunday mijozda skan «keyinroq»qa tushmaydi.
//   3) O'ZIGA BOG'LIQ BO'LMAGAN ISH uchun minus yo'q: «mijozni direktor huzuriga olib kelish» topshirig'i kechiksa har kungi ball yozilmaydi;
//      xat 1 ish kunida yetkazilmasa ham, undiruvchi shu kuni tayyor sabablardan birini (imzo / printer / mijoz yo'q) yozgan bo'lsa — yengil ball yozilmaydi
//      (3 ish kunidan keyingi og'ir ball — avvalgidek).
// Bayroq: standart holat KODDA (STANDART). Redis'dagi kalit vaqtincha o'zgartiradi: '1' — yoniq, '0' — o'chiq.
//   Yoqish (kodni o'zgartirmasdan): redis-cli set sozlama:qadam_ixcham 1      O'chirish: redis-cli set sozlama:qadam_ixcham 0
'use strict';
const STANDART = false;
const KALIT = 'sozlama:qadam_ixcham';
const NAZ_ORALIQ_KUN = 3;
// Oson oynadagi tayyor sabablar ichida undiruvchiga bog'liq bo'lmaganlari (matn boshi bo'yicha solishtiriladi)
const BEGONA_SABAB = ['Direktor imzosi kutilmoqda', 'Printer ishlamayapti', 'Mijoz uyda yo\'q', 'Mijoz kelmadi', 'Pochta yopiq'];
const begonaSabab = v => { const t = String(v || '').trim(); return BEGONA_SABAB.some(b => t.indexOf(b) === 0); };

async function yoniq() {
  let v = null, sodda = true;
  try { sodda = await require('./qadam_sodda').yoniq(); } catch (e) { sodda = false; }
  if (!sodda) return false;
  try { v = await require('./db').redis.get(KALIT); } catch (e) { return STANDART; }
  if (v === '1') return true;
  if (v === '0') return false;
  return STANDART;
}
// nazorat eslatmasi kuni → nima kerak: 3 va 2 kun oldin — SMS, o'sha kuni — qo'ng'iroq
const eslUsul = kun => Number(kun) === 0 ? 'qongiroq' : 'sms';
// Mijoz bitta ish yozilgani bilan bugun «bajarildi» sanalmaydigan holat: 'buzildi' | 'davo' | '' (sanaladi).
//   buzildi — va'dasi buzilgan / qisman to'lagan mijozning shu kungi aloqa qadami hali ochiq;
//   davo    — da'vo muddati mijozida qizil qaror qadami (skan, talabnoma, yuristga so'rov) ochiq va undiruvchi bugun QAROR ishini yozmagan.
//             Qaror ishi: xat chiqarish / yetkazish, skan, yuristga so'rov, topshiriq, bekor qilish so'rovi;
//             yuristga so'rov «avval qayta tuzing» deb rad etilgan bo'lsa (yuRad) — mijoz bilan gaplashish (qo'ng'iroq, tashrif, ofis) ham qaror ishi.
const DAVO_TUR = ['skan', 'xat', 'yurist', 'yetkaz', 'talab'], QAROR_ISH = ['xat', 'yetkazdi', 'skan', 'yurist', 'top', 'bekor'];
const GAP = ['Телефон', 'Ташриф (манзилига бориб)', 'Офисда суҳбат'];
function ogir(qadam, ozIsh, davo, yuRad) {
  const Q = qadam || [], A = ozIsh || [], och = z => z.holat === 'kutadi';
  if (Q.some(z => och(z) && z.tur === 'aloqa' && (z.sms === 'buzildi' || z.sms === 'qisman'))) return 'buzildi';
  if (davo && Q.some(z => och(z) && z.d === 'q' && DAVO_TUR.indexOf(z.tur) >= 0)) {
    if (A.some(a => QAROR_ISH.indexOf(a.tur) >= 0)) return '';
    if (yuRad && A.some(a => a.tur === 'chora' && GAP.indexOf(a.chora) >= 0)) return '';
    return 'davo';
  }
  return '';
}
module.exports = { yoniq, eslUsul, ogir, begonaSabab, BEGONA_SABAB, NAZ_ORALIQ_KUN, STANDART, KALIT };
