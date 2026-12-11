// AKS TIZIM — ▶ BUGUNGI ISH (Qadam.gs v2.2) o'qishi serverda: qadamBoshlang, qadamMijoz, qadamNazorat, qadamJamoa (+ Ijro.gs ijroQisqa_); qadamKutish (⏸ Kutyapman) — yozadi.
// Natija eski tizim bilan bir xil. Yozuvlar: undiruv_yoz.js (qadamChora, qadamKechiktir), qadam_yoz.js (qadamOtkaz, qadamDirektorga, …).
// qdSnap_ (ertalabki navbat, eski tizimda Script Properties QD_NAVBAT_*) — 02.11.2026 dan server bazasida (qd_navbat, lib/sozlama.js), ko'priksiz.
// Koprik eski bo'lsa — Redis'dagi kunlik ro'yxat (faqat server ichida).
'use strict';
const BQ = require('../lib/bayroq');   // yozuv/vaqt bayroqlari — standart holat kodda (02.11.2026)
const QI = require('../lib/qadam_ixcham');   // ixcham undiruv bo'limi (11.12.2026): bayroq o'chiq bo'lsa hech narsa o'zgarmaydi
const SD = require('../lib/qadam_sodda');   // sodda kunlik reja (11.12.2026): 6 ta mijoz, bitta ish yozilsa sanaladi
const S = require('./sessiya');
const V = require('../lib/varaq');
const J = require('../lib/jurnallar');
const U = require('../lib/undiruv_yordam');
const X = require('../lib/xat_yordam');
const P = require('../lib/portfel');
const TS = require('../lib/tasdiq');
const koprik = require('./koprik');
const tetik = require('../lib/kozgu_tetik');
const { redis } = require('../lib/db');
const SZ = require('../lib/sozlama');

const QD_MAQSAD = 15, QD_TEL = '+998 95-557-88-88';
const QD_KUTISH = 'Kutilmoqda', QD_KUTISH_TUR = ['skan', 'hj', 'olib'], QD_KUTISH_MAX = 30, QD_SABAB_MIN = 10;   // v2.2
const QD_KUN = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'];
const QD_OY = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const UND_CHORA = ['Телефон', 'Ташриф (манзилига бориб)', 'Офисда суҳбат', 'СМС/Телеграм'];
const UND_NATIJA = ['Боғланилди', 'Боғланиб бўлмади', 'Тўлашдан бош тортди'];
const UND_MUHLAT_KUN = 7;
const BEKOR_YOPIQ = ['Bekor qilindi', 'Rad etildi', 'Qaytarildi'];
const TOP_HJ_TUR = { SHARTNOMA: 1, PASPORT: 1, NOTARIAL: 1, QOSHIMCHA_KELISHUV: 1, YOZISHMA: 1 };
const QD_GURUH = [
  ['olib', '📌 Topshiriq', b => !!b.topId],
  ['xat', '✉ Xat yetkazilmagan', b => /yetkaz/.test(b.t)],
  ['vada', '⚠ Va\'da buzilgan', b => /Va'da buzildi|Va'daning bir qismini/.test(b.t)],
  ['davo', '⚖ Da\'vo muddati', b => /Da'vo muddati/.test(b.t)],
  ['bekor', '✂ To\'lov umuman yo\'q', b => /bekor qilish/.test(b.t)],
  ['yurist', '🟢 Yuristga tayyor', b => b.d === 'y'],
  ['xatchiq', '✉ Xat chiqarish vaqti', b => /chiqaring/.test(b.t)],
  ['chora', '📞 Chora yetishmaydi', b => /jurnalga yozing/.test(b.t)],
  ['jim', '🔕 Uzoq vaqt aloqa yo\'q', b => /bog'laning/.test(b.t)],
  ['boshqa', '📋 Boshqa ish', b => true]];
const QD_SMS_MATN = {
  as1: 'Hurmatli {ism}! ANGOR KARVON SAROY: {no}-shartnoma bo\'yicha {summa} so\'m muddati o\'tgan qarzingiz bor. Iltimos, tezda to\'lang. Tel: {tel}',
  as2: 'Hurmatli {ism}! {no}-shartnoma bo\'yicha eslatma xatimizdagi muddat o\'tdi, {summa} so\'m to\'lanmadi. Ogohlantirish xati yuboriladi. Tel: {tel}',
  as3: 'Hurmatli {ism}! {no}-shartnoma bo\'yicha ogohlantirishdan keyin ham {summa} so\'m to\'lanmadi. Sudgacha talabnoma tayyorlanmoqda. Tel: {tel}',
  qm1: 'Hurmatli {ism}! {no}-shartnoma: do\'koningizning haqiqiy maydoni {farq} kv.m katta chiqdi. Qo\'shimcha maydon uchun {summa} so\'m to\'lash kerak. Tel: {tel}',
  qm2: 'Hurmatli {ism}! {no}-shartnoma bo\'yicha qo\'shimcha maydon uchun {summa} so\'m hali to\'lanmadi. Ogohlantirish xati yuboriladi. Tel: {tel}',
  qm3: 'Hurmatli {ism}! {no}-shartnoma bo\'yicha qo\'shimcha maydon uchun {summa} so\'m bo\'yicha talabnoma tayyorlanmoqda. Tel: {tel}',
  buzildi: 'Hurmatli {ism}! {sana} ga {summa} so\'m to\'lashni va\'da bergan edingiz, to\'lov kelmadi. Iltimos, bugun to\'lang. Tel: {tel}',
  qisman: 'Hurmatli {ism}! {sana} ga {summa} so\'m va\'da bergan edingiz, {tolandi} so\'m to\'ladingiz. Qolgan {qoldi} so\'mni to\'lang. Tel: {tel}',
  // 12.11.2026: va'da va grafik eslatmalari — 3 kun oldin, 2 kun oldin, o'sha kuni (lib/eslatma_kun.js)
  vada3: 'Hurmatli {ism}! {sana} kuni {summa} so\'m to\'lashni va\'da bergansiz — 3 kun qoldi. Unutmang. ANGOR KARVON SAROY, tel: {tel}',
  vada2: 'Hurmatli {ism}! 2 kundan keyin ({sana}) {summa} so\'m to\'lov kuningiz — va\'dangizni unutmang. ANGOR KARVON SAROY, tel: {tel}',
  vada1: 'Hurmatli {ism}! Ertaga ({sana}) {summa} so\'m to\'lashni va\'da bergansiz. ANGOR KARVON SAROY, tel: {tel}',
  vada0: 'Hurmatli {ism}! Bugun ({sana}) {summa} so\'m to\'lash kuningiz — va\'dangizni bajaring. ANGOR KARVON SAROY, tel: {tel}',
  grafik3: 'Hurmatli {ism}! {no}-shartnoma bo\'yicha navbatdagi to\'lov {sana} — {summa} so\'m. 3 kun qoldi. ANGOR KARVON SAROY, tel: {tel}',
  grafik2: 'Hurmatli {ism}! {no}-shartnoma: 2 kundan keyin ({sana}) {summa} so\'m to\'lov kuningiz. Unutmang. ANGOR KARVON SAROY, tel: {tel}',
  grafik0: 'Hurmatli {ism}! {no}-shartnoma: bugun ({sana}) {summa} so\'m to\'lov kuningiz. ANGOR KARVON SAROY, tel: {tel}',
  // birlashgan (faol va'da + grafik kuni yaqin) — direktor tasdiqlagan matn (12.11.2026); {gsana}/{gsumma} — grafik bo'yicha shu sanagacha jami, {vsana}/{vsumma} — va'da
  birga: 'Hurmatli {ism}! {no}: {gsana} gacha grafik bo\'yicha {gsumma} so\'m to\'lashingiz shart. Va\'dangiz: {vsana} da {vsumma}. Grafikni ham bajaring. ANGOR KARVON SAROY',
  birga0: 'Hurmatli {ism}! {no}: bugun grafik bo\'yicha {gsumma} so\'m to\'lov kuni. Va\'dangiz: {vsana} da {vsumma}. Grafikni ham bajaring. ANGOR KARVON SAROY',
  nazorat: 'Hurmatli {ism}! {no}-shartnoma bo\'yicha xatimizdagi to\'lov muddati {sana}. Qarzingiz {summa} so\'m. Iltimos, o\'z vaqtida to\'lang. Tel: {tel}',
  nazorat2: 'Hurmatli {ism}! {no}-shartnoma bo\'yicha xatimizdagi to\'lov muddati o\'tdi. Qarzingiz {summa} so\'m. Iltimos, bugun to\'lang. Tel: {tel}' };
// Ijro.gs
const IJRO_S = ['ID', 'Sana', 'Xodim', 'Tur', 'Nomi', 'Ogirlik', 'Ball', 'Shartnoma', 'Mijoz', 'Tafsilot', 'Holati', 'Uzr_sababi', 'Uzr_kim', 'Tushuntirish', 'Tushuntirish_vaqt', 'Kalit', 'Yozildi'];
const IJRO_KS = ['Sana', 'Xodim', 'Reja_talab', 'Reja_bajardi', 'Nazorat_talab', 'Nazorat_bajardi', 'Xat_talab', 'Xat_ozkunida', 'Top_talab', 'Top_vaqtida', 'Foiz', 'Yozildi'];
const IJRO_TUR_OGIR = { xat3: true, soxta: true };
const IJRO_ZINA = [1, 3, 5], IJRO_OGIR_BALL = 3, IJRO_SOXTA_MINUS = 10;

const s = v => String(v == null ? '' : v);
const kun = U.kun;
const qdPul = n => Math.round(Number(n) || 0).toLocaleString('ru-RU').replace(/[\u00a0,]/g, ' ');
const qdKalit = t => String(t || '').replace(/\d+/g, 'N').replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
const qdQisqa = m => ({ no: m.no, fish: m.fish, dokon: m.dokon, bugun: m.bugun });
function qdXatNom(h) { return /^QM_/.test(String(h.shablon || '')) ? (['', 'Maydon farqi bildirishnomasi', 'Maydon farqi ogohlantirish xati', 'Maydon farqi talabnomasi'][h.bosqich] || 'Maydon farqi xati')
  : (['', '1-ogohlantirish xati', '2-ogohlantirish xati', 'Talabnoma'][h.bosqich] || 'Ogohlantirish xati'); }

const { xodimTeng } = require('../lib/xodim');   // Bekor.gs xodimTeng_
const qdTeng = xodimTeng;

// ------------------------------------------------------------------ manbalar
async function qdXodimlar() {
  return (await V.qatorlar('07_Xodimlar')).filter(({ x }) => s(x[1]).trim() && s(x[10]).trim() === 'Ishlayapti').map(({ x }) => {
    const h = s(x[18]).toLowerCase().split(/[\s,;]+/).filter(Boolean); const fish = s(x[1]).trim();
    return { fish, ism: fish.split(/\s+/)[1] || fish, huquq: h, tg: s(x[20]).trim(), undiruvchi: h.indexOf('undiruv') >= 0 && h.indexOf('admin') < 0 }; });
}
async function qdXodimTel(fish) {
  try { const r = (await V.qatorlar('07_Xodimlar')).find(({ r }) => qdTeng(r[1], fish));
    const t = r ? String(r.r[5] || '').replace(/\D/g, '').replace(/^998/, '') : '';
    if (t.length === 9) return '+998 ' + t.slice(0, 2) + ' ' + t.slice(2, 5) + ' ' + t.slice(5, 7) + ' ' + t.slice(7);
  } catch (e) { }
  return QD_TEL;
}
// 06n — bugungi «o'tkazildi»/«kechiktirildi» yozuvlari (xom: A sana, I vaqt)
async function qdJurnal(bugun) {
  return (await V.qatorlar('06n_Qadam_kun')).filter(({ x }) => V.iso(x[0]) === bugun && s(x[4]) !== QD_KUTISH)   // v2.2
    .map(({ x, r }) => ({ xodim: s(x[1]), no: s(x[2]).trim(), fish: s(x[3]), holat: s(x[4]), sabab: s(x[5]), qadam: s(x[6]),
      vaqt: typeof x[8] === 'number' ? soatDaq(x[8]) : (/(\d{2}):(\d{2})/.exec(s(r[8])) || ['', ''])[0] }));
}
// v2.2: 06n — amaldagi «Kutilmoqda» yozuvlari (sana ≤ bugun ≤ gacha). J — Kutish_sana, K — Qadam_kalit
async function qdKutish(bugun) {
  return aOxiri(await V.qatorlar('06n_Qadam_kun')).filter(({ x }) => s(x[4]) === QD_KUTISH && typeof x[0] === 'number')
    .map(({ x, r }) => ({ xodim: s(x[1]), no: s(x[2]).trim(), fish: s(x[3]), sabab: s(x[5]), qadam: s(x[6]), sana: V.iso(x[0]), gacha: typeof x[9] === 'number' ? V.iso(x[9]) : '', k: s(x[10]),
      vaqt: typeof x[8] === 'number' ? soatDaq(x[8]) : (/(\d{2}):(\d{2})/.exec(s(r[8])) || ['', ''])[0] }))
    .filter(z => z.gacha && z.sana <= bugun && z.gacha >= bugun);
}
const qdDmy = iso => String(iso || '').split('-').reverse().join('.');
const qdMuddatIso = m => { const z = /(\d{2})\.(\d{2})\.(\d{4})/.exec(String(m || '')); return z ? z[3] + '-' + z[2] + '-' + z[1] : ''; };
function soatDaq(v) { const sek = Math.round((v - Math.floor(v)) * 86400); return String(Math.floor(sek / 3600)).padStart(2, '0') + ':' + String(Math.floor(sek % 3600 / 60)).padStart(2, '0'); }
async function qdBekorOchiq() { const B = {}; (await J.bekorJurnal()).forEach(z => { if (BEKOR_YOPIQ.indexOf(z.holati) < 0) B[s(z.no).trim()] = 1; }); return B; }
// bugungi haqiqiy ishlar (jurnallardan): shartnoma → [{tur, kim, vaqt, srt, ik, matn, chora?, vada?}]
async function qdBugungi(bugun, dmy, XJ) {
  const A = {}; const qo = (no, a) => { no = s(no).trim(); if (!no) return; (A[no] = A[no] || []).push(a); };
  const hm = v => { const m = /(\d{2}):(\d{2})/.exec(s(v)); return m ? m[1] + ':' + m[2] : ''; };
  const IK = { 'Телефон': '📞', 'Ташриф (манзилига бориб)': '🏠', 'Офисда суҳбат': '🏢', 'СМС/Телеграм': '💬' };
  (await V.qatorlar('06_Undiruv_jurnali')).forEach(({ x: r, r: rr }) => { if (r[0] == null || r[0] === '') return;
    const kBor = typeof r[10] === 'number'; const kn = kBor ? V.iso(r[10]) : V.iso(r[1]);
    if (kn !== bugun) return;
    const chora = s(r[4]).trim(), natija = s(r[17]).trim(), vq = kBor ? soatDaq(r[10]) : '';
    const vada = !!V.iso(r[6]) && Number(r[7]) > 0, mz = s(r[5]).replace(/\s+/g, ' ').trim();
    if (chora === 'Ёзма огоҳлантириш') qo(r[2], { tur: 'yetkazdi', kim: s(r[9]), vaqt: vq, srt: vq, ik: '✉', matn: 'Xat yetkazildi: ' + mz.slice(0, 110) });
    else if (UND_CHORA.indexOf(chora) >= 0) qo(r[2], { tur: 'chora', kim: s(r[9]), vaqt: vq, srt: vq, ik: IK[chora] || '📞', chora, vada,
      matn: (chora === 'Ташриф (манзилига бориб)' ? 'Ташриф (уйига бориб)' : chora) + (natija ? ' — ' + natija : '') + (mz ? ': «' + mz.slice(0, 90) + (mz.length > 90 ? '…' : '') + '»' : '')
        + (vada ? ' · va\'da ' + V.iso(r[6]).slice(8, 10) + '.' + V.iso(r[6]).slice(5, 7) + ', ' + qdPul(r[7]) : '') });
  });
  (XJ || []).forEach(h => {
    const bk = /Bekor: .*\((.+?), (\d{2}\.\d{2}\.\d{4}) (\d{2}:\d{2})\)\s*$/.exec(String(h.izoh || ''));
    if (h.holati === 'Bekor') { if (bk && bk[2] === dmy) qo(h.no, { tur: 'xatbekor', kim: bk[1], vaqt: bk[3], srt: bk[3], ik: '✕', matn: qdXatNom(h) + ' ' + h.raqam + ' bekor qilindi' }); return; }
    if (String(h.vaqt).indexOf(dmy) !== 0) return;
    qo(h.no, { tur: 'xat', kim: h.kim, vaqt: hm(h.vaqt), srt: hm(h.vaqt), ik: '✉', matn: qdXatNom(h) + ' ' + h.raqam + ' chiqarildi' + (h.holati === 'Tayyorlandi' ? ' — hali yetkazilmagan' : '') }); });
  (await J.hujjatJurnal()).forEach(h => { if (h.holati !== 'Faol' || String(h.vaqt).indexOf(dmy) !== 0 || /^(XAT_|POCHTA|YOZISHMA)/.test(String(h.turi || ''))) return;
    qo(h.no, { tur: 'skan', kim: h.kim, vaqt: hm(h.vaqt), srt: hm(h.vaqt), ik: '📎', matn: 'Skan yuklandi: ' + String(h.turi || '').toLowerCase().replace(/_/g, ' ') }); });
  (await J.yuIshlar()).forEach(i => { if (String(i.sorovVaqt).indexOf(dmy) !== 0) return;
    qo(i.no, { tur: 'yurist', kim: i.undiruvchi, vaqt: hm(i.sorovVaqt), srt: hm(i.sorovVaqt), ik: '⚖', matn: 'Yuristga o\'tkazish so\'raldi' + (i.holati ? ' — ' + i.holati : '') }); });
  (await J.bekorJurnal()).forEach(z => { if (String(z.vaqt).indexOf(dmy) !== 0) return;
    qo(z.no, { tur: 'bekor', kim: z.kim, vaqt: hm(z.vaqt), srt: hm(z.vaqt), ik: '✂', matn: 'Bekor qilish so\'rovi kiritildi ' + (z.raqam || '') }); });
  return A;
}
async function qdTopshiriq(dmy, A, RX, bugun) {
  const T = {}; const R = await J.topRows();
  if (RX) R.forEach(t => { const p = String(t.kalit || '').split('|');
    if (p[0] === 'kutish' && (t.holati === 'Jarayonda' || t.holati === 'Tekshiruvda')) { RX[p[1]] = { holat: 'kutish', izoh: '' }; return; }   // v2.2: kutish ruxsati
    if (p[0] !== 'otkaz' || p[2] !== bugun) return;
    RX[p[1]] = { holat: (t.holati === 'Jarayonda' || t.holati === 'Tekshiruvda') ? 'kutish' : /^Rad/.test(t.dalil) ? 'rad' : 'berildi', izoh: String(t.dalil || '') }; });
  const hm = v => { const m = /(\d{2}):(\d{2})/.exec(s(v)); return m ? m[1] + ':' + m[2] : ''; };
  R.forEach(t => { if (!t.no) return; const no = String(t.no).trim();
    if (t.holati === 'Jarayonda' || t.holati === 'Tekshiruvda') (T[no] = T[no] || []).push(J.topKor(t));
    if ((t.holati === 'Bajarildi' || t.holati === 'Tekshiruvda') && String(t.yopildi).indexOf(dmy) === 0 && t.yopdi && t.yopdi !== 'tizim')
      (A[no] = A[no] || []).push({ tur: 'top', kim: t.yopdi, vaqt: hm(t.yopildi), srt: hm(t.yopildi), ik: '📌', matn: 'Topshiriq: ' + t.sarlavha + (t.dalil ? ' — ' + String(t.dalil).slice(0, 80) : '') }); });
  return T;
}
// ertalabki navbat (qdSnap_): kun boshida navbatda bo'lganlar (+ o'sha paytda bajarilganlar) — kun davomida ro'yxatdan tushmaydi.
// Server bazasida (qd_navbat). Deploy kuni uchun: bazada hali yo'q bo'lsa — Redis'dagi bugungi nusxa (avvalgi joy, 36 soatda o'zi o'chadi). Qaytaradi {no: 1}
async function qdSnap(kod, fish, bugun, navbatNo, tugadiNo) {
  let S0 = {}, bazada = null, kochdi = false;
  try { bazada = await SZ.navbatOl(fish, bugun); } catch (e) { console.error('qdSnap (o\'qish):', e.message); }
  if (bazada) bazada.forEach(n => S0[n] = 1);
  else { try { const v = await redis.get('qd:snap:' + bugun + ':' + Buffer.from(String(fish)).toString('base64url')); if (v) { JSON.parse(v).forEach(n => S0[n] = 1); kochdi = Object.keys(S0).length > 0; } } catch (e) { } }
  const yangi = []; const hali = !Object.keys(S0).length;
  navbatNo.concat(hali ? tugadiNo : []).forEach(n => { if (!S0[n]) { S0[n] = 1; yangi.push(n); } });
  if (yangi.length || kochdi) { try { await SZ.navbatQosh(fish, bugun, Object.keys(S0)); } catch (e) { console.error('qdSnap (yozish):', e.message); } }
  return S0;
}

// ------------------------------------------------------------------ bitta mijoz (qdMijoz_)
function qdTur(t) {
  if (/so'rovi direktorda/.test(t)) return { tur: 'tezlashtir' };
  if (/talabnoma muddati/.test(t)) return { tur: 'info' };
  if (/^JSHSHIR yo'q/.test(t)) return { tur: 'malumot', maydon: 'jshshir' };
  if (/^Otasining ismi yo'q/.test(t)) return { tur: 'malumot', maydon: 'ota' };
  if (/^Telefon raqami yo'q/.test(t)) return { tur: 'malumot', maydon: 'tel' };
  if (/direktorga ayting/.test(t)) return { tur: 'info' };
  if (/bekor qilish uchun/.test(t)) return { tur: 'bekor' };
  if (/yetkazmang/.test(t)) return { tur: 'xatbekor', huquq: 'xat', raqam: (/(OG-\d{4}\/\d{4})/.exec(t) || [])[1] || '' };
  if (/yetkaz/.test(t)) return { tur: 'yetkaz', huquq: 'xat' };
  if (/chiqaring/.test(t)) return { tur: 'xat', huquq: 'xat' };
  if (/skanini yuklang/.test(t)) return { tur: 'skan', huquq: 'hujjat' };
  if (/yuristga o'tkazishni so'rang/i.test(t)) return { tur: 'yurist' };
  if (/Va'da buzildi/.test(t)) return { tur: 'aloqa', chora: ['Телефон', 'Ташриф (манзилига бориб)', 'Офисда суҳбат'], sms: 'buzildi' };
  if (/^Va'daning bir qismini/.test(t)) return { tur: 'aloqa', chora: ['Телефон', 'Ташриф (манзилига бориб)', 'Офисда суҳбат'], sms: 'qisman' };
  if (/^Qo'ng'iroq qiling/.test(t)) return { tur: 'aloqa', chora: ['Телефон'] };
  if (/^Uyiga boring/.test(t)) return { tur: 'aloqa', chora: ['Ташриф (манзилига бориб)'], tashrif: true };
  if (/^SMS\/Telegram/.test(t)) return { tur: 'aloqa', chora: ['СМС/Телеграм'] };
  if (/bog'laning/.test(t)) return { tur: 'aloqa', chora: UND_CHORA.slice() };
  return { tur: 'info' };
}
const TOP_HJ_NOM = TS.TOP_HJ_NOM;
const qdYuHj = t => { const r = String(t.kalit || '').split('|')[2] || ''; return r === 'JSHSHIR' || !!TOP_HJ_TUR[r]; };
function qdMijoz(x, fish, act0, top0, bekorOchiq, o, Jn, KT, bugun) {
  const act = act0.filter(a => !a.kim || qdTeng(a.kim, fish));
  const kech = {}; Jn.forEach(r => { if (r.no === x.no && r.holat === 'Kechiktirildi' && qdTeng(r.xodim, fish)) kech[qdKalit(r.qadam)] = r; });
  const yop = Jn.filter(r => r.no === x.no && r.holat !== 'Kechiktirildi' && qdTeng(r.xodim, fish)).pop() || null;
  const lev = { q: 0, y: 1, s: 2, k: 3 };
  const B = (x.buyruq || []).map((b, i) => ({ b, i, tr: qdTur(b.t) }))
    .sort((a, c) => (lev[a.b.d] - lev[c.b.d]) || ((a.tr.tashrif ? 1 : 0) - (c.tr.tashrif ? 1 : 0)) || (a.i - c.i));
  const qadam = []; let qoldi = 0, kutishN = 0, yuBor = false;
  const smsT = (x.kAS && x.kAS.yetishmaydi && x.kAS.yetishmaydi.indexOf('СМС/Телеграм') >= 0) ? 'as' + x.kAS.bosqich
    : (x.kQM && x.kQM.yetishmaydi && x.kQM.yetishmaydi.indexOf('СМС/Телеграм') >= 0) ? 'qm' + x.kQM.bosqich
    : (x.kAS && x.kAS.mumkin && x.kAS.bosqich) ? 'as' + Math.min(3, x.kAS.bosqich) : 'as1';
  B.forEach(z => { const b = z.b, tr = z.tr, k = qdKalit(b.t);
    if (tr.tur === 'yurist') { if (yuBor) return; yuBor = true; }
    let majburiy = (b.d === 'q' || b.d === 's' || b.d === 'y') && tr.tur !== 'info' && tr.tur !== 'tezlashtir', holat = 'kutadi', izoh = '';
    if (tr.tur === 'bekor' && bekorOchiq) { majburiy = false; tr.tur = 'info'; izoh = 'Bekor qilish so\'rovi kiritilgan — direktor qarorini kutmoqda.'; }
    if (tr.huquq && !o.huquq[tr.huquq]) { majburiy = false; izoh = 'Sizda bu bo\'limga ruxsat yo\'q — direktorga ayting.'; }
    if (tr.tur === 'aloqa') { const m = act.filter(a => a.tur === 'chora' && tr.chora.indexOf(a.chora) >= 0).pop(); if (m) { holat = 'bajarildi'; izoh = (m.vaqt ? m.vaqt + ' · ' : '') + m.matn; } }
    if (holat === 'kutadi' && majburiy && kech[k]) { holat = 'kechiktirildi'; izoh = 'Ertaga: «' + kech[k].sabab + '»'; }
    if (holat === 'kutadi' && !majburiy) holat = (tr.tur === 'info' || izoh) ? 'info' : 'ixtiyoriy';
    if (holat === 'kutadi' && tr.tur === 'yetkaz' && /^Xatni bugun yetkazing/.test(b.t)) { holat = 'kutish'; izoh = 'Savatda — isbot (imzolangan nusxa yoki kvitansiya) yuklanganda yopiladi.'; }
    if (holat === 'kutadi') qoldi++;
    if (holat === 'kutish') kutishN++;
    const sms = tr.tur !== 'aloqa' ? '' : tr.sms ? tr.sms : smsT;
    // 12.11.2026: SMS tartibi — faqat SMS so'raydigan qadam: bugun SMS yuborilgan yoki 3 kun o'tmagan bo'lsa — bugun majburiy emas (ijro minusi yo'q)
    // 13.11.2026: chora faqat «aloqa» qadamida bor — xat/JSHSHIR/skan qadamlarida undefined edi (Bugungi ish «reading 'length'» xatosi)
    if (holat === 'kutadi' && Array.isArray(tr.chora) && tr.chora.length === 1 && tr.chora[0] === 'СМС/Телеграм' && x.smsHol) {
      const sh = P.SMS_ISTISNO.indexOf(sms) >= 0 ? x.smsHol.istisno : x.smsHol.oddiy;
      if (!sh.mumkin) { holat = 'info'; majburiy = false; qoldi--;
        izoh = x.smsHol.bugun ? 'Bugun SMS yuborilgan' + (x.smsHol.ox.vaqt ? ' (' + x.smsHol.ox.vaqt + ')' : '') + ' — kuniga 1 ta.'
          : 'Oxirgi SMS ' + qdDmy(x.smsHol.ox.sana) + ' — keyingisi ' + qdDmy(sh.keyingi) + ' dan (ikki SMS orasida ' + P.SMS_ORALIQ_KUN + ' kun).'; } }
    qadam.push({ k, t: b.t, d: b.d, tur: tr.tur, chora: tr.chora || [], holat, izoh, majburiy, maydon: tr.maydon || '', raqam: tr.raqam || '', seriya: /[Mm]aydon farqi/.test(b.t) ? 'QM' : 'AS', sms }); });
  const ob = (top0 || []).find(t => /^olib\|/.test(String(t.kalit || '')) && (t.holati === 'Jarayonda' || t.holati === 'Tekshiruvda') && qdTeng(t.kimga, fish));
  if (ob) { const kut = ob.holati === 'Tekshiruvda';
    if (kut) qadam.unshift({ k: 'olib', t: 'Mijozni direktor huzuriga olib kelish — siz «olib keldim» dedingiz', d: 'k', tur: 'info', chora: [], holat: 'info', izoh: 'Direktor tasdig\'ini kutmoqda.', majburiy: false, maydon: '', raqam: '', seriya: 'AS', sms: '' });
    else { qadam.unshift({ k: 'olib', t: 'Mijozni direktor huzuriga olib keling — shartnomani qayta tuzish', d: 'q', tur: 'olib', chora: [], holat: 'kutadi',
      izoh: 'Direktor topshirig\'i · muddat ' + ob.muddat + (ob.kechikkan ? ' · ⛔ muddati o\'tgan — bajarilmaguncha har kuni ijro minusi' : ''), majburiy: true, maydon: '', raqam: '', seriya: 'AS', sms: '', topId: ob.id, muddat: ob.muddat, kech: !!ob.kechikkan });
      qoldi++; } }
  (top0 || []).forEach(t => { const p = String(t.kalit || '').split('|'), men = qdTeng(t.kimga, fish), och = t.holati === 'Jarayonda', tek = t.holati === 'Tekshiruvda';
    if (!(och || tek)) return;
    const kch = !!t.kechikkan, mz = 'Direktor topshirig\'i · muddat ' + t.muddat + (kch ? ' · ⛔ muddati o\'tgan' : '');
    if (p[0] === 'talab' && men) {
      if (tek) qadam.unshift({ k: 'talab', t: '📨 Talabnoma yetkazildi — direktor isbotni tekshirmoqda', d: 'k', tur: 'info', chora: [], holat: 'info', izoh: t.dalil || '', majburiy: false, maydon: '', raqam: '', seriya: 'AS', sms: '' });
      else { qadam.unshift({ k: 'talab', t: '📨 Talabnomani chiqaring va bugun yetkazing' + (p[2] === 'qm' ? ' (asosiy qarz + qo\'shimcha maydon)' : ''), d: 'q', tur: 'talab', chora: [], holat: 'kutadi',
        izoh: mz + (t.izoh ? ' · ' + t.izoh : ''), majburiy: true, maydon: '', raqam: '', seriya: 'AS', sms: '', topId: t.id, muddat: t.muddat, kech: kch, qm: p[2] === 'qm' }); qoldi++; }
    } else if (p[0] === 'hj' && men && och) {
      qadam.unshift({ k: 'hj|' + p[2], t: '📎 ' + (TOP_HJ_NOM[p[2]] || p[2]) + ' — yuklang', d: 'q', tur: 'hj', hjTur: p[2], chora: [], holat: 'kutadi',
        izoh: mz + (t.izoh ? ' · ' + t.izoh : ''), majburiy: true, maydon: p[2] === 'JSHSHIR' ? 'jshshir' : '', raqam: '', seriya: 'AS', sms: '', topId: t.id, muddat: t.muddat, kech: kch }); qoldi++;
    } else if (p[0] === 'skanu' && men && och) {
      const sk = qadam.find(z => z.tur === 'skan');
      if (sk) { sk.topId = t.id; sk.muddat = t.muddat; sk.kech = kch; sk.izoh = 'Kotiba arxivdan topa olmadi — mijozdan nusxa oling · muddat ' + t.muddat; if (sk.holat !== 'kutadi') { sk.holat = 'kutadi'; sk.majburiy = true; qoldi++; }
        qadam.splice(qadam.indexOf(sk), 1); qadam.unshift(sk); }
      else { qadam.unshift({ k: 'skanu', t: 'Shartnoma nusxasini mijozdan olib, skanini yuklang', d: 'q', tur: 'skan', chora: [], holat: 'kutadi', izoh: 'Kotiba arxivdan topa olmadi · muddat ' + t.muddat + (kch ? ' · ⛔ muddati o\'tgan' : ''),
        majburiy: true, maydon: '', raqam: '', seriya: 'AS', sms: '', topId: t.id, muddat: t.muddat, kech: kch }); qoldi++; }
    } else if (p[0] === 'skanq' && och) {
      qadam.push({ k: 'skanq', t: 'Shartnoma skani yo\'q — ' + (men ? 'arxivdan qidiring' : 'kotiba (' + t.kimga + ') arxivdan qidirmoqda'), d: 'k', tur: 'info', chora: [], holat: 'info', izoh: 'Topilmasa — topshiriq sizga o\'tadi: mijozdan nusxa olib kelasiz.', majburiy: false, maydon: '', raqam: '', seriya: 'AS', sms: '' });
    } });
  // v2.2: ⏸️ kutishga qo'yilgan qadam — navbatni to'smaydi; «gacha» kuni yana kutadi va mijoz tepada
  const kutish = []; let kutTug = false;
  (KT || []).slice().reverse().forEach(r => { const z = qadam.find(q => q.k === r.k && q.holat === 'kutadi'); if (!z) return;
    if (r.gacha > bugun) { z.holat = 'kutilmoqda'; z.gacha = r.gacha; qoldi--;
      z.izoh = '⏸️ ' + qdDmy(r.gacha) + ' gacha kutilmoqda: «' + r.sabab + '»' + (z.muddat ? ' · topshiriq muddati ' + z.muddat : '');
      kutish.push({ k: r.k, t: z.t, gacha: r.gacha, sabab: r.sabab, sana: r.sana }); }
    else kutTug = true; });
  const ochiqQ = qadam.filter(z => z.holat === 'kutadi');
  let gi = QD_GURUH.findIndex(g => (ochiqQ.length ? ochiqQ : qadam).some(z => g[2](z))); if (gi < 0) gi = QD_GURUH.length - 1;
  const faol = act.length > 0;
  // SODDA reja: undiruvchining O'ZI bugun shu mijoz bo'yicha kamida bitta ish yozgan bo'lsa — mijoz bugun bajarilgan sanaladi; qolgan qadamlar «keyinroq»
  const sodda = !!(o && o.sodda), ozi = act.some(a => a.kim && qdTeng(a.kim, fish) && a.tur !== 'xatbekor');
  const M = Number(x.muddati) > 100000;
  // IXCHAM: da'vo muddati mijozida qizil skan «keyinroq»qa tushmaydi; va'dasi buzilgan / da'vo muddati mijozi bitta ish bilan sanalmaydi (lib/qadam_ixcham.js)
  const ixcham = sodda && !!(o && o.ixcham), davoIx = ixcham && M && !!(x.davoOtgan || x.davoShosh);
  let keyinN = 0; if (sodda) qadam.forEach(z => { const g = SD.keyinGuruh(z); if (g && !(davoIx && z.d === 'q' && z.tur === 'skan')) { z.keyin = g; keyinN++; } });
  const ogir = ixcham ? QI.ogir(qadam, act.filter(a => a.kim && qdTeng(a.kim, fish)), davoIx, x.yuRad) : '';
  const xatKech = (x.xatKechikdi > 0 || (x.xatEskirgan && x.xatEskirgan.length)) ? 1 : 0;
  const topQ = qadam.find(z => z.topId && z.holat === 'kutadi'), xavf = (x.xavf || []).slice();
  const nom = topQ ? (kutTug ? '⏸️ Bugun tayyor — ' : '📌 ') + (topQ.tur === 'olib' ? 'Direktor huzuriga olib kelish' : topQ.tur === 'talab' ? 'Talabnoma topshirig\'i' : topQ.tur === 'hj' ? 'Hujjat topshirig\'i' : 'Skan topshirig\'i')
    : x.davoOtgan && M ? '⚖ Da\'vo muddati o\'tgan — yuristga' : x.davoShosh && M ? '⏳ Da\'vo muddati yaqin (' + x.davoQolgan + ' kun)' : xatKech ? '✉ Xat yetkazilmagan' : xavf.length && M ? '🔥 Undirish imkoni kam' : QD_GURUH[gi][1];
  return { no: x.no, fish: x.fish, mid: x.mid, dokon: x.dokon, tel: String(x.tel || '').split(',').map(z => z.trim()).filter(Boolean), manzil: x.manzil,
    muddati: x.muddati, jami: x.jami, asosiy: x.asosiy, qoshimcha: x.qoshimcha, oylik: x.oylik, kechikkan: x.kechikkan, jimKun: x.jimKun, davoKun: x.davoKun, oxirgiTolov: x.oxirgiTolov || null, sekin: x.sekin || null,
    xavf, yuRad: x.yuRad || null,
    oxirgi: x.oxirgi, vada: x.vada, xat: x.xat, skan: x.skan, davoQolgan: x.davoQolgan, davoOtgan: x.davoOtgan, davoShosh: !!x.davoShosh,
    faqatYurist: !!(x.davoOtgan && M), xatKech, farq: x.farq || 0, sms: smsT, smsHol: x.smsHol || null,
    guruh: QD_GURUH[gi][0], guruhNom: nom, guruhN: gi,
    qadam, top: top0.filter(t => qdTeng(t.kimga, fish)).map(t => ({ id: t.id, sarlavha: t.sarlavha, izoh: t.izoh, qoida: t.qoida, muddat: t.muddat, holati: t.holati, kechikkan: t.kechikkan,
      avto: /^(davo|vada|tolov|xat|skan|bekor|bufer|talab|hj|skanq|skanu|skanz)$/.test(t.qoida) || (t.qoida === 'yutop' && qdYuHj(t)), qolda: /^(qayta|devon)\|/.test(t.kalit), isbotMaj: t.isbotMaj || '', tasdiqchi: TS.topTasdiqchi(t) })),
    bugun: act.slice().sort((a, b) => a.srt < b.srt ? -1 : 1).map(a => ({ vaqt: a.vaqt, ik: a.ik, matn: a.matn })),
    kutishda: kutish, kutishTugadi: kutTug,
    qoldi, kutish: kutishN, savat: qoldi === 0 && kutishN > 0, faol, boshlangan: !sodda && faol && qoldi > 0 ? 1 : 0, tugadi: sodda ? (ozi && !ogir) : (faol && qoldi === 0 && kutishN === 0),
    ogir, qaytaTuz: !!(davoIx && x.yuRad && !x.yuSorov), keyin: keyinN, keyinQoldi: sodda && ozi && !ogir ? qoldi + kutishN : 0, yopildi: yop ? { holat: yop.holat, sabab: yop.sabab } : null };
}

// ------------------------------------------------------------------ HISOB (qdHisob_)
async function qdHisob(kod, fishlar, bugun, XD) {
  XD = XD || await qdXodimlar();
  const sodda = await SD.yoniq(), maqsad = sodda ? SD.MAQSAD : QD_MAQSAD, ixcham = sodda && await QI.yoniq();
  const dmy = bugun.split('-').reverse().join('.');
  const F = {}; fishlar.forEach(f => { const x = XD.find(z => qdTeng(z.fish, f)); const h = x ? x.huquq : [];
    const bor = k => h.indexOf('admin') >= 0 || h.indexOf(k) >= 0;
    F[f] = { hamma: [], navbat: [], savat: [], bajarildi: [], qoshimcha: [], otkaz: [], kech: [], kutilmoqda: [], kutishBugun: [], huquq: { xat: bor('xat'), hujjat: bor('hujjat') }, L: [], sodda, ixcham, maqsad }; });
  const egasi = fish => fishlar.find(f => qdTeng(f, fish));
  const Pf = await P.undPortfel(x => !!x.undiruvchi && !!egasi(x.undiruvchi), kod);
  const XJ = await J.xatJurnal();
  const XO = {}; XJ.forEach(h => { if (h.holati === 'Tayyorlandi') (XO[String(h.no).trim()] = XO[String(h.no).trim()] || []).push({ raqam: h.raqam, sana: h.sana, nom: qdXatNom(h) }); });
  const A = await qdBugungi(bugun, dmy, XJ);
  const RX = {};
  const TP = await qdTopshiriq(dmy, A, RX, bugun);
  const BO = await qdBekorOchiq();
  const Jn = await qdJurnal(bugun);
  const KT = await qdKutish(bugun);   // v2.2
  const RAD = {}; (await J.yuIshlar()).forEach(i => { RAD[i.no] = i.holati === 'Rad etildi' ? { sabab: i.izoh || 'oldingi so\'rov rad etilgan', sana: i.tasdiqladi } : null; });
  Jn.forEach(r => { const f = egasi(r.xodim); if (!f) return; if (r.holat === 'Kechiktirildi') F[f].kech.push(r); else F[f].otkaz.push(r); });
  KT.forEach(r => { const f = egasi(r.xodim); if (f && r.sana === bugun) F[f].kutishBugun.push(r); });
  Pf.royxat.forEach(x => { const f = egasi(x.undiruvchi); if (f) F[f].L.push(x); });
  for (const f of fishlar) {
    const o = F[f];
    o.L.forEach(x => { x.yuRad = RAD[x.no] || null; const m = qdMijoz(x, f, A[x.no] || [], TP[x.no] || [], !!BO[x.no], o, Jn, KT.filter(r => r.no === x.no && qdTeng(r.xodim, f)), bugun); m.xatlar = XO[x.no] || [];
      m.qadam.forEach(z => { if (z.tur !== 'talab') return; const t = (TP[x.no] || []).find(y => String(y.id) === String(z.topId)); if (t) z.tx = TS.topTalabHolat(t, XJ); });
      if (RX[x.no]) { m.ruxsat = RX[x.no].holat; m.ruxsatIzoh = RX[x.no].izoh; if (m.ruxsat === 'kutish') { m.guruhNom = '⏳ Direktor ruxsati kutilmoqda'; } }
      o.hamma.push(m); });
    o.savat = o.hamma.filter(m => m.savat && !m.yopildi);
    o.kutilmoqda = o.hamma.filter(m => m.kutishda.length).map(m => ({ no: m.no, fish: m.fish, dokon: m.dokon, kutish: m.kutishda }));   // v2.2
    const NZ = o.L.map(x => ({ x, n: P.undNazorat(x, bugun) })).filter(z => z.n);
    const nzK = NZ.filter(z => z.n.kerak);
    o.nazorat = { jami: NZ.length, kerak: nzK.length, qilinmadi: nzK.filter(z => !z.n.qilindi).length, eslatma: nzK.filter(z => /^(vada|grafik|birga)\d$/.test(z.n.kerak)).length,
      qilinmaganlar: nzK.filter(z => !z.n.qilindi).map(z => ({ no: z.x.no, fish: z.x.fish, kerak: z.n.kerak, yoq: z.n.usul ? (z.n.usul === 'sms' ? 'SMS' : 'qo\'ng\'iroq') : (z.n.kerak === 'qongiroq' || z.n.aloqa ? '' : 'qo\'ng\'iroq') + (/^(vada|grafik|birga)/.test(z.n.kerak) && !z.n.sms ? (z.n.aloqa ? '' : ' + ') + 'SMS' : '') })) };
    const navbat = o.hamma.filter(m => !m.tugadi && !m.yopildi && m.qoldi > 0);
    const snap = await qdSnap(kod, f, bugun, navbat.map(m => m.no), o.hamma.filter(m => m.tugadi).map(m => m.no));
    o.hamma.forEach(m => { m.navbatda = !!snap[m.no]; });
    o.bajarildi = o.hamma.filter(m => m.tugadi && m.navbatda);
    o.qoshimcha = o.hamma.filter(m => m.tugadi && !m.navbatda);
    const rx = m => m.ruxsat === 'kutish' ? 1 : 0, qz = m => (Number(m.muddati) > 100000 ? 1 : 0);
    const ob = m => (m.qadam || []).some(z => z.topId && z.holat === 'kutadi') ? 1 : 0;
    const dv = m => (m.davoOtgan && Number(m.muddati) > 100000) ? 1 : 0, xv = m => (m.xavf && m.xavf.length) ? 1 : 0;
    const kq = m => m.kutishTugadi ? 1 : 0;   // v2.2
    o.navbat = navbat.sort((a, b) => (rx(a) - rx(b)) || (kq(b) - kq(a)) || (ob(b) - ob(a)) || (b.boshlangan - a.boshlangan) || (b.xatKech - a.xatKech) || (dv(b) - dv(a)) || (xv(b) - xv(a))
      || (qz(b) - qz(a)) || ((Number(b.muddati) || 0) - (Number(a.muddati) || 0)) || ((Number(b.kechikkan) || 0) - (Number(a.kechikkan) || 0)) || (b.jami - a.jami));
    let aloqa = 0, vada = 0, xat = 0;
    Object.keys(A).forEach(no => A[no].forEach(a => { if (!qdTeng(a.kim, f)) return;
      if (a.tur === 'chora') { aloqa++; if (a.vada) vada++; } else if (a.tur === 'xat' || a.tur === 'yetkazdi') xat++; }));
    const tugNo = {}; o.hamma.forEach(m => { if (m.tugadi) tugNo[m.no] = 1; });
    const B = o.L;
    // reja — bugun haqiqatan talab qilinadigan son: 15 ta yoki ertalabki navbatda shundan kam bo'lsa — navbatdagi hammasi (ijro intizomi ham shunday hisoblaydi)
    // SODDA reja: «keyinroq» — qog'oz ishlari guruhlar bo'yicha (kunlik hisobga kirmaydi)
    o.keyin = { skan: 0, hujjat: 0, malumot: 0, isbot: 0, jami: 0 };
    if (sodda) o.hamma.forEach(m => { if (m.yopildi) return; m.qadam.forEach(z => { if (z.keyin) { o.keyin[z.keyin]++; o.keyin.jami++; } }); });
    o.son = { maqsad, sodda, ixcham, keyin: o.keyin.jami, reja: Math.min(maqsad, o.hamma.filter(m => m.navbatda).length), bajarildi: o.bajarildi.length, qoshimcha: o.qoshimcha.length, navbat: o.navbat.length,
      otkazildi: o.otkaz.filter(r => !tugNo[r.no]).length, otkazJami: o.otkaz.length, kech: o.kech.length, aloqa, vada, xat, savat: o.savat.length,
      davoOtgan: B.filter(x => x.davoOtgan && Number(x.muddati) > 100000).length,
      portfel: B.length, qizil: B.filter(x => (x.buyruq || []).some(b => b.d === 'q')).length, buzilgan: B.filter(x => x.buzilgan && Number(x.muddati) > 100000).length,
      jim: B.filter(x => x.jimKun >= P.UND_JIM_KUN && (Number(x.muddati) > 100000 || Number(x.qoshimcha) > 100000)).length, davo: B.filter(x => x.davoXavf).length, yuristga: B.filter(x => (x.buyruq || []).some(b => b.d === 'y' || /shoshilinch yuristga o'tkazishni so'rang/.test(b.t))).length,
      nazorat: o.nazorat.jami, nazoratQilinmadi: o.nazorat.qilinmadi, kutilmoqda: o.kutilmoqda.length };
    await qdKecha(o, f, bugun, XJ);   // v2.2 (faqat server): «⏪ kechadan qolgan»
    delete o.L;
  }
  return F;
}

// ------------------------------------------------------------------ v2.2 (faqat server): «⏪ kechadan qolgan»
// Har kuni birinchi hisobda navbatning birinchi 20 tasi (kunlik reja) Redis'ga yoziladi. Ertasiga (yakshanba bo'lsa — oxirgi ish kuni):
// rejada bo'lgan, o'sha kuni unga hech narsa qilinmagan (chora, xat, skan, topshiriq, 06n yozuvi) va hali navbatdagi mijoz — m.kecha = 'dd.MM.yyyy'.
// Eski tizimda yo'q (faqat belgi; navbat tartibini o'zgartirmaydi — saralash Index'da).
const QD_REJA = 20, qdKechaKesh = new Map();
const kunQosh = (iso, n) => { const p = iso.split('-').map(Number); return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10); };
async function qdKecha(o, f, bugun, XJ) {
  const fk = Buffer.from(String(f)).toString('base64url');
  try { await redis.set('qd:reja:' + bugun + ':' + fk, JSON.stringify(o.navbat.slice(0, QD_REJA).map(m => m.no)), 'EX', 9 * 86400, 'NX'); } catch (e) { }
  let kecha = '', R = null;
  for (let i = 1; i <= 3 && !R; i++) { const d = kunQosh(bugun, -i); try { const v = await redis.get('qd:reja:' + d + ':' + fk); if (v) { R = JSON.parse(v); kecha = d; } } catch (e) { } }
  if (!R || !R.length) return;
  const Rs = new Set(R), nav = o.navbat.filter(m => Rs.has(m.no)); if (!nav.length) return;
  let k = qdKechaKesh.get(kecha);
  if (!k || Date.now() - k.t > 10 * 60000) {
    const dmyK = qdDmy(kecha); const A = await qdBugungi(kecha, dmyK, XJ); await qdTopshiriq(dmyK, A, null, kecha);
    const J6 = (await V.qatorlar('06n_Qadam_kun')).filter(({ x }) => V.iso(x[0]) === kecha).map(({ x }) => ({ xodim: s(x[1]), no: s(x[2]).trim() }));
    k = { t: Date.now(), A, J6 }; qdKechaKesh.set(kecha, k); if (qdKechaKesh.size > 5) qdKechaKesh.delete(qdKechaKesh.keys().next().value);
  }
  nav.forEach(m => { const tegdi = (k.A[m.no] || []).some(a => !a.kim || qdTeng(a.kim, f)) || k.J6.some(r => r.no === m.no && qdTeng(r.xodim, f));
    if (!tegdi) m.kecha = qdDmy(kecha); });
}

// ------------------------------------------------------------------ v2.2: ⏸️ KUTYAPMAN (Qadam.gs v2.2 qadamKutish bilan bir xil tekshiruvlar)
// Kun topshiriq muddatigacha bo'lsa — 06n ga server o'zi yozadi; keyin bo'lsa — direktor ruxsati so'rovi eski tizim orqali (10_Topshiriqlar).
// Eski tizim v2.2 bo'lmasa (06n «Kutilmoqda» ni tanimasa) — umuman yozilmaydi.
const QDV = '06n_Qadam_kun';
function qdSabab(v, izoh) { const t = String(v || '').replace(/\s+/g, ' ').trim(); if (t.length < QD_SABAB_MIN) throw new S.Xato('Sababini yozing (kamida ' + QD_SABAB_MIN + ' belgi)' + (izoh === undefined ? ': nega bugun qila olmaysiz.' : izoh)); return t.slice(0, 300); }
let qdV22 = { ok: false, t: 0 };
async function eskiV22(kod) {
  if (qdV22.ok && Date.now() - qdV22.t < 6 * 3600000) return true;
  if (!qdV22.ok && qdV22.t && Date.now() - qdV22.t < 2 * 60000) return false;
  try { qdV22 = { ok: String(await koprik.chaqir('qadamVersiya', kod, [])) >= '2.2', t: Date.now() }; } catch (e) { qdV22 = { ok: false, t: Date.now() }; }
  return qdV22.ok;
}
async function qdQulf(nom, ish) {
  const kalit = 'qulf:' + nom, belgi = require('crypto').randomBytes(8).toString('hex'), t0 = Date.now();
  while (!(await redis.set(kalit, belgi, 'PX', 30000, 'NX'))) { if (Date.now() - t0 > 30000) throw new S.Xato('Tizim band — birozdan keyin qayta urinib ko\'ring.'); await new Promise(r => setTimeout(r, 150)); }
  try { return await ish(); } finally { if ((await redis.get(kalit)) === belgi) await redis.del(kalit); }
}
function hozirDmyHms() { const d = new Date(Date.now() + 5 * 3600 * 1000), p = n => String(n).padStart(2, '0');
  return { iso: d.toISOString().slice(0, 19).replace('T', ' '), dmy: p(d.getUTCDate()) + '.' + p(d.getUTCMonth() + 1) + '.' + d.getUTCFullYear() + ' ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + ':' + p(d.getUTCSeconds()) }; }
async function qadamKutish([kodSes, d0]) {
  const u = await S.ruxsat(kodSes, 'undiruv'); const d = d0 || {};
  const sabab = qdSabab(d.sabab, ': nima kutilyapti va nega.');
  const bugun = V.bugun(); const sana = s(d.sana);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(sana) || sana <= bugun) throw new S.Xato('Tayyor bo\'ladigan kunni tanlang (ertadan boshlab).');
  if (Math.round((Date.parse(sana + 'T12:00:00Z') - Date.parse(bugun + 'T12:00:00Z')) / 86400000) > QD_KUTISH_MAX) throw new S.Xato('Ko\'pi bilan ' + QD_KUTISH_MAX + ' kunga kutishga qo\'yiladi.');
  const H = (await qdHisob(u.kod, [u.fish], bugun))[u.fish];
  const m = H.hamma.find(z => z.no === s(d.no));
  if (!m) throw new S.Xato('Bu mijoz portfelingizda emas.');
  if (m.yopildi) throw new S.Xato('Bu mijoz bugun allaqachon o\'tkazilgan.');
  const st = m.qadam.find(z => z.k === s(d.k));
  if (!st || st.holat !== 'kutadi') throw new S.Xato('Bu qadam hozir kutilayotganlar ro\'yxatida yo\'q — sahifani yangilang.');
  if (!st.topId || QD_KUTISH_TUR.indexOf(st.tur) < 0) throw new S.Xato('Bu ish o\'zingizga bog\'liq — «⏸️ Kutyapman» faqat skan, hujjat yoki mijozni olib kelish topshirig\'ida. «Bugun qila olmayman» dan foydalaning.');
  if (!(await eskiV22(u.kod))) throw new S.Xato('«⏸️ Kutyapman» hali ishga tushmagan — eski tizim (Qadam.gs v2.2) yangilanishi kerak. Direktorga ayting.');
  const mIso = qdMuddatIso(st.muddat);
  if (!mIso || sana > mIso) {   // direktor ruxsati (qdKutishSora_) — 23.10: serverda (yozuv_yondi:topshiriq bo'lsa), aks holda eski tizim
    if (await require('./topshiriq_yoz')._ichki.serverda(u.kod)) return kutishSora(u, m, st, sana, sabab, bugun);
    const r = await koprik.chaqir('qadamKutish', u.kod, [d0]); await tetik.yangilaKut(20000); return r; }
  const G = require('../lib/google'), env = require('../lib/env');
  const bm = m.bugun.map(b => (b.vaqt ? b.vaqt + ' ' : '') + b.matn).join(' | ').slice(0, 1000), v = hozirDmyHms();
  await qdQulf('qadam', async () => {
    const [A, h1] = await Promise.all([G.ustunOqi(env.aksBazaId, QDV, 'A', env.googleKey), G.qatorOqi(env.aksBazaId, QDV, 1, 'K', env.googleKey)]);
    const r = await G.qatorQoshR(env.aksBazaId, QDV, A.length + 1, [qdDmy(bugun), u.fish, "'" + m.no, m.fish, QD_KUTISH, sabab, st.t, bm, v.dmy, qdDmy(sana), st.k], env.googleKey);
    const g = await G.gid(env.aksBazaId, QDV, env.googleKey);
    const req = [{ repeatCell: { range: { sheetId: g, startRowIndex: r - 1, endRowIndex: r, startColumnIndex: 2, endColumnIndex: 3 }, cell: { userEnteredFormat: { numberFormat: { type: 'TEXT', pattern: '@' } } }, fields: 'userEnteredFormat.numberFormat' } }];
    if (!s(h1[9])) req.push({ updateCells: { range: { sheetId: g, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 9, endColumnIndex: 11 },
      rows: [{ values: ['Kutish_sana', 'Qadam_kalit'].map(t => ({ userEnteredValue: { stringValue: t }, userEnteredFormat: { backgroundColor: { red: 11 / 255, green: 61 / 255, blue: 46 / 255 }, textFormat: { bold: true, foregroundColor: { red: 1, green: 1, blue: 1 } } } })) }],
      fields: 'userEnteredValue,userEnteredFormat.backgroundColor,userEnteredFormat.textFormat' } });
    await G.soralar(env.aksBazaId, req, env.googleKey);
    await G.sanaYoz(env.aksBazaId, [{ varaq: QDV, qator: r, ustun: 1, iso: bugun }, { varaq: QDV, qator: r, ustun: 9, iso: v.iso, naqsh: 'dd.MM.yyyy HH:mm:ss' }, { varaq: QDV, qator: r, ustun: 10, iso: sana }], env.googleKey);
  });
  await Promise.race([tetik.varaqlarYangila([QDV]).catch(e => console.error('ko\'zgu (qadamKutish):', e.message)), new Promise(r => setTimeout(r, 15000))]);
  return { ok: true, gacha: sana, matn: m.no + ' — ' + qdDmy(sana) + ' gacha kutishga qo\'yildi. O\'sha kuni navbatga o\'zi qaytadi.' };
}

// qdKutishSora_ (Qadam.gs v2.2): kun topshiriq muddatidan keyin — direktordan ruxsat. 10_Topshiriqlar ga «kutish|<no>|<qadam kaliti, | → ~>|<sana>|<topshiriq ID>»,
// direktorga Telegram (tgYubor_ — xato e'tiborsiz). Javob — qadamKutishRuxsat (api/qadam_yoz.js).
async function kutishSora(u, m, st, sana, sabab, bugun) {
  const TP = require('./topshiriq_yoz')._ichki, { qisqaIsm } = require('../lib/ism');
  const kalit = 'kutish|' + m.no + '|' + s(st.k).replace(/\|/g, '~') + '|' + sana + '|' + (st.topId || '');
  const yangi = await TP.qulfBilan(async () => {   // topBer bilan bir qulf (qulf:topshiriq) — 10 ga bir vaqtda bittadan
    const R = await TP.topRowsYangi(TP.TOP_V);
    if (R.L.some(t => /^kutish\|/.test(t.kalit) && t.kalit.split('|')[1] === m.no && (t.holati === 'Jarayonda' || t.holati === 'Tekshiruvda')))
      throw new S.Xato('Bu mijoz bo\'yicha kutish so\'rovi allaqachon direktorda — javobini kuting. Bu orada boshqa mijozlar bilan ishlang.');
    const dir = ((await TP.topXodimlar()).find(z => z.admin) || {}).fish; if (!dir) throw new S.Xato('Direktor 07_Xodimlar da topilmadi.');
    try {
      return await TP.topYoz(TP.TOP_V, { manba: 'Xodim', qoida: 'kutish', kalit, sarlavha: 'Topshiriqni muddatidan keyinga qoldirishga ruxsat so\'rayapti: ' + qdDmy(sana) + ' gacha',
        izoh: sabab + ' | undiruvchi: ' + u.fish + ' | qadam: ' + st.t + ' | topshiriq muddati: ' + (st.muddat || '—'), no: m.no, mid: m.mid, kimga: dir, kimBerdi: u.fish,
        muddat: qdDmy(bugun) + ' 18:00', muhim: 'Shoshilinch' }, R);
    } catch (e) { if (e.yozilmadi) throw new S.Xato('Robotda jadvalga yozish huquqi yo\'q — direktorga ayting.'); throw e; }
  });
  const esc = x => s(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  require('../lib/tg_ruxsat').yuborFon(u.kod, yangi.id, '⏸️ <b>' + esc(u.fish) + '</b> — <b>' + m.no + '</b> ' + esc(qisqaIsm(m.fish)) + ': «' + esc(st.t) + '» topshirig\'ini muddatidan (' + esc(st.muddat || '—') + ') keyinga — <b>' + qdDmy(sana)
    + '</b> gacha qoldirishga ruxsat so\'rayapti:\n«' + esc(sabab) + '»');   // 24.10: tugmalar bilan
  await Promise.race([tetik.varaqlarYangila([TP.TOP_V]).catch(() => {}), new Promise(r => setTimeout(r, 15000))]);
  return { ok: true, ruxsat: true, id: yangi.id, matn: 'Direktordan ruxsat so\'raldi. Javob kelguncha bu mijoz navbat oxirida turadi — boshqa mijozlar bilan ishlang.' };
}

// ------------------------------------------------------------------ Ijro.gs ijroQisqa_
async function ijroQator(nom, Sx) { return (await V.qatorlar(nom)).map(({ n, x }) => { const o = { qator: n }; Sx.forEach((k, j) => o[k] = x[j] == null ? '' : x[j]); return o; }); }
const ijroIso = v => typeof v === 'number' ? V.iso(v) : X.xatIso(String(v || '').slice(0, 10));
const ijroBall = q => IJRO_TUR_OGIR[q.Tur] ? IJRO_OGIR_BALL : 1;
const ijroPog = ball => ball >= IJRO_ZINA[2] ? 3 : ball >= IJRO_ZINA[1] ? 2 : ball >= IJRO_ZINA[0] ? 1 : 0;
function ijroFoiz(k, soxta) { const t = k.rT + k.nT + k.xT + k.tT, b = k.rB + k.nB + k.xB + k.tB; if (!t) return null; return Math.max(0, Math.min(100, Math.round(b / t * 100) - (soxta || 0) * IJRO_SOXTA_MINUS)); }
function ijroYig(A) { const z = { rT: 0, rB: 0, nT: 0, nB: 0, xT: 0, xB: 0, tT: 0, tB: 0 }; A.forEach(k => Object.keys(z).forEach(y => z[y] += Number(k[y]) || 0)); return z; }
// 23.10.2026 DIREKTOR QARORI — xatlar uchun 1 ISH KUNI MUHLAT (pochta orqali yetkaziladi): xat chiqarilgan kundan keyingi ish kuni (yakshanba o'tkaziladi) — muhlat.
// Qoida ijro_kechki serverga o'tgach kuchga kiradi (Redis vaqt_yondi:ijro_kechki = 1; eski tizim «o'z kunida» qoidasida qoladi) — aks-vaqt yoq ijro_kechki.
const xatMuhlat = iso => { const d = new Date(iso + 'T12:00:00Z'); do { d.setUTCDate(d.getUTCDate() + 1); } while (d.getUTCDay() === 0); return d.toISOString().slice(0, 10); };
const xatIshKun = (iso, bugun) => { let k = 0; const d = new Date(iso + 'T12:00:00Z'), ox = new Date(bugun + 'T12:00:00Z'); while (d < ox) { d.setUTCDate(d.getUTCDate() + 1); if (d.getUTCDay() !== 0) k++; } return k; };
async function xatYangiQoida() { try { return (await BQ.vaqt('ijro_kechki')); } catch (e) { return false; } }
function ijroKun(h, fish, bugun, Xj, T, Sx, hozir0, yangi) {   // hozir0 — sinovda eski trigger vaqti (18:15); yangi — xat muhlati qoidasi
  const hozir = hozir0 || TS.topHozirIso();
  const navbatda = h.hamma.filter(m => m.navbatda).length;
  const rT = Math.min(h.maqsad || QD_MAQSAD, navbatda), rB = Math.min(rT, h.bajarildi.length);
  const nT = h.nazorat ? h.nazorat.kerak : 0, nB = nT - (h.nazorat ? h.nazorat.qilinmadi : 0);
  // eski: bugun chiqarilgan xatlar — bugun yetkazilganmi; yangi: muhlati bugun tugaydigan xatlar — muhlatigacha yetkazilganmi
  const xs = Xj.filter(x => (yangi ? xatMuhlat(X.xatIso(x.sana)) === bugun : X.xatIso(x.sana) === bugun) && x.holati !== 'Bekor' && Sx[x.no] && qdTeng(Sx[x.no].undiruvchi, fish));
  const xB = xs.filter(x => x.holati === 'Yuborildi' && (yangi ? X.xatIso(x.yetSana || x.sana) <= bugun : X.xatIso(x.yetSana || x.sana) === bugun)).length;
  const ts = T.filter(t => qdTeng(t.kimga, fish) && t.holati !== 'Bekor' && TS.topIso(t.muddat).slice(0, 10) === bugun && TS.topIso(t.muddat) <= hozir && !(yangi && /^xat\|/.test(String(t.kalit || ''))));   // 23.10: xat|… topshirig'i foizga ham kirmaydi (xat — xT/xB da)
  const tB = ts.filter(t => (t.holati === 'Bajarildi' || t.holati === 'Tekshiruvda') && t.kechikdi !== 'Ha').length;
  return { rT, rB, nT, nB, xT: xs.length, xB, tT: ts.length, tB };
}
async function ijroQisqa(fish, h, bugun) {
  const oy = bugun.slice(0, 7);
  const [Xj, T, Q, KL] = await Promise.all([J.xatJurnal(), J.topRows(), ijroQator('06q_Qoidabuzarlik', IJRO_S), ijroQator('06r_Ijro_kun', IJRO_KS)]);
  const Sx = {}; h.hamma.forEach(m => Sx[m.no] = { undiruvchi: fish });
  const bk = ijroKun(h, fish, bugun, Xj, T, Sx, null, await xatYangiQoida());
  const K = KL.filter(r => qdTeng(r.Xodim, fish) && ijroIso(r.Sana).slice(0, 7) === oy)
    .map(r => ({ sana: ijroIso(r.Sana), rT: r.Reja_talab, rB: r.Reja_bajardi, nT: r.Nazorat_talab, nB: r.Nazorat_bajardi, xT: r.Xat_talab, xB: r.Xat_ozkunida, tT: r.Top_talab, tB: r.Top_vaqtida, foiz: r.Foiz }));
  const M = Q.filter(q => q.ID !== '' && qdTeng(q.Xodim, fish) && ijroIso(q.Sana).slice(0, 7) === oy && q.Holati !== 'Uzrli');
  const son = { soni: M.length, ball: M.reduce((a, q) => a + ijroBall(q), 0), soxta: M.filter(q => q.Tur === 'soxta').length, tushuntirishsiz: M.filter(q => !String(q.Tushuntirish || '').trim()).length };
  return { bugun: ijroFoiz(bk, 0), oy: K.length ? ijroFoiz(ijroYig(K), son.soxta) : null, kunlar: K.length, ball: son.ball, soni: son.soni, pog: ijroPog(son.ball), tushuntirish: son.tushuntirishsiz };
}

// ------------------------------------------------------------------ amallar
async function qadamBoshlang([kodSes]) {
  const u = await S.ruxsat(kodSes, 'undiruv');
  const bugun = V.bugun();
  const H = (await qdHisob(u.kod, [u.fish], bugun))[u.fish];
  const d = new Date(bugun + 'T12:00:00Z'); const hk = d.getUTCDay();
  let ijro = null; try { ijro = await ijroQisqa(u.fish, H, bugun); } catch (e) { console.error('ijroQisqa:', e.message); }
  return { ok: true, fish: u.fish, ism: (String(u.fish).trim().split(/\s+/)[1] || u.fish), bugun,
    sana: QD_KUN[hk].charAt(0).toUpperCase() + QD_KUN[hk].slice(1) + ', ' + d.getUTCDate() + '-' + QD_OY[d.getUTCMonth()],
    maqsad: H.maqsad || QD_MAQSAD, sodda: !!H.sodda, ixcham: !!H.ixcham, keyin: H.keyin, son: H.son, navbat: H.navbat, bajarildi: H.bajarildi.map(qdQisqa), qoshimcha: H.qoshimcha.map(qdQisqa),
    savat: H.savat.map(m => ({ no: m.no, fish: m.fish, dokon: m.dokon, xatlar: m.xatlar })),
    kutilmoqda: H.kutilmoqda,
    nazorat: H.nazorat, ijro,
    otkazildi: H.otkaz, kechiktirildi: H.kech, chora: UND_CHORA, natija: UND_NATIJA, huquq: H.huquq, sms: QD_SMS_MATN.as1, smsMatn: QD_SMS_MATN, tel: await qdXodimTel(u.fish) };
}
async function qadamMijoz([kodSes, no]) {
  const u = await S.ruxsat(kodSes, 'undiruv');
  const H = (await qdHisob(u.kod, [u.fish], V.bugun()))[u.fish];
  const m = H.hamma.find(z => z.no === String(no)) || null;
  return { mijoz: m, son: H.son, xabar: m ? '' : String(no) + ' endi portfelingizda emas (yuristga o\'tgan, bekor qilingan yoki qarzi yopilgan).' };
}
async function qadamJamoa([kodSes]) {
  const u = await S.ruxsat(kodSes, 'admin');
  const bugun = V.bugun();
  const XD = (await qdXodimlar()).filter(x => x.undiruvchi);
  const H = await qdHisob(u.kod, XD.map(x => x.fish), bugun, XD);
  return { bugun, maqsad: (await SD.yoniq()) ? SD.MAQSAD : QD_MAQSAD, xodimlar: XD.map(x => { const h = H[x.fish];
    return { fish: x.fish, ism: x.ism, tg: !!x.tg, son: h.son, otkaz: h.otkaz, kech: h.kech.map(k => ({ no: k.no, fish: k.fish, qadam: k.qadam, sabab: k.sabab, vaqt: k.vaqt })),
      bajarildi: h.bajarildi.map(qdQisqa) }; }) };
}
async function qadamNazorat([kodSes]) {
  const u = await S.ruxsat(kodSes, 'undiruv');
  const bugun = V.bugun();
  const Pr = (await P.undPortfel(x => !!x.undiruvchi && qdTeng(x.undiruvchi, u.fish), u.kod)).royxat;
  const Jn = await J.undJurnal();
  const dmy = v => v ? v.split('-').reverse().join('.') : '';
  const L = [];
  Pr.forEach(x => { const n = P.undNazorat(x, bugun); if (!n) return;
    const ox = x.oxirgiXat; let bosqich = '', qoldi = null;
    if (ox) { const nom = ox.qm ? ['', 'Maydon farqi bildirishnomasi', 'Maydon farqi ogohlantirishi', 'Maydon farqi talabnomasi'][ox.bosqich] : ox.shosh ? 'Shoshilinch talabnoma' : ['', '1-xat (eslatma)', '2-xat (ogohlantirish)', 'Talabnoma'][ox.bosqich];
      qoldi = ox.muddat ? kun(bugun, ox.muddat) : null;
      bosqich = (nom || 'Xat') + ' yetkazildi ' + dmy(ox.yet) + (ox.muddat ? ' · to\'lov muddati ' + dmy(ox.muddat) + (qoldi > 0 ? ' · ' + qoldi + ' kun qoldi' : qoldi === 0 ? ' · BUGUN' : ' · muddat o\'tdi') : ''); }
    let yurist = '';
    if (n.tur === 'yurist') yurist = x.yuSorov ? 'Yuristga o\'tkazish so\'rovi direktorda' : x.talabnoma && !x.talabnoma.otgan ? 'Talabnoma muddati ' + x.talabnoma.muddat + ' — keyin yuristga' : 'Yuristga o\'tkazish — «▶ Bugungi ish»da';
    const bb = x.bosqichBosh || '';
    const oldin = Jn.filter(j => j.no === x.no && j.vadaSana && j.sana >= bb && ['', 'Вадада', 'Вадасини бузди', 'Қисман тўлади', 'Кўчирилди'].indexOf(j.vadaNatija) >= 0);
    const asos = oldin.length ? (oldin[oldin.length - 1].vadaSana > bugun ? oldin[oldin.length - 1].vadaSana : bugun) : '';
    const koch = oldin.length === 0 ? { erkin: true } : oldin.length === 1 ? { erkin: false, chek: U.kunQosh(asos, UND_MUHLAT_KUN) } : { tugagan: true };
    L.push({ no: x.no, fish: x.fish, mid: x.mid, dokon: x.dokon, tel: String(x.tel || '').split(',').map(t => t.trim()).filter(Boolean), manzil: x.manzil,
      muddati: x.muddati, qoshimcha: x.qoshimcha, jami: x.jami, farq: x.farq || 0, vada: x.vada, tur: n.tur, kerak: n.kerak, qilindi: n.qilindi, vaqt: n.vaqt,
      bugunAloqa: x.bugunAloqa || [], bugunSms: !!x.bugunSms, smsHol: x.smsHol || null, javobsizKun: x.javobsizKun || 0, bosqich, qoldi, xatMuddat: ox ? ox.muddat : '', yurist, koch,
      esl: n.esl || null, kochdi: !!n.kochdi, aloqa: !!n.aloqa, smsBor: !!n.sms, usul: n.usul || '', keyingi: n.keyingi || 0,
      sms: /^birga\d$/.test(n.kerak) ? (n.kerak === 'birga0' ? 'birga0' : 'birga') : /^(vada|grafik|birga)\d$/.test(n.kerak) ? n.kerak : n.tur === 'xat' ? (qoldi !== null && qoldi < 0 ? 'nazorat2' : 'nazorat') : '' }); });
  const dar = z => z.kerak && !z.qilindi ? (z.kochdi ? -1 : /^(vada|grafik|birga)\d$/.test(z.kerak) ? 0 : 1) : z.kerak ? 2 : 3;   // ↩ yakshanbadan qolgan — boshida
  L.sort((a, b) => (dar(a) - dar(b)) || ((a.qoldi === null ? 999 : a.qoldi) - (b.qoldi === null ? 999 : b.qoldi)) || (b.muddati - a.muddati));
  const K = L.filter(z => z.kerak);
  return { ok: true, bugun, royxat: L, son: { jami: L.length, kerak: K.length, qilindi: K.filter(z => z.qilindi).length, qilinmadi: K.filter(z => !z.qilindi).length },
    smsMatn: QD_SMS_MATN, tel: await qdXodimTel(u.fish), chora: UND_CHORA, natija: UND_NATIJA, muhlatKun: UND_MUHLAT_KUN };
}

// ------------------------------------------------------------------ ⚖ SUD KARTASI va ⚖ YURISTGA YO'LDA (Qadam.gs v2.1: qadamSudKarta, qadamYuristYol)
// Faqat o'qiydi. Kim ko'radi: direktor, yurist — hammasi; undiruvchi — faqat o'z portfeli (qdKim_ / qdKoradi_).
const SK_DAVO_YIL = 3;
async function qdKim(kodSes) {
  const u = await S.ruxsat(kodSes);
  const h = (u.huquq || []).map(z => String(z).trim());
  const o = Object.assign({}, u, { admin: h.indexOf('admin') >= 0, und: h.indexOf('undiruv') >= 0, yur: h.indexOf('yurist') >= 0 });
  if (!o.admin && !o.und && !o.yur) throw new S.Xato('Bu bo\'limga ruxsatingiz yo\'q.');
  return o;
}
const qdKoradi = (u, x) => u.admin || u.yur || qdTeng(x.undiruvchi, u.fish);
// ustunA_oxiri_ — A ustunidagi oxirgi to'ldirilgan qatorgacha (eski kod getRange(2,1,l-1,…) shunday o'qiydi)
function aOxiri(rows) { let m = 0; rows.forEach(({ n, x }) => { if (x[0] !== null && x[0] !== undefined && x[0] !== '') m = n; }); return rows.filter(z => z.n <= m); }
// eski: v instanceof Date → sana; 'yyyy-MM-dd…' matn → shu; boshqasi → ''
const skIso = v => typeof v === 'number' ? V.iso(v) : (/^\d{4}-\d{2}-\d{2}/.test(String(v || '')) ? String(v).slice(0, 10) : '');
const yilQosh = (iso, n) => { const p = iso.split('-'); return new Date(Date.UTC(+p[0] + n, +p[1] - 1, +p[2], 12)).toISOString().slice(0, 10); };
const skDmy = v => v ? String(v).slice(0, 10).split('-').reverse().join('.') : '';

async function qadamSudKarta([kodSes, no]) {
  const u = await qdKim(kodSes); const bugun = V.bugun();
  no = String(no || '').trim();
  const SH = await U.undShartnomalar();
  const x = SH.find(z => z.no === no); if (!x) throw new S.Xato('Shartnoma topilmadi: ' + no);
  if (!qdKoradi(u, x)) throw new S.Xato('Bu shartnoma sizning portfelingizda emas.');
  const [R3, R2, Tall, RJ, HJ, XJ, UJall, YI, TR0, Z, Pf, XSL] = await Promise.all([V.qatorlar('03_Sotuv_shartnomalar'), V.qatorlar('02_Mijozlar'), U.undTolovlar(),
    V.qatorlar('03b_Tolov_jadvali'), J.hujjatJurnal(), J.xatJurnal(), J.undJurnal(), J.yuIshlar(), J.topRows(), X.xatZanjir(u.kod),
    P.undPortfel(q => q.no === no, u.kod).catch(() => null), P.xatShartnomalar(bugun)]);
  // --- shartnoma (03)
  const r = (aOxiri(R3).find(({ x: z }) => s(z[0]).trim() === no) || { x: [] }).x;
  const nm = v => Number(v) || 0;
  const sh = { sana: skIso(r[2]), turi: s(r[3] || ''), holati: s(r[13] || ''), notarial: skIso(r[15]), qmSana: skIso(r[16]), maydon: nm(r[6]), real: nm(r[21]),
    farq: nm(r[23]), qiymat: nm(r[22]), qoshQiymat: nm(r[24]), umumiy: nm(r[25]), tolangan: nm(r[27]), oylik: nm(r[26]), muddatOy: nm(r[11]) };
  // --- mijoz (02)
  const m2r = aOxiri(R2).find(({ x: z }) => s(z[0]) === x.mid);
  const m2 = m2r ? m2r.x.map(v => v == null ? '' : v) : [];
  const j14 = s(m2[11] || '').trim(), pMud = skIso(m2[10]);
  const mijoz = { fish: s(m2[2] || x.fish), pasport: s(m2[6] || '').trim(), pMuddat: pMud, pOtgan: !!(pMud && pMud < bugun), jshshir: /^\d{14}$/.test(j14) ? j14 : '', jshXato: !!j14 && !/^\d{14}$/.test(j14),
    tel: [m2[4], m2[5]].filter(Boolean).map(String).join(', '), manzil: m2.length ? U.mijozManzil(m2) : x.manzil || '', ota: x.ota !== false };
  // --- to'lovlar va jadval (da'vo muddati)
  const T = Tall.filter(t => t.no === no && t.summa > 0).sort((a, b) => a.sana < b.sana ? -1 : 1);
  const ox = T.length ? T[T.length - 1] : null;
  const Jd = aOxiri(RJ).filter(({ x: z }) => s(z[1]).trim() === no).map(({ x: z }) => ({ sana: skIso(z[3]), summa: Number(z[4]) || 0 })).filter(z => z.sana && z.summa > 0).sort((a, b) => a.sana < b.sana ? -1 : 1);
  const chek = yilQosh(bugun, -SK_DAVO_YIL);
  let cum = 0, qol = sh.tolangan; const B = [];   // asosiy qarz bo'laklari (shartnoma qiymatigacha), to'lovlar eskisidan yopiladi
  Jd.forEach(z => { if (cum >= sh.qiymat && sh.qiymat > 0) return; const a = sh.qiymat > 0 ? Math.min(z.summa, sh.qiymat - cum) : z.summa; cum += a;
    const yop = Math.min(a, Math.max(0, qol)); qol -= a; if (a - yop > 0.5) B.push({ sana: z.sana, summa: Math.round(a - yop) }); });
  if (!Jd.length && x.muddati > 0 && x.kechikkan > 0) B.push({ sana: U.kunQosh(bugun, -x.kechikkan), summa: Math.round(x.muddati), taxmin: true });
  let otgan = 0, ichida = 0, kelmagan = 0, keyingi = '';
  B.forEach(b => { if (b.sana > bugun) { kelmagan += b.summa; return; }
    const bosh = ox && ox.sana >= b.sana ? ox.sana : b.sana; const tug = yilQosh(bosh, SK_DAVO_YIL); b.bosh = bosh; b.tug = tug;
    if (bosh <= chek) otgan += b.summa; else { ichida += b.summa; if (!keyingi || tug < keyingi) keyingi = tug; } });
  const davo = { jadval: Jd.length ? { bosh: Jd[0].sana, oxir: Jd[Jd.length - 1].sana, soni: Jd.length } : null, taxmin: !Jd.length,
    tolov: { soni: T.length, jami: T.reduce((a, t) => a + t.summa, 0), birinchi: T.length ? T[0].sana : '', oxirgi: ox ? { sana: ox.sana, summa: ox.summa, shakl: ox.shakl, kun: kun(ox.sana, bugun), tug: yilQosh(ox.sana, SK_DAVO_YIL) } : null },
    otgan: Math.round(otgan), ichida: Math.round(ichida), kelmagan: Math.round(kelmagan), keyingiTugash: keyingi, kechikkan: x.kechikkan, davoKun: x.davoKun,
    boklar: B.filter(b => b.sana <= bugun).slice(0, 24).map(b => ({ sana: b.sana, summa: b.summa, tug: b.tug, otgan: b.bosh <= chek })) };
  // --- hujjatlar (06d) va xatlar (06e)
  const HF = HJ.filter(h => h.holati === 'Faol');
  const H = HF.filter(h => h.no === no);
  const HN = {}; H.forEach(h => HN[h.nom] = h);
  const hf = t => H.filter(h => h.turi === t).map(h => ({ id: h.id, y: (h.sana || h.vaqt.slice(0, 10)) + (h.izoh ? ' · ' + String(h.izoh).slice(0, 60) : '') }));
  const xat = XJ.filter(h => h.no === no && h.holati !== 'Bekor').map(h => { const isb = HN[h.isbot] || HN[h.skan];
    return { raqam: h.raqam, nom: qdXatNom(h), qm: /^QM_/.test(String(h.shablon || '')), bosqich: Number(h.bosqich) || 0, sana: h.sana, holati: h.holati,
      yet: h.yetSana || '', usul: h.usul || '', pochta: h.pochta || '', muddat: h.muddat || '', otdi: !!(h.muddat && X.xatIso(h.muddat) < bugun), shosh: /Shoshilinch/i.test(String(h.izoh || '')),
      isbot: isb ? { id: isb.id } : null, pdf: !!h.pdf }; });
  const tal = xat.filter(h => !h.qm && h.bosqich === 3 && h.holati === 'Yuborildi').pop();
  const talQ = xat.filter(h => h.qm && h.bosqich === 3 && h.holati === 'Yuborildi').pop();
  const tashR = H.filter(h => h.turi === 'BOSHQA' && /ТАШРИФ/.test(h.izoh || '')).length;
  const hujjat = [
    { k: 'SHARTNOMA', y: 'Imzolangan shartnoma skani', ok: H.some(h => h.turi === 'SHARTNOMA'), f: hf('SHARTNOMA'), muhim: 1 },
    { k: 'NOTARIAL', y: 'Notarial oldi-sotdi', ok: !!sh.notarial || H.some(h => h.turi === 'NOTARIAL'), izoh: sh.notarial ? skDmy(sh.notarial) : '', f: hf('NOTARIAL') },
    { k: 'PASPORT', y: 'Pasport nusxasi', ok: H.some(h => h.turi === 'PASPORT'), f: hf('PASPORT') },
    { k: 'JSHSHIR', y: 'JSHSHIR (14 raqam)', ok: !!mijoz.jshshir, izoh: mijoz.jshshir || (mijoz.jshXato ? 'bazada noto\'g\'ri yozilgan' : 'yo\'q'), muhim: 1 },
    { k: 'QK', y: 'Qo\'shimcha kelishuv / dalolatnoma', ok: H.some(h => h.turi === 'QOSHIMCHA_KELISHUV' || h.turi === 'DALOLATNOMA'), f: hf('QOSHIMCHA_KELISHUV').concat(hf('DALOLATNOMA')), ixt: !(x.qoshimcha >= 1000) },
    { k: 'TAL', y: 'Talabnoma (isboti bilan)', ok: !!(tal && tal.isbot), izoh: tal ? tal.raqam + ' · ' + (tal.usul || '') + (tal.pochta ? ' № ' + tal.pochta : '') + ' · muddati ' + tal.muddat + (tal.otdi ? ' (o\'tgan)' : ' (hali o\'tmagan)') : 'yuborilmagan', muhim: 1 },
    { k: 'TALQ', y: 'Qo\'shimcha maydon talabnomasi', ok: !!(talQ && talQ.isbot), izoh: talQ ? talQ.raqam + ' · muddati ' + talQ.muddat : 'yuborilmagan', ixt: !(x.qoshimcha >= 1000) },
    { k: 'YOZ', y: 'SMS / Telegram skrinshotlari', ok: H.some(h => h.turi === 'YOZISHMA'), izoh: H.filter(h => h.turi === 'YOZISHMA').length + ' ta', f: hf('YOZISHMA').slice(-3), ixt: 1 },
    { k: 'TASH', y: 'Uyiga borilgan rasmlar', ok: tashR > 0, izoh: tashR + ' ta', ixt: 1 } ];
  // --- choralar (06). Va'da natijasi to'lovlarga qarab (eski tizim undVadaYangila_ bilan jadvalga yozib qo'yadigan qiymat)
  const UJ = UJall.filter(j => j.no === no); UJ.forEach(j => { j.vadaNatija = P.vadaNatija(j, T, bugun); });
  const sn = c => UJ.filter(j => j.chora === c).length;
  const chora = { tel: sn('Телефон'), telOk: UJ.filter(j => j.chora === 'Телефон' && j.natija === 'Боғланилди').length, tash: sn('Ташриф (манзилига бориб)'), sms: sn('СМС/Телеграм'), ofis: sn('Офисда суҳбат'),
    xat: sn('Ёзма огоҳлантириш'), vada: UJ.filter(j => j.vadaSana).length, buzilgan: UJ.filter(j => j.vadaNatija === 'Вадасини бузди').length, rad: UJ.filter(j => j.natija === 'Тўлашдан бош тортди').length,
    oxirgi: UJ.length ? { sana: UJ[UJ.length - 1].sana, chora: UJ[UJ.length - 1].chora, mazmun: String(UJ[UJ.length - 1].mazmun || '').slice(0, 120) } : null };
  // --- U4 mezoni va so'rov
  const mez = P.yuMezon(x, XJ, UJall, HF, bugun, Z);
  const yi = YI.filter(i => i.no === no && i.holati !== 'Rad etildi').pop() || null;
  const TR = TR0.map(J.topKor);
  const ob = TR.filter(t => /^olib\|/.test(String(t.kalit || '')) && t.no === no).pop() || null;
  const talT = TR.filter(t => /^talab\|/.test(String(t.kalit || '')) && String(t.kalit).split('|')[1] === no).pop() || null;
  if (talT) { const h = TS.topTalabHolat(talT, XJ); const fid = nom => { const z = HJ.find(y => y.nom === nom); return z ? z.id : ''; };   // topTalabBelgi_
    ['as', 'qm'].forEach(k => { if (h[k] && h[k].isbot) h[k].hujjatId = fid(h[k].isbot); }); talT.talab = h; }
  const hjT = {}; TR.filter(t => /^(hj|skanq|skanu|skanz|yutop)\|/.test(String(t.kalit || '')) && String(t.kalit).split('|')[1] === no && (t.holati === 'Jarayonda' || t.holati === 'Tekshiruvda'))
    .forEach(t => { const k = { SHARTNOMA: 'SHARTNOMA', PASPORT: 'PASPORT', NOTARIAL: 'NOTARIAL', QOSHIMCHA_KELISHUV: 'QK', YOZISHMA: 'YOZ', JSHSHIR: 'JSHSHIR' }[TS.topHjTur(t)];
      if (k) hjT[k] = { id: t.id, kimga: t.kimga, muddat: t.muddat, holati: t.holati, kechikkan: t.kechikkan }; });
  const IY = YI.filter(i => i.no === no);
  const radlar = IY.filter(i => i.holati === 'Rad etildi').map(i => ({ vaqt: i.sorovVaqt, und: i.undiruvchi, sorov: i.sorovSabab, sabab: i.izoh || '—' }));
  const yuristda = IY.some(i => i.holati !== 'Rad etildi');
  const xavfL = (() => { const z = Pf && Pf.royxat[0]; return z ? (z.xavf || []) : []; })();
  const xsQ = XSL.find(z => z.no === no) || {};
  // yuTalabBor_: isbotli talabnoma (tekshiruvdagisi hisoblanmaydi) yoki «Ogohlantirish xati» turidagi talabnoma skani
  const talabBor = XJ.some(h => h.no === no && h.holati === 'Yuborildi' && Number(h.bosqich) === 3 && !/^Kutilmoqda/.test(String(h.tek || '')))
    || H.some(h => h.no === no && h.turi === 'OGOHLANTIRISH' && /талаб|talab/i.test(String(h.izoh || '') + ' ' + String(h.nom || '')));
  // --- xulosa
  const Zx = []; const k = m => Zx.push({ t: 'k', m }), w = m => Zx.push({ t: 'x', m }), inf = m => Zx.push({ t: 'i', m });
  const pul = qdPul, dmy = skDmy;
  if (x.sekin) w('🐢 Sekin to\'lovchi: to\'lov jadvali ' + dmy(x.sekin.jadval) + ' da tugagan, oxirgi 12 oyda ' + pul(x.sekin.s12) + ' so\'m to\'lagan — shu sur\'atda qarz '
    + (x.sekin.oy >= 120 ? Math.round(x.sekin.oy / 12) + ' yilda' : x.sekin.oy + ' oyda') + ' yopiladi. Yo\'l: shartnomani qayta tuzish (mijozni direktor huzuriga olib kelish). 90 kunlik «yaqinda to\'lagan» himoyasi unga ishlamaydi.');
  if (davo.otgan > 0) w('Asosiy qarzning ' + pul(davo.otgan) + ' so\'mi bo\'yicha 3 yillik da\'vo muddati o\'tgan' + (ox ? ' (oxirgi to\'lov ' + dmy(ox.sana) + ' ham hisobga olingan)' : '') + '. Mijoz sudda arz qilsa (FK 153), bu qism rad etilishi mumkin. Yo\'l: shartnomani qayta tuzish — yangi shartnoma qarzni tan olish bo\'ladi (FK 157).');
  if (davo.ichida > 0) k('Asosiy qarzning ' + pul(davo.ichida) + ' so\'mi 3 yil ichida — eng yaqin tugash ' + dmy(davo.keyingiTugash) + '.');
  if (ox) { const t = kun(ox.sana, bugun), him = P.yuHimoya(x, t);
    if (him) w('Mijoz oxirgi 90 kunda ' + pul(him.s90) + ' so\'m to\'lagan — jadvalning 70 % i (' + pul(him.kerak) + ') bajarilgan: yuristga hali erta (oxirgi to\'lov ' + dmy(ox.sana) + ').');
    else if (t <= 90 && !x.sekin) inf('Oxirgi to\'lov ' + t + ' kun oldin (' + dmy(ox.sana) + ', ' + pul(ox.summa) + ' so\'m) — qarz tan olingan; lekin 90 kunda jadvalning 70 % i to\'lanmagan (' + pul((ox.s90 != null ? ox.s90 : (x.oxirgiTolov || {}).s90) || 0) + ' so\'m), himoya yo\'q.');
    else if (t <= 90) inf('Oxirgi to\'lov ' + t + ' kun oldin (' + dmy(ox.sana) + ', ' + pul(ox.summa) + ' so\'m) — qarz tan olingan; lekin sur\'at juda sekin.');
    else if (t < 365 * SK_DAVO_YIL) k('Oxirgi to\'lov ' + dmy(ox.sana) + ' — qarz tan olingan (FK 157); muddat ' + dmy(yilQosh(ox.sana, SK_DAVO_YIL)) + ' gacha.'); }
  else if (sh.tolangan <= 0) w('Mijoz birorta ham to\'lov qilmagan.');
  if (xavfL.length) w('🔥 Undirish imkoni kam: ' + xavfL.join('; ') + '.');
  radlar.forEach(z => inf('Oldingi so\'rov rad etilgan' + (z.vaqt ? ' (' + z.vaqt + ', ' + (z.und || '') + ')' : '') + ': «' + z.sabab + '»'));
  if (!hujjat[0].ok) w('Imzolangan shartnoma skani yo\'q — sud uchun asosiy hujjat yetishmaydi.'); else k('Imzolangan shartnoma skani bor.');
  if (sh.notarial) k('Notarial oldi-sotdi: ' + dmy(sh.notarial) + '.'); else inf('Notarial oldi-sotdi qilinmagan.');
  if (!mijoz.jshshir) w('JSHSHIR ' + (mijoz.jshXato ? 'bazada noto\'g\'ri' : 'yo\'q') + ' — da\'vo arizasida javobgar ma\'lumoti to\'liq emas.');
  if (mijoz.pOtgan) w('Pasport muddati o\'tgan (' + dmy(mijoz.pMuddat) + ') — yangi pasport ma\'lumoti kerak.');
  if (tal && tal.isbot && tal.otdi) k('Talabnoma ' + tal.raqam + ' isboti bilan yetkazilgan' + (tal.pochta ? ' (pochta № ' + tal.pochta + ')' : '') + ', to\'lov muddati ' + tal.muddat + ' da o\'tgan.');
  else if (tal && tal.isbot && !tal.otdi) inf('Talabnoma ' + tal.raqam + ' isboti bilan yetkazilgan' + (tal.pochta ? ' (pochta № ' + tal.pochta + ')' : '') + ', to\'lov muddati ' + tal.muddat + ' hali o\'tmagan — direktor yuristga to\'g\'ridan-to\'g\'ri o\'tkaza oladi, muddat kutilmaydi.');
  else if (tal && !tal.otdi) w('Talabnomadagi to\'lov muddati (' + tal.muddat + ') hali o\'tmagan.');
  else if (!tal) w('Asosiy qarz bo\'yicha talabnoma yuborilmagan.');
  xat.filter(h => h.holati !== 'Yuborildi').forEach(h => w('Xat ' + h.raqam + ' (' + h.nom + ') hali yetkazilmagan.'));
  xat.filter(h => h.holati === 'Yuborildi' && !h.isbot).forEach(h => w('Xat ' + h.raqam + ' yetkazilgan deb belgilangan, lekin isbot fayli topilmadi.'));
  if (!chora.tel && !chora.tash && !chora.sms && !chora.ofis) w('Jurnalda qo\'ng\'iroq, uyiga borish yoki SMS yo\'q — undirish choralari ko\'rilmagan.');
  if (chora.buzilgan) k('Mijoz ' + chora.buzilgan + ' marta va\'da berib bajarmagan (jurnalda).');
  if (chora.rad) k('Mijoz ' + chora.rad + ' marta to\'lashdan bosh tortgan (jurnalda).');
  if (/kredit/i.test(sh.holati)) inf('Shartnoma holati «' + sh.holati + '» — yurist alohida ko\'rib chiqsin.');
  if (x.qoshimcha >= 1000 && !xsQ.qm) inf('Qo\'shimcha maydon uchun hisob ' + pul(x.qoshimcha) + ' so\'m (haqiqiy maydon ' + sh.real + ' m², shartnomada ' + sh.maydon + ' m², farq ' + sh.farq + ' m²) — hozir talab qilinmaydi: '
    + (xsQ.qmSabab ? String(xsQ.qmSabab).replace(/\.$/, '') : 'xat shabloni yo\'q') + '. Sudga asosiy qarz bilan boriladi.');
  else if (x.qoshimcha >= 1000) inf('Qo\'shimcha maydon uchun qarz ' + pul(x.qoshimcha) + ' so\'m — alohida talab: haqiqiy maydon ' + sh.real + ' m², shartnomada ' + sh.maydon + ' m² (farq ' + sh.farq + ' m²)' + (talQ ? ', talabnoma ' + talQ.raqam : xat.some(h => h.qm && h.holati === 'Yuborildi') ? ', maydon farqi xati yetkazilgan' : ', maydon farqi xati yuborilmagan') + '.');
  return { ok: true, no, fish: x.fish, dokon: x.dokon, und: x.undiruvchi, bugun, sh, mijoz,
    qarz: { asosiy: x.asosiy, muddati: x.muddati, qoshimcha: x.qoshimcha, jami: x.jami, tolangan: sh.tolangan, umumiy: sh.umumiy },
    davo, hujjat, xat, chora, mezon: mez, sorov: yi ? { holati: yi.holati, sabab: yi.sorovSabab, vaqt: yi.sorovVaqt, und: yi.undiruvchi } : null, xulosa: Zx,
    mid: x.mid, sekin: x.sekin || null, admin: !!u.admin, olib: ob ? { id: ob.id, holati: ob.holati, muddat: ob.muddat, kimga: ob.kimga, dalil: ob.dalil || '', yopildi: ob.yopildi || '' } : null,
    xavf: xavfL, radlar, hjTop: hjT, qmMumkin: !!xsQ.qm, qmSabab: xsQ.qmSabab || '',
    talab: talT ? { id: talT.id, holati: talT.holati, kimga: talT.kimga, muddat: talT.muddat, kechikkan: !!talT.kechikkan, dalil: talT.dalil || '', yopildi: talT.yopildi || '', qm: String(talT.kalit).split('|')[2] === 'qm', x: talT.talab || null } : null,
    yuOtkaz: { mumkin: !!u.admin && !yuristda && hujjat[0].ok && talabBor, yuristda, skan: hujjat[0].ok, talab: talabBor, sorov: !!yi && yi.holati === 'Tasdiq kutilmoqda' } };
}

// ⚖ yuristga yo'lda: yo'li yuristga olib boradigan mijozlar — nima tayyor, nima yetishmaydi (yuMezon bilan bir xil)
async function qadamYuristYol([kodSes]) {
  const u = await qdKim(kodSes); const bugun = V.bugun();
  const hamma = u.admin || !u.und;
  const mos = x => hamma ? true : qdTeng(x.undiruvchi, u.fish);
  const YQ = require('./yurist').Q;
  const [Pf, XJ, UJ, HJ, Z, I, SH] = await Promise.all([P.undPortfel(mos, u.kod), J.xatJurnal(), J.undJurnal(), J.hujjatJurnal(), X.xatZanjir(u.kod), J.yuIshlar(), U.undShartnomalar()]);
  const H = HJ.filter(h => h.holati === 'Faol');
  const joriy = h => /^QM_/.test(String(h.shablon || '')) || X.xatJoriy(h, Z);
  const XJn = {}, UJn = {}; XJ.forEach(h => (XJn[h.no] = XJn[h.no] || []).push(h)); UJ.forEach(j => (UJn[j.no] = UJn[j.no] || []).push(j));
  const dmy = v => v ? X.xatIso(v).split('-').reverse().join('.') : '';
  const L = [];
  Pf.royxat.forEach(x => {
    const M = x.muddati > X.XAT_MIN_QARZ, Q = x.qoshimcha > X.XAT_MIN_QARZ;
    if (!(M || Q) || (x.tolovSoni === 0 && x.boshOtgan)) return;                       // qarz yo'q yoki bekor qilish yo'lida
    const Xm = XJn[x.no] || [], my = UJn[x.no] || [];
    const yub = Xm.filter(h => h.holati === 'Yuborildi' && joriy(h));
    const xt = (sr, b) => yub.filter(h => X.xatSeriya(h.shablon) === sr && h.bosqich === b).pop();
    const tAS = xt('AS', 3), tQM = xt('QM', 3);
    if (!(x.yuSorov || (M && (x.davoOtgan || x.davoShosh || tAS)) || (Q && tQM))) return;
    const m = P.yuMezon(x, Xm, my, H, bugun, Z);
    const sr = (M && (tAS || !tQM)) ? 'AS' : 'QM', t3 = sr === 'AS' ? tAS : tQM;
    const shosh = (sr === 'AS' && !!tAS && /Shoshilinch/i.test(String(tAS.izoh || ''))) || ((Number(x.muddati) || 0) > 0 && (Number(x.davoKun != null ? x.davoKun : x.kechikkan) || 0) >= P.UND_DAVO_KUN - P.UND_DAVO_OGOH);
    const ch = [{ y: 'Shartnoma skani', ok: !!x.skan }];
    if (!shosh) { const a = xt(sr, 1), b = xt(sr, 2); ch.push({ y: sr === 'QM' ? 'Bildirishnoma' : '1-xat', ok: !!a, s: a ? dmy(a.yetSana || a.sana) : '' }, { y: '2-xat', ok: !!b, s: b ? dmy(b.yetSana || b.sana) : '' }); }
    ch.push({ y: shosh ? 'Shoshilinch talabnoma' : 'Talabnoma', ok: !!t3, s: t3 ? dmy(t3.yetSana || t3.sana) : '' });
    if (t3) ch.push({ y: 'Talabnoma muddati o\'tdi', ok: bugun > X.xatIso(t3.muddat), s: t3.muddat });
    if (!shosh) [['Телефон', 'Telefon'], ['СМС/Телеграм', 'SMS'], ['Ташриф (манзилига бориб)', 'Uyiga borildi']].forEach(c => ch.push({ y: c[1], ok: my.some(j => j.chora === c[0]) }));
    const rad = I.filter(i => i.no === x.no && i.holati === 'Rad etildi').pop();
    L.push({ no: x.no, fish: x.fish, mid: x.mid, dokon: x.dokon, und: x.undiruvchi, muddati: x.muddati, qoshimcha: x.qoshimcha, jami: x.jami, kechikkan: x.kechikkan,
      davoOtgan: !!x.davoOtgan, davoQolgan: x.davoQolgan, shosh, holat: x.yuSorov ? 'sorov' : m.ok ? 'tayyor' : 'yetishmaydi', yet: m.yetishmaydi, kun: m.kun, ch,
      rad: rad ? (rad.izoh || rad.yopishSabab || 'oldingi so\'rov rad etilgan') : '' });
  });
  // allaqachon yuristda (undPortfel ularni ko'rsatmaydi)
  const SM = {}; SH.forEach(x => SM[x.no] = x);
  I.filter(i => YQ.YU_FAOL.indexOf(i.holati) >= 0 && SM[i.no] && mos(SM[i.no])).forEach(i => { const x = SM[i.no];
    L.push({ no: i.no, fish: x.fish, mid: x.mid, dokon: x.dokon, und: x.undiruvchi, muddati: x.muddati, qoshimcha: x.qoshimcha, jami: x.jami, kechikkan: x.kechikkan,
      holat: 'yuristda', bosqich: (YQ.yuTrek(i).bosqich[i.bosqich] || i.holati) + (i.bosqichSana ? ' · ' + i.bosqichSana.split('-').reverse().join('.') : ''), ishHolati: i.holati, ch: [], yet: [] }); });
  const tar = { tayyor: 0, yetishmaydi: 1, sorov: 2, yuristda: 3 };
  L.sort((a, b) => (tar[a.holat] - tar[b.holat]) || ((b.davoOtgan ? 1 : 0) - (a.davoOtgan ? 1 : 0)) || ((b.kechikkan || 0) - (a.kechikkan || 0)));
  const son = { tayyor: 0, yetishmaydi: 0, sorov: 0, yuristda: 0, davoOtgan: 0 };
  L.forEach(z => { son[z.holat]++; if (z.davoOtgan && z.holat !== 'yuristda') son.davoOtgan++; });
  return { ok: true, bugun, hamma, royxat: L, son, undiruvchilar: hamma ? [...new Set(L.map(z => z.und).filter(Boolean))].sort() : [] };
}

// ------------------------------------------------------------------ 📜 TARIX · 📎 FAYL · ✈ TELEFON · talab holati (Qadam.gs v2.1)
const QD_CHORA_LAT = { 'Телефон': 'Telefon', 'Ташриф (манзилига бориб)': 'Uyiga borildi', 'Офисда суҳбат': 'Ofisda suhbat', 'СМС/Телеграм': 'SMS / Telegram', 'Ёзма огоҳлантириш': 'Yozma ogohlantirish' };
const QD_CHORA_IKON = { 'Телефон': '📞', 'Ташриф (манзилига бориб)': '🏠', 'Офисда суҳбат': '🏢', 'СМС/Телеграм': '💬', 'Ёзма огоҳлантириш': '✉' };
const QD_VADA_LAT = { 'Вадада': 'kutilmoqda', 'Тўлади': 'to\'ladi', 'Вадасини бузди': 'bajarmadi', 'Қисман тўлади': 'qisman to\'ladi', 'Кўчирилди': 'yangi sana bilan almashtirildi' };
async function qdShartnoma(u, no) {
  const x = (await U.undShartnomalar()).find(z => z.no === no); if (!x) throw new S.Xato('Shartnoma topilmadi: ' + no);
  if (!qdKoradi(u, x)) throw new S.Xato('Bu shartnoma sizning portfelingizda emas.');
  return x;
}
// 📜 bitta shartnoma bo'yicha qilingan hamma ish — bitta lentada (yangisi tepada)
async function qadamTarix([kodSes, no]) {
  const u = await qdKim(kodSes);
  no = String(no || '').trim();
  const x = await qdShartnoma(u, no);
  const [HJ, R5, XJ, UJall, Tall, R6n, TR, YI, R6f] = await Promise.all([J.hujjatJurnal(), V.qatorlar('05_Tolovlar'), J.xatJurnal(), J.undJurnal(), U.undTolovlar(),
    V.qatorlar('06n_Qadam_kun'), J.topRows(), J.yuIshlar(), V.qatorlar('06f_Yurist_tarix')]);
  const isoX = v => typeof v === 'number' ? V.iso(v) : X.xatIso(String(v || '').slice(0, 10));
  const soat = v => typeof v === 'number' ? soatDaq(v) : ((String(v || '').match(/\b(\d{2}:\d{2})/) || [])[1] || '');
  const dmy = v => v ? String(v).split('-').reverse().join('.') : '';
  const E = []; const ishl = {};
  const H = HJ.filter(h => h.no === no);
  const HN = {}; H.forEach(h => { if (h.holati === 'Faol') HN[h.nom] = h; });
  const HT = {}; require('./hujjat').HUJJAT_TURLARI.forEach(t => HT[t[0]] = t[1]);
  const fh = (nom, y) => { const h = HN[nom]; if (!h) return []; ishl[h.id] = 1; return [{ t: 'hujjat', id: h.id, y }]; };
  // shartnoma
  if (x.sana) E.push({ s: x.sana, v: '', t: 'shartnoma', i: '📝', h: 'Shartnoma tuzildi', m: 'Do\'kon ' + x.dokon });
  // to'lovlar (undTolovlar_: A to'ldirilgan va B sana)
  aOxiri(R5).filter(({ x: r }) => r[0] && typeof r[1] === 'number' && s(r[2] || '') === no)
    .forEach(({ x: r }) => E.push({ s: V.iso(r[1]), v: '', t: 'tolov', i: '💵', h: 'To\'lov: ' + qdPul(Number(r[3]) || 0) + ' so\'m', m: s(r[4] || ''), r: 'g' }));
  // xatlar: chiqarildi → yetkazildi (isbot) / bekor
  const xr = {};
  XJ.filter(h => h.no === no).forEach(h => { xr[h.raqam] = 1; const nom = qdXatNom(h), sh = /Shoshilinch/i.test(String(h.izoh || ''));
    E.push({ s: X.xatIso(h.sana), v: soat(h.vaqt), t: 'xat', i: '✉', h: (sh ? 'Shoshilinch ' + nom.toLowerCase() : nom) + ' chiqarildi — ' + h.raqam,
      m: (h.muddat ? 'Mijozga to\'lov muddati: ' + h.muddat : '') + (h.holati === 'Bekor' ? ' · ✕ BEKOR QILINGAN' + (h.izoh && !sh ? ' — ' + h.izoh : '') : h.holati === 'Tayyorlandi' ? ' · hali yetkazilmagan' : ''),
      k: h.kim, r: h.holati === 'Bekor' ? 'x' : '', f: h.pdf ? [{ t: 'xat', id: h.raqam, y: 'Xat' }] : [] });
    if (h.holati === 'Yuborildi') E.push({ s: X.xatIso(h.yetSana || h.sana), v: '', t: 'xat', i: '✅', h: nom + ' mijozga yetkazildi — ' + h.raqam,
      m: (h.usul || '') + (h.pochta ? ' · pochta № ' + h.pochta : ''), r: 'g', f: fh(h.isbot || h.skan, 'Isbot'), tg: /^pochta$/i.test(String(h.usul || '').trim()) ? h.raqam : '' }); });
  // undiruv jurnali: qo'ng'iroq, SMS, tashrif, ofis, va'da (va'da natijasi to'lovlarga qarab — undVadaYangila_ yozadigan qiymat)
  UJall.filter(j => j.no === no).forEach(j => {
    j.vadaNatija = P.vadaNatija(j, Tall, V.bugun());
    if (j.chora === 'Ёзма огоҳлантириш' && xr[j.hujjat]) return;
    const sms = j.chora === 'СМС/Телеграм', ketmadi = sms && /^SMS yuborilmadi/i.test(j.mazmun), tgX = sms && /^Telegramda yuborildi/.test(j.mazmun);
    const gp = /📍\s*(-?\d{1,3}\.\d+),(-?\d{1,3}\.\d+)/.exec(String(j.izoh || ''));
    const nt = j.chora === 'Ёзма огоҳлантириш' ? '' : sms ? (ketmadi ? 'SMS ketmadi' : j.natija === 'Боғланилди' ? 'javob berdi' : j.natija === 'Тўлашдан бош тортди' ? 'to\'lamasligini yozdi' : 'javob yo\'q')
      : j.natija === 'Боғланилди' ? 'bog\'lanildi' : j.natija === 'Боғланиб бўлмади' ? 'bog\'lanib bo\'lmadi' : j.natija === 'Тўлашдан бош тортди' ? 'to\'lashdan bosh tortdi' : j.natija;
    E.push({ s: j.sana, v: j.vaqt === '00:00' ? '' : j.vaqt, t: sms ? 'sms' : 'aloqa', i: tgX ? '✈' : QD_CHORA_IKON[j.chora] || '•', h: tgX ? 'Telegram — xat PDF yuborildi' : (QD_CHORA_LAT[j.chora] || j.chora) + (nt ? ' — ' + nt : ''), m: j.mazmun,
      va: j.vadaSana ? 'Va\'da: ' + dmy(j.vadaSana) + ' gacha ' + qdPul(j.vadaSumma) + ' so\'m — ' + (QD_VADA_LAT[j.vadaNatija] || j.vadaNatija || 'kutilmoqda') : '',
      iz: j.izoh, k: j.kim, r: tgX ? '' : ketmadi || j.natija === 'Тўлашдан бош тортди' ? 'r' : j.natija === 'Боғланиб бўлмади' ? 'o' : j.natija === 'Боғланилди' ? 'g' : '',
      g: gp ? gp[1] + ',' + gp[2] : '', f: j.hujjat && HN[j.hujjat] ? fh(j.hujjat, sms ? 'Skrinshot' : j.chora === 'Ташриф (манзилига бориб)' ? 'Rasm' : 'Hujjat') : [] }); });
  // bugungi ish jurnali: o'tkazildi / kechiktirildi (sababi bilan)
  aOxiri(R6n).filter(({ x: r }) => s(r[2] || '').trim() === no && typeof r[0] === 'number')
    .forEach(({ x: r }) => { const kt = s(r[4]) === QD_KUTISH;   // v2.2
      E.push({ s: V.iso(r[0]), v: soat(r[8]), t: 'qadam', i: kt ? '⏸️' : '⏭', h: kt ? 'Bugungi ish: kutishga qo\'yildi' + (typeof r[9] === 'number' ? ' — ' + qdDmy(V.iso(r[9])) + ' gacha' : '') : 'Bugungi ish: ' + s(r[4] || '').toLowerCase(),
        m: s(r[5] || '') + (kt && r[6] ? ' · ' + s(r[6]) : ''), k: s(r[1] || ''), r: 'o' }); });
  // topshiriqlar
  TR.filter(t => t.no === no && (u.admin || t.qoida !== 'tekshir')).forEach(t => E.push({ s: isoX(t.yaratildi.split(' ')[0].split('.').reverse().join('-')), v: soat(t.yaratildi), t: 'top', i: '📌',
    h: 'Topshiriq: ' + t.sarlavha, m: '→ ' + t.kimga + ' · ' + t.holati + (t.dalil ? ' · ' + t.dalil : ''), k: t.kimBerdi }));
  // yurist: so'rov, tasdiq, bosqichlar
  const YQ = require('./yurist').Q;
  YI.filter(i => i.no === no).forEach(i => { if (i.sorovVaqt) E.push({ s: X.xatIso(i.sorovVaqt.slice(0, 10)), v: soat(i.sorovVaqt), t: 'yurist', i: '⚖', h: 'Yuristga o\'tkazish so\'raldi', m: i.sorovSabab, k: i.undiruvchi });
    if (i.topshirilgan && i.holati !== 'Tasdiq kutilmoqda' && i.holati !== 'Rad etildi') E.push({ s: i.topshirilgan, v: '', t: 'yurist', i: '⚖', h: 'Yuristga o\'tdi' + (i.tasdiqladi ? ' (tasdiqladi: ' + i.tasdiqladi + ')' : ''), m: 'Holati: ' + i.holati + (i.bosqich ? ' · ' + (YQ.yuTrek(i).bosqich[i.bosqich] || '') : ''), r: 'g' });
    if (i.holati === 'Rad etildi') E.push({ s: X.xatIso((i.sorovVaqt || '').slice(0, 10)) || i.topshirilgan, v: '', t: 'yurist', i: '⚖', h: 'Yuristga o\'tkazish rad etildi', m: i.izoh || i.yopishSabab, r: 'r' }); });
  R6f.filter(({ r }) => String(r[2] || '').trim() === no)
    .forEach(({ r }) => E.push({ s: X.xatIso(String(r[0] || '').slice(0, 10)), v: soat(r[0]), t: 'yurist', i: '⚖', h: 'Yurist: ' + (r[3] || ''), m: r[5] || '', k: r[4] || '', f: r[6] && HN[r[6]] ? fh(r[6], 'Hujjat') : [] }));
  // yuklangan hujjatlar (yuqorida biriktirilmaganlari)
  H.filter(h => h.holati === 'Faol' && !ishl[h.id]).forEach(h => { const ys = X.xatIso(h.vaqt.slice(0, 10)), hs = h.sana ? X.xatIso(h.sana) : ys;
    const xt = ['OGOHLANTIRISH', 'XAT_CHIQUVCHI', 'POCHTA', 'XAT_OLDIM'].indexOf(h.turi) >= 0;
    E.push({ s: hs, v: hs === ys ? soat(h.vaqt) : '', t: xt ? 'xat' : 'hujjat', i: xt ? '✉' : '📎', h: (HT[h.turi] || h.turi) + (hs === ys ? ' yuklandi' : ''),
      m: (h.izoh ? h.izoh + ' · ' : '') + (hs !== ys ? 'tizimga yuklandi ' + h.vaqt.slice(0, 10) : ''), k: h.kim, f: [{ t: 'hujjat', id: h.id, y: 'Ko\'rish' }] }); });
  E.forEach((e, n) => e.n = n);
  E.sort((a, b) => (a.s < b.s ? 1 : a.s > b.s ? -1 : 0) || ((a.v || '') < (b.v || '') ? 1 : (a.v || '') > (b.v || '') ? -1 : 0) || (b.n - a.n));
  const son = {}; E.forEach(e => son[e.t] = (son[e.t] || 0) + 1);
  return { ok: true, no, fish: x.fish, dokon: x.dokon, und: x.undiruvchi, jami: x.jami, muddati: x.muddati, qoshimcha: x.qoshimcha, kechikkan: x.kechikkan,
    tel: String(x.tel || ''), voqealar: E, son, bugun: V.bugun() };
}
// 📎 xat PDF yoki yuklangan hujjat (isbot, skrinshot, skan) — ko'rish / yuklab olish. Avval serverdagi nusxa, keyin Drive (robot), bo'lmasa eski tizim.
const MIME = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic' };
async function qadamFayl([kodSes, d]) {
  const u = await qdKim(kodSes);
  d = d || {}; let no = '', fid = '', nom = '';
  if (d.t === 'xat') { const h = (await J.xatJurnal()).find(z => z.raqam === String(d.id || '')); if (!h || !h.pdf) throw new S.Xato('Xat topilmadi: ' + d.id); no = h.no; fid = h.pdf; }
  else { const h = (await J.hujjatJurnal()).find(z => String(z.id) === String(d.id || '')); if (!h || !h.faylId) throw new S.Xato('Hujjat topilmadi.'); no = h.no; fid = h.faylId; nom = h.nom; }
  const x = (await U.undShartnomalar()).find(z => z.no === no);
  if (!x ? !u.admin : !qdKoradi(u, x)) throw new S.Xato('Bu shartnoma sizning portfelingizda emas.');
  const sv = require('./hujjat_yoz').srvFayl(fid, no, nom);
  if (sv) { const e = (/\.([a-z0-9]+)$/i.exec(sv.nom) || ['', 'pdf'])[1].toLowerCase(); return { nom: nom || sv.nom, b64: sv.bytes.toString('base64'), mime: MIME[e] || 'application/pdf' }; }
  const G = require('../lib/google'), env = require('../lib/env');
  try {
    const f = await G.driveFayl(fid, env.googleKey);
    return { nom: nom || f.nom, b64: f.bytes.toString('base64'), mime: f.mime || 'application/pdf' };
  } catch (e) {
    if (!(e instanceof G.RuxsatYoq)) console.error('qadamFayl (Drive):', e.message);
    return koprik.chaqir('qadamFayl', u.kod, [d]);
  }
}
// ✈ qarzdorning telefon raqamlari — xat isbotini Telegramda yuborish uchun
async function qadamTgTel([kodSes, no]) {
  const u = await qdKim(kodSes);
  const x = await qdShartnoma(u, String(no || '').trim());
  return { no: x.no, fish: x.fish, tel: String(x.tel || '').split(',').map(t => t.trim()).filter(Boolean) };
}
// talab topshirig'idagi xatlar (planshet / 🔔 kartasi uchun)
async function qadamTalabHolat([kodSes, topId]) {
  const u = await qdKim(kodSes);
  const t = (await J.topRows()).find(z => String(z.id) === String(topId)); if (!t || !/^talab\|/.test(t.kalit)) throw new S.Xato('Topshiriq topilmadi.');
  if (!u.admin && !qdTeng(t.kimga, u.fish)) throw new S.Xato('Bu topshiriq sizga berilmagan.');
  const [XJ, HJ] = await Promise.all([J.xatJurnal(), J.hujjatJurnal()]);
  const h = TS.topTalabHolat(t, XJ); const fid = nom => { const z = HJ.find(y => y.nom === nom); return z ? z.id : ''; };   // topTalabBelgi_
  ['as', 'qm'].forEach(k => { if (h[k] && h[k].isbot) h[k].hujjatId = fid(h[k].isbot); });
  return { id: t.id, no: t.no, holati: t.holati, kalit: t.kalit, talab: h };
}

// ------------------------------------------------------------------ 📒 IJRO INTIZOMI: ijroKorish (Ijro.gs v1.4) — direktor: hamma xodim; xodim — o'zi
const IJRO_TS = ['ID', 'Tanlandi', 'Jurnal_ID', 'Yozuv_sanasi', 'Shartnoma', 'Mijoz', 'Undiruvchi', 'Chora', 'Mazmun', 'Tekshiruvchi', 'Topshiriq_ID', 'Urinish', 'Holati', 'Izoh', 'Javob_vaqt'];
const IJRO_TUR = {
  reja: ['Kunlik reja bajarilmadi', 'o\'rta'], nazorat: ['Nazorat qo\'ng\'irog\'i / va\'da eslatmasi qilinmadi', 'yengil'],
  xat: ['Xat chiqarilgan kuni yetkazilmadi', 'o\'rta'], xat3: ['Xat 3 kundan beri yetkazilmadi', 'og\'ir'],
  tashrif: ['Uyiga borish isbotsiz (rasm yo\'q)', 'o\'rta'], top: ['Topshiriq muddati o\'tdi', 'yengil'],
  otkaz: ['«Bugun qila olmayman» kuniga 3 tadan ko\'p', 'yengil'], soxta: ['Tasodifiy tekshiruvda tasdiqlanmadi', 'og\'ir'],
  tasdiq: ['Isbotni muddatida tekshirmadi', 'yengil'], yuqabul: ['Yuristga o\'tgan ishni muddatida qabul qilmadi', 'yengil'],
  yubosqich: ['Sud ishini muddatida yuritmadi (yurist bosqichi)', 'o\'rta'], isbotrad: ['Xat isboti tekshiruvda qaytarildi', 'o\'rta'],
  xatbekor: ['Xatni muddatida yetkazmadi — tizim bekor qildi', 'o\'rta'] };   // 13.11.2026 (lib/xat_tizim_bekor.js)
// ijroQator_ — A ustunidagi oxirgi qatorgacha (getValues)
async function ijroQatorA(nom, Sx) { return aOxiri(await V.qatorlar(nom)).map(({ n, x }) => { const o = { qator: n }; Sx.forEach((k, j) => o[k] = x[j] == null ? '' : x[j]); return o; }); }
function ijroTopKun(T, fish, bugun, hozir) {
  const ts = T.filter(t => qdTeng(t.kimga, fish) && t.holati !== 'Bekor' && TS.topIso(t.muddat).slice(0, 10) === bugun && TS.topIso(t.muddat) <= hozir);
  return { rT: 0, rB: 0, nT: 0, nB: 0, xT: 0, xB: 0, tT: ts.length, tB: ts.filter(t => (t.holati === 'Bajarildi' || t.holati === 'Tekshiruvda') && t.kechikdi !== 'Ha').length };
}
// trigger holati (ScriptApp) eski tizimda — oxirgi ma'lum javob Redis'da; 6 soatdan eskirsa fonda yangilanadi
async function ijroTrigger(kod) {
  const { redis } = require('../lib/db');
  // ⏰ ijro_kechki / ijro_tanla serverda (lib/vaqt.js) bo'lsa eski ijroKorish CHAQIRILMAYDI: u triggerlardan biri yo'qligini ko'rib, ikkalasini qayta
  // o'rnatardi (ijroTriggerOrnat) — eski va server birga ishlab, xabarlar ikki marta ketardi
  try { const [k, t] = await Promise.all([BQ.vaqt('ijro_kechki'), BQ.vaqt('ijro_tanla')]);
    if (k || t) return { ok: true, kechki: true, tanla: true, server: true }; } catch (e) { return { ok: true, kechki: true, tanla: true }; }
  const ol = async () => { const r = await koprik.chaqir('ijroKorish', kod, [{}]); if (r && r.trigger) { const t = Object.assign({}, r.trigger); delete t.ornatildi; delete t.xato;
    await redis.set('ijro_trigger', JSON.stringify({ t: Date.now(), v: t })); return t; } return null; };
  let z = null; try { const s = await redis.get('ijro_trigger'); if (s) z = JSON.parse(s); } catch (e) { }
  if (z && z.v) { if (Date.now() - z.t > 6 * 3600000) redis.set('ijro_trigger_qulf', '1', 'NX', 'EX', 300).then(ok => { if (ok) ol().catch(() => {}); }).catch(() => {}); return z.v; }
  try { const v = await ol(); if (v) return v; } catch (e) { console.error('ijro trigger (ko\'prik):', e.message); }
  return { ok: true, kechki: true, tanla: true };
}
// eski tizim «27/5» kabi raqamni (N ≤ 12) jadvalga yozganda Sheets uni sanaga aylantirgan (27.05.2026) — asl raqam tiklanadi
const shNo = v => { if (typeof v !== 'number') return v; const i = V.iso(v); return i && i.slice(8, 10) === '27' ? '27/' + Number(i.slice(5, 7)) : v; };
const ijroVaqt = v => typeof v === 'number' ? V.dmy(v) + ' ' + soatDaq(v) : String(v || '');
async function ijroKorish([kodSes, d]) {
  const u = await S.ruxsat(kodSes);
  const adm = u.huquq.map(z => String(z).trim()).indexOf('admin') >= 0;
  const bugun = V.bugun();
  const oy = /^\d{4}-\d{2}$/.test(String((d || {}).oy || '')) ? d.oy : bugun.slice(0, 7);
  const joriy = oy === bugun.slice(0, 7);
  const XD = await qdXodimlar();
  const U0 = adm ? XD.filter(x => x.huquq.length && x.huquq.indexOf('admin') < 0) : XD.filter(x => qdTeng(x.fish, u.fish));
  const [L0, TL, KL] = await Promise.all([ijroQatorA('06q_Qoidabuzarlik', IJRO_S), ijroQatorA('06p_Tekshiruv', IJRO_TS), ijroQatorA('06r_Ijro_kun', IJRO_KS)]);
  // 24.10 direktor qarori: isbot tekshirish yuristdan olib tashlangach — «tasdiq» qoidabuzarliklari ijro intizomida UMUMAN ko'rsatilmaydi
  // (06q da arxiv sifatida qoladi, «Uzrli» belgisi bilan — kim va qachon bekor qilgani ko'rinib tursin).
  const BEKOR_TUR = (await require('./avto_isbot').yoqilgan()) ? { tasdiq: 1 } : {};
  const L = L0.filter(q => !BEKOR_TUR[q.Tur]);
  const UU = U0.filter(x => x.undiruvchi);
  const H = joriy && UU.length ? await qdHisob(u.kod, UU.map(x => x.fish), bugun, XD) : null;
  const T0 = joriy ? await J.topRows() : [], hozirI = TS.topHozirIso();
  const Xj = H ? await J.xatJurnal() : [], T = H ? T0 : [], Sx = {}; if (H) (await U.undShartnomalar()).forEach(x => Sx[x.no] = x);
  const yakshanba = new Date(bugun + 'T12:00:00Z').getUTCDay() === 0, yangiX = await xatYangiQoida();
  const xodimlar = U0.map(x => {
    const K = KL.filter(r => qdTeng(r.Xodim, x.fish) && ijroIso(r.Sana).slice(0, 7) === oy)
      .map(r => ({ sana: ijroIso(r.Sana), rT: r.Reja_talab, rB: r.Reja_bajardi, nT: r.Nazorat_talab, nB: r.Nazorat_bajardi, xT: r.Xat_talab, xB: r.Xat_ozkunida, tT: r.Top_talab, tB: r.Top_vaqtida, foiz: r.Foiz }));
    const bk = yakshanba ? null : x.undiruvchi ? (H && H[x.fish] ? ijroKun(H[x.fish], x.fish, bugun, Xj, T, Sx, null, yangiX) : null) : (T0.length ? ijroTopKun(T0, x.fish, bugun, hozirI) : null);
    const M = L.filter(q => qdTeng(q.Xodim, x.fish) && ijroIso(q.Sana).slice(0, 7) === oy && q.Holati !== 'Uzrli');
    const son = { soni: M.length, ball: M.reduce((a, q) => a + ijroBall(q), 0), soxta: M.filter(q => q.Tur === 'soxta').length, tushuntirishsiz: M.filter(q => !String(q.Tushuntirish || '').trim()).length };
    const yig = ijroYig(K);
    const tk = TL.filter(r => qdTeng(r.Undiruvchi, x.fish) && ijroIso(r.Tanlandi).slice(0, 7) === oy);
    const och = T0.filter(t => qdTeng(t.kimga, x.fish) && t.holati === 'Jarayonda'), kech = och.filter(t => TS.topIso(t.muddat) && TS.topIso(t.muddat) < hozirI);
    return { fish: x.fish, undiruvchi: !!x.undiruvchi, topOchiq: och.length, topKech: kech.length, topEski: kech.length ? Math.max.apply(null, kech.map(t => kun(TS.topIso(t.muddat).slice(0, 10), bugun))) : 0,
      foiz: K.length ? ijroFoiz(yig, son.soxta) : null, bugun: bk ? ijroFoiz(bk, 0) : null, bk, yig, kunlar: K.length, ball: son.ball, soni: son.soni, pog: ijroPog(son.ball),
      tushuntirish: son.tushuntirishsiz, tekshiruv: { jami: tk.length, ha: tk.filter(r => r.Holati === 'Tasdiqlandi').length, yoq: tk.filter(r => r.Holati === 'Tasdiqlanmadi').length,
        kut: tk.filter(r => r.Holati === 'Kutilmoqda').length } }; });
  const royxat = L.filter(q => ijroIso(q.Sana).slice(0, 7) === oy && U0.some(x => qdTeng(x.fish, q.Xodim))).reverse()
    .map(q => ({ id: q.ID, sana: ijroIso(q.Sana), xodim: q.Xodim, tur: q.Tur, nomi: q.Nomi, ogirlik: q.Ogirlik, ball: Number(q.Ball) || 1, no: shNo(q.Shartnoma), fish: q.Mijoz, tafsilot: q.Tafsilot,
      holat: q.Holati, uzr: q.Uzr_sababi, uzrKim: q.Uzr_kim, tush: q.Tushuntirish, tushVaqt: ijroVaqt(q.Tushuntirish_vaqt) }));
  const res = { ok: true, admin: adm, oy, bugun, xodimlar, royxat, zina: IJRO_ZINA, tur: IJRO_TUR };
  if (adm) {
    res.tekshiruv = TL.filter(r => ijroIso(r.Tanlandi).slice(0, 7) === oy).reverse().slice(0, 60).map(r => ({ sana: ijroIso(r.Tanlandi), yozuv: ijroIso(r.Yozuv_sanasi), no: shNo(r.Shartnoma), fish: r.Mijoz,
      und: r.Undiruvchi, chora: r.Chora, kim: r.Tekshiruvchi, holat: r.Holati, izoh: r.Izoh, urinish: r.Urinish }));
    const tk = XD.filter(x => x.huquq.indexOf('tekshiruv') >= 0 && !x.undiruvchi).map(x => x.fish);
    res.tekshiruvchi = tk.length ? tk : ['(«tekshiruv» huquqi hech kimda yo\'q — tekshiruv direktorga tushadi)'];
    res.trigger = await ijroTrigger(u.kod);
  }
  return res;
}

module.exports = { qadamBoshlang, qadamMijoz, qadamJamoa, qadamNazorat, qadamSudKarta, qadamYuristYol, qadamTarix, qadamFayl, qadamTgTel, qadamTalabHolat, ijroKorish, qadamKutish };
// ichki (amal emas): XodimBosh uchun — qadamXulosa_ (Qadam.gs)
async function qadamXulosa(kod, fish, bugun) { const H = (await qdHisob(kod, [fish], bugun || V.bugun()))[fish]; return Object.assign({ maqsad: H.maqsad || QD_MAQSAD }, H.son); }
module.exports._ichki = { qdMijoz, qadamXulosa, qdSnap, ijroTrigger, qdHisob, qdTur, qdXatNom, ijroKun, ijroTopKun, ijroFoiz, ijroYig, ijroPog, QD_MAQSAD, QD_KUN, QD_OY, IJRO_KS, xatMuhlat, xatIshKun, xatYangiQoida };
