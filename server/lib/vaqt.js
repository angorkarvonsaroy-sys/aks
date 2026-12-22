// AKS TIZIM — ⏰ VAQT BO'YICHA ISHLAR (eski tizimdagi Apps Script triggerlari o'rni). Ilova serveri ichida har daqiqada tekshiriladi.
// Har ish Redis bayrog'i bilan yoqiladi: vaqt_yondi:<nom> (aks-vaqt yoq <nom> / ochir <nom>). Bayroq o'chiq bo'lsa server hech narsa qilmaydi —
// eski tizimning triggeri ishlayveradi. Yoqilgach eski trigger Apps Script'da qo'lda o'chiriladi (ikkalasi birga ishlamasin).
// Vaqt oynasi (Toshkent): har ish o'z «bo'lak»ida bir marta — masalan har 2 soatda: 00:05, 02:05, … 22:05 (eski everyHours(2) ham kecha-kunduz).
// Server o'sha paytda o'chiq bo'lsa (yangilanish), qayta ishga tushgach o'sha bo'lak hali o'tmagan bo'lsa — darhol bajariladi (kunlik ish — faqat belgilangan
// vaqtdan 90 daqiqa ichida; 22.10: yoqilganda o'sha kuni kechqurun ertalabki xabar ketib qolgan edi). Xato bo'lsa — 1 daqiqadan
// keyin yana (bo'lakda ko'pi bilan 3 urinish). Har bajarilish: Redis vaqt_jurnal (oxirgi 300) + rpc_jurnal (qayerda = 'vaqt') — aks-vaqt / aks-bugun.
// Ishlar:
//   top_avto    — Topshiriq.gs topAvto (har 2 soatda): api/top_avto.js topAvto (yozuv_yondi:top_avto va Koprik ≥ 1.5 bo'lsa serverda; aks holda
//                 eski tizimning o'zi — ko'prik topHozir). Direktor kodi bilan (Telegram / koprikSkanNaz uchun eski tizim sessiyasi).
//   top_ertalab — topErtalab (08:30): har xodimga bugungi ochiq topshiriqlari (Telegram — koprikTgChat); 10 Google'dan yangi.
//   und_ertalab — undErtalabYubor (09:00, 12.11.2026 dan yakshanba ham): lib/ertalab.js — undiruvchilarga ertalabki topshiriq, 07c_Ertalab_svod, direktorga svod.
//   mon_eslatma — monEslatmaYubor (09:10, yakshanbadan tashqari): lib/ertalab.js — skansiz yangi shartnomalar eslatmasi.
//   xat_ertalab     — xatErtalab (07:30, 24.11.2026 direktor qarori): lib/kechikkan.js — bugun muhlati tugaydigan va muhlati o'tgan xatlar —
//                     direktorga ro'yxat, har xodimga faqat o'ziniki. Eski 17:00 xabari olib tashlandi: pochta 17:00 da yopiladi, ulgurish imkonsiz edi.
//   xat_natija      — xatNatija (18:30): lib/kechikkan.js — kun yakuni: bugun yetkazilgani ✅ va yetkazilmagani ❌ (direktorga va har xodimga).
//   bekor_kechikkan — bekorKechikkanTekshir (17:15): lib/kechikkan.js — bekor qilish skanlari kechikkan (xodimga, ≥2 ish kuni — direktorga).
//   ijro_kechki  — ijroKechki (17:00; 11.12.2026 gacha 16:55 — xabarlardagi soat bilan bir xil bo'lishi uchun): lib/ijro_kun.js — 06r kunlik ijro, 06q qoidabuzarliklar, zinapoya. Faqat YOZADI (xodimXabarsiz).
//   ijro_xodim   — (17:05; 11.12.2026 gacha 17:00 — yozuvdan keyin ishlashi uchun; 30.11.2026 DIREKTOR QARORI): lib/ijro_hisobot.js — HAR xodimga o'zining kun yakuni: bajarilmagan ishlarining
//                  HAMMASI (qisqartirilmaydi), mijoz ismi bilan, nega muhimligi, pog'onasi va keyingi pog'onada nima bo'lishi; hammasini
//                  bajargan bo'lsa — ijro %, toza kunlar, xodimlar orasidagi o'rni, yil oxiri taqdiri. Har kuni ketadi.
//   ijro_direktor — (17:15, 30.11.2026 DIREKTOR QARORI): lib/ijro_hisobot.js — direktorga BITTA ro'yxat (topshiriq + undiruv rejasi birga),
//                  eng yomoni birinchi, hisobot tilida. Shu qaror bilan OLIB TASHLANDI: top_kechikdi (har 30 daqiqa), qadam_kechki (18:00), top_kechki (20:10).
//   yurist_kunlik — yuristKunlik (20:05): lib/kunlik_xabar.js — direktorga «⚖ Yurist bo'limi».
//   taminot_eslatma — taminotEslatma (dushanba 09:00): lib/kunlik_xabar.js — ta'minot dalolatnomasi eslatmasi.
//   kechki_hisobot — kechkiHisobotYubor (20:00): lib/kunlik_xabar.js — guruhga kunlik (+ shanba haftalik, oy oxiri oylik) hisobot (Koprik v1.16).
//   zaxira_kunlik  — zaxiraKunlik (02:00): lib/kunlik_xabar.js — AKS_BAZA ning Drive nusxasi (Koprik v1.16 koprikZaxira).
//   ijro_tanla   — ijroTekshiruvTanla (09:30): lib/ijro_kun.js — tasodifiy tekshiruv (10 + 06p); oyning 1-kuni — ijroOylik.
//   skan_naz     — skanNazTekshir_ (har 10 daqiqada; eski tgTugmaPoll ichida edi): lib/tg_ishlar.js — yangi shartnoma skanlari yurist/direktorga (ixtiyoriy nazorat).
//   tq_kechki    — tqKechki_ (20:05; eski tgTugmaPoll ichida edi): lib/tg_ishlar.js — direktorga «⚖ Yurist bugun» xulosasi.
//   mijoz_eslatma — (10:00, 10.11.2026 yangi): lib/mijoz_bot.js — mijozlar botiga ulangan mijozlarga to'lov eslatmalari (TG_MIJOZ_TOKEN bo'lmasa hech narsa qilmaydi).
//   bron_yop — (har soatda, 22.12.2026 yangi): api/sotuv.js bronSotilganYop — sotilgan do'konda ochiq qolgan bron «Shartnoma» deb yopiladi.
//   baza_solishtir — (03:00, 01.11.2026 yangi): lib/baza_kunlik.js — «baza» ni ko'zgudan quradi va har qatorni Google hisobi bilan solishtiradi;
//                    farq yoki to'xtash bo'lsa — direktorga Telegram, bo'lmasa jim (baza ko'chirishi 2a-bosqichi).
'use strict';
const BQ = require('./bayroq');   // yozuv/vaqt bayroqlari — standart holat kodda (02.11.2026)
const { q, redis } = require('./db');

const s = v => String(v == null ? '' : v);
function toshkent(ms) { const d = new Date((ms || Date.now()) + 5 * 3600 * 1000); return { d, iso: d.toISOString().slice(0, 10), soat: d.getUTCHours(), daq: d.getUTCMinutes(),
  dmyHm: String(d.getUTCDate()).padStart(2, '0') + '.' + String(d.getUTCMonth() + 1).padStart(2, '0') + '.' + d.getUTCFullYear() + ' ' + String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0') }; }

// bo'lak kaliti: 'soat2' — har 2 soat (00,02,…22), daqiqa ≥ 5 dan; 'kun:HH:MM' — kuniga bir marta, shu vaqtdan boshlab
function bolak(ish, t) {
  if (ish.har === 'soat2') { if (t.daq < 5) return null; return t.iso + 'T' + String(t.soat - t.soat % 2).padStart(2, '0'); }
  const dq = /^daq:(\d+)$/.exec(ish.har);   // har N daqiqada (daq:10 — 00, 10, 20 … har bo'lakda bir marta)
  if (dq) { const n = +dq[1]; return t.iso + 'T' + String(t.soat).padStart(2, '0') + ':' + String(t.daq - t.daq % n).padStart(2, '0'); }
  const h = /^hafta:(\d):(\d{2}):(\d{2})$/.exec(ish.har);   // haftada bir: hafta:1:09:00 — dushanba 09:00 (0 — yakshanba)
  if (h) { if (t.d.getUTCDay() !== +h[1]) return null; const d = t.soat * 60 + t.daq - (+h[2] * 60 + +h[3]); if (d < 0 || d > 90) return null; return t.iso; }
  const m = /^kun:(\d{2}):(\d{2})$/.exec(ish.har);
  if (m) {   // kunlik ish: belgilangan vaqtdan boshlab 90 daqiqa ichida (server o'chiq bo'lsa shu oynada yetib oladi); kechroq — bugun o'tkazib yuboriladi
    const d = t.soat * 60 + t.daq - (+m[1] * 60 + +m[2]);
    if (d < 0 || d > 90) return null; return t.iso;
  }
  return null;
}
const HAFTA = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'];
function harMatn(har) { if (har === 'soat2') return 'har 2 soatda'; const dq = /^daq:(\d+)$/.exec(har); if (dq) return 'har ' + dq[1] + ' daqiqada'; const h = /^hafta:(\d):(.+)$/.exec(har); if (h) return 'har ' + HAFTA[+h[1]] + ' ' + h[2]; return 'har kuni ' + har.slice(4); }
function keyingi(ish, t) {   // ko'rsatish uchun: keyingi bo'lak boshlanishi
  if (ish.har === 'soat2') { const h = t.soat - t.soat % 2 + (t.daq >= 5 ? 2 : 0); return (h >= 24 ? 'ertaga ' : '') + String(h % 24).padStart(2, '0') + ':05'; }
  const dq = /^daq:(\d+)$/.exec(ish.har); if (dq) { const n = +dq[1], m = t.soat * 60 + t.daq - t.daq % n + n; return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
  const h = /^hafta:(\d):(\d{2}):(\d{2})$/.exec(ish.har); if (h) return HAFTA[+h[1]] + ' ' + h[2] + ':' + h[3];
  const m = /^kun:(\d{2}):(\d{2})$/.exec(ish.har); return m ? ((t.soat > +m[1] || (t.soat === +m[1] && t.daq >= +m[2])) ? 'ertaga ' : '') + m[1] + ':' + m[2] : '?';
}
async function adminKod() {
  const r = await q(`SELECT kirish_kodi FROM v_xodimlar WHERE kompaniya_id = 1 AND holat = 'Ishlayapti' AND 'admin' = ANY(huquqlar) AND length(kirish_kodi) >= 8 ORDER BY qator_no LIMIT 1`);
  if (!r.rows[0]) throw new Error('Direktor (admin) kirish kodi topilmadi (07_Xodimlar L)');
  return r.rows[0].kirish_kodi;
}

// ------------------------------------------------------------------ ishlar
async function topAvtoIsh(kod, opt = {}) {
  const TA = require('../api/top_avto')._ichki, TP = require('../api/topshiriq_yoz')._ichki, koprik = require('../api/koprik'), tetik = require('./kozgu_tetik');
  if (opt.quruq) { const r = await TA.topAvto(kod, { quruq: true }); return { quruq: true, yangi: r.yangi, yopildi: r.yopildi }; }
  let serverda = false;
  try { serverda = (await BQ.yozuv('top_avto')) && (await TP.koprik15(kod)); } catch (e) { serverda = false; }
  if (serverda) {
    let yoq = false;
    const r = await TA.qulfUrin(async () => { try { return await TA.topAvto(kod); } catch (e) { if (e.yozilmadi) { yoq = true; return null; } throw e; } });
    if (r === null && !yoq) throw new Error('band (topshiriq qulfi 20 soniyada bo\'shamadi)');
    if (!yoq) { await Promise.race([tetik.varaqlarYangila([TP.TOP_V, '06d_Hujjatlar']).catch(() => {}), new Promise(z => setTimeout(z, 15000))]); return { qayerda: 'server', yangi: r.yangi, yopildi: r.yopildi, skanNaz: r.skanNaz }; }
  }
  const r = await koprik.chaqir('topHozir', kod, [], { muddat: 150000, urinish: 1 });   // eski tizimning topAvto si (robotda yozish huquqi yo'q yoki bayroq o'chiq)
  if (r && r.ok === false) throw new Error('eski tizim: ' + (r.xato || 'bajarilmadi'));
  return { qayerda: 'eski', yangi: r && r.yangi, yopildi: r && r.yopildi };
}
// Topshiriq.gs topErtalab — matnlar aynan; xodim Telegram'siz bo'lsa yoki topshirig'i bo'lmasa — o'tkazib yuboriladi; yuborish xatosi e'tiborsiz (eski: try/catch)
async function topErtalabIsh(kod, opt = {}) {
  const TP = require('../api/topshiriq_yoz')._ichki, J = require('./jurnallar'), koprik = require('../api/koprik'), TS = require('./tasdiq');
  const XD = await TP.topXodimlar();
  const R = (await TP.topRowsYangi(TP.TOP_V)).L.map(J.topKor).filter(x => x.holati === 'Jarayonda');
  let yuborildi = 0, xato = 0, kimlar = []; const matnlar = [];
  for (const x of XD) {
    if (!x.tg) continue; const L = R.filter(t => t.kimga === x.fish); if (!L.length) continue;
    // 30.11.2026 direktor qarori: ro'yxat QISQARTIRILMAYDI (oldin slice(0,12) edi — 62 tasidan 12 tasi ko'rinardi).
    // Bir xil sarlavhali topshiriqlar guruhlanadi, shartnoma raqami yetarli (ism yozilmaydi) — 62 ta ham ekranga sig'adi.
    // Muddati 01.12.2026 dan oldin bo'lganlar «eski ish» bo'lib alohida turadi: ro'yxatda bor, lekin ball yozilmaydi.
    const eskiBosh = '2026-12-01';
    const sanaIso = tp => { const d = TS.topIso(tp.muddat); return d ? d.slice(0, 10) : ''; };
    const yangi = L.filter(tp => !sanaIso(tp) || sanaIso(tp) >= eskiBosh), eski = L.filter(tp => sanaIso(tp) && sanaIso(tp) < eskiBosh);
    const guruh = (A, qizilsiz) => { const G = {}; A.forEach(tp => { const k = s(tp.sarlavha) || '—'; (G[k] = G[k] || []).push(tp); });
      return Object.keys(G).sort((u, v) => G[v].length - G[u].length).map(k => { const B = G[k];
        if (B.length === 1) return '• ' + (B[0].kechikkan && !qizilsiz ? '🔴 ' : '') + k + (B[0].no ? ' · ' + B[0].no : '') + ' — ' + B[0].muddat;   // eski ish blokida 🔴 qo'yilmaydi — u ayb emas
        const nos = []; for (let i = 0; i < B.length; i += 6) nos.push(B.slice(i, i + 6).map(z => s(z.no) || '—').join(', '));
        return '• ' + k + ' — <b>' + B.length + ' ta</b>:\n   ' + nos.join('\n   '); }); };
    const M = ['☀️ <b>Bugungi topshiriqlaringiz: ' + L.length + ' ta</b>'];
    if (yangi.length) { const kech = yangi.filter(tp => tp.kechikkan).length;
      if (eski.length) M.push('', '<b>Bugungi va muddati kelgan ish — ' + yangi.length + ' ta</b>' + (kech ? ' (🔴 ' + kech + ' tasi muddati o\'tgan)' : ''));
      else if (kech) M[0] += ' (🔴 ' + kech + ' tasi muddati o\'tgan)';
      M.push(...guruh(yangi)); }
    if (eski.length) { M.push('', '📋 <b>Eski ish — ' + eski.length + ' ta.</b> 01.12.2026 dan oldin berilgan, ular uchun ball yozilmaydi — lekin mijoz ishi bo\'lgani uchun bajarilishi kerak:');
      M.push(...guruh(eski, true)); }
    M.push('', 'AKS ilovasi → 📌 Topshiriqlar');
    const m = M.join('\n');
    if (opt.quruq) { matnlar.push({ kimga: x.fish, matn: m }); continue; }
    try { await koprik.chaqir('koprikTgChat', kod, [x.tg, m]); yuborildi++; kimlar.push(x.fish.split(' ')[0] + ' ' + L.length); } catch (e) { xato++; console.error('topErtalab tg:', x.fish, e.message); }
  }
  if (opt.quruq) return { quruq: true, ochiq: R.length, xabarlar: matnlar };
  return { ochiq: R.length, yuborildi, xato, kimlar: kimlar.join(', ') };
}
// Topshiriq.gs topKechki — direktor(lar)ga (tgYubor_); hech kimda bajarilgan/ochiq topshiriq bo'lmasa yuborilmaydi
// 30.11.2026: top_kechki (20:10) ISHLAR dan olib tashlandi — mazmuni 17:15 dagi ijro_direktor hisobotiga qo'shildi.
// Funksiya o'chirilmadi: eski matnni solishtirish kerak bo'lsa qo'l bilan chaqirish uchun turadi (jadval uni chaqirmaydi).
async function topKechkiIsh(kod, opt = {}) {
  const TP = require('../api/topshiriq_yoz')._ichki, J = require('./jurnallar'), koprik = require('../api/koprik');
  const t = toshkent(), bugun = t.dmyHm.slice(0, 10);
  const R = (await TP.topRowsYangi(TP.TOP_V)).L.map(J.topKor); const X = {};
  R.forEach(x => { if (!x.kimga) return; const o = X[x.kimga] = X[x.kimga] || { b: 0, q: 0, k: 0 };
    if (x.holati === 'Bajarildi' && s(x.yopildi).slice(0, 10) === bugun) o.b++; if (x.holati === 'Jarayonda') { o.q++; if (x.kechikkan) o.k++; } });
  const K = Object.keys(X).filter(k => X[k].b || X[k].q); if (!K.length) return { yuborildi: 0, sabab: 'bo\'sh' };
  K.sort((a, b) => X[b].k - X[a].k || X[b].q - X[a].q);
  const m = '📌 <b>Topshiriqlar — ' + bugun + '</b>\n' + K.map(k => (X[k].k ? '🔴' : X[k].q ? '🟡' : '🟢') + ' ' + k + ': bajardi ' + X[k].b + ' · qoldi ' + X[k].q + (X[k].k ? ' (muddati o\'tgan ' + X[k].k + ')' : '')).join('\n');
  if (opt.quruq) return { quruq: true, xabarlar: [{ kimga: 'direktor', matn: m }] };
  await koprik.chaqir('koprikTgYubor', kod, [m]);
  return { yuborildi: 1, xodimlar: K.length, bajardi: K.reduce((a, k) => a + X[k].b, 0), qoldi: K.reduce((a, k) => a + X[k].q, 0), kechikkan: K.reduce((a, k) => a + X[k].k, 0) };
}
const ER = require('./ertalab');
const KC = require('./kechikkan');
const IK = require('./ijro_kun');
const KX = require('./kunlik_xabar');
const ISHLAR = [
  { nom: 'top_avto', fn: 'topAvto', tavsif: '🤖 Topshiriq qoidalari (topAvto)', har: 'soat2', eski: 'topAvto — everyHours(2)', ish: topAvtoIsh },
  { nom: 'und_ertalab', fn: 'undErtalabYubor', tavsif: '☀️ Undiruvchilarga ertalabki topshiriq + 07c svod (undErtalabYubor)', har: 'kun:09:00', eski: 'undErtalabYubor — har kuni 09:00', ish: (kod, opt) => ER.undErtalab(kod, opt) },
  { nom: 'xat_ertalab', fn: 'xatErtalab', tavsif: '☀️ Xatlar: bugungi muhlat ogohlantirishi (xatErtalab)', har: 'kun:07:30', eski: 'yo\'q — yangi ish (24.11.2026, 17:00 o\'rniga)', ish: (kod, opt) => KC.xatErtalab(kod, opt) },
  { nom: 'xat_natija', fn: 'xatNatija', tavsif: '🌙 Xatlar: kun yakuni — yetkazildi / yetkazilmadi (xatNatija)', har: 'kun:18:30', eski: 'yo\'q — yangi ish (24.11.2026)', ish: (kod, opt) => KC.xatNatija(kod, opt) },
  { nom: 'bekor_kechikkan', fn: 'bekorKechikkanTekshir', tavsif: '✂️ Bekor qilish skanlari nazorati (bekorKechikkanTekshir)', har: 'kun:17:15', eski: 'bekorKechikkanTekshir — har kuni 17:15', ish: (kod, opt) => KC.bekorKechikkan(kod, opt) },
  { nom: 'yu_ertalab', fn: 'yuErtalab', tavsif: '⚖ Yuristga bugungi ish ro\'yxati (24.10 qarori — eski tizimda yo\'q edi)', har: 'kun:09:05', eski: 'yo\'q — yangi ish', ish: (kod, opt) => require('./yurist_ertalab').yuErtalab(kod, opt) },
  { nom: 'xat_eskirgan', fn: 'xatEskirganBekor', tavsif: '✉ Muddati o\'tgan, isboti yuklanmagan xatni tizim bekor qiladi + yangisini chiqarish vazifasi (13.11.2026 qarori)', har: 'daq:30', eski: 'yo\'q — yangi ish (13.11)', ish: (kod, opt) => require('./xat_tizim_bekor').bekorQil(kod, opt) },
  { nom: 'kut_eslatma', fn: 'kutEslatma', tavsif: '⏳ Direktorga: 3 kundan ortiq javob kutayotgan so\'rovlar (13.11.2026 qarori)', har: 'kun:08:45', eski: 'yo\'q — yangi ish (13.11)', ish: (kod, opt) => require('./kutilmoqda_eslatma').eslatma(kod, opt) },
  { nom: 'mon_eslatma', fn: 'monEslatmaYubor', tavsif: '📎 Skansiz shartnoma eslatmasi (monEslatmaYubor)', har: 'kun:09:10', eski: 'monEslatmaYubor — har kuni 09:10', ish: (kod, opt) => ER.monEslatma(kod, opt) },
  { nom: 'top_ertalab', fn: 'topErtalab', tavsif: '☀️ Xodimlarga bugungi topshiriqlar (topErtalab)', har: 'kun:08:30', eski: 'topErtalab — har kuni 08:30', ish: topErtalabIsh },
  { nom: 'ijro_kechki', fn: 'ijroKechki', tavsif: '📒 Kunlik ijro + qoidabuzarliklar — YOZUV (06r, 06q, zinapoya)', har: 'kun:17:00', eski: 'ijroKechki — har kuni 18:15 (30.11.2026 dan 16:55 — hisobotlar undan keyin)',
    ish: (kod, opt) => IK.ijroKechki(kod, Object.assign({ xodimXabarsiz: true }, opt)) },
  { nom: 'ijro_xodim', fn: 'ijroXodimKunlik', tavsif: '🔔 Xodimga o\'z kun yakuni — bajarilmagan ishlarining hammasi + pog\'onasi (30.11.2026 qarori)', har: 'kun:17:05', eski: 'yo\'q — yangi ish (30.11)',
    ish: (kod, opt) => require('./ijro_hisobot').xodimgaKunlik(kod, opt) },
  { nom: 'ijro_direktor', fn: 'ijroDirektorKunlik', tavsif: '👔 Direktorga ijro intizomi — bitta ro\'yxat, eng yomoni birinchi (30.11.2026 qarori; 18:00 + 18:15 + 20:10 o\'rniga)', har: 'kun:17:15', eski: 'yo\'q — yangi ish (30.11)',
    ish: (kod, opt) => require('./ijro_hisobot').direktorgaKunlik(kod, opt) },
  { nom: 'yurist_kunlik', fn: 'yuristKunlik', tavsif: '⚖ Direktorga yurist bo\'limi xabari (yuristKunlik)', har: 'kun:20:05', eski: 'yuristKunlik — har kuni 20:05', ish: (kod, opt) => KX.yuristKunlik(kod, opt) },
  { nom: 'taminot_eslatma', fn: 'taminotEslatma', tavsif: '📦 Ta\'minot haftalik dalolatnoma eslatmasi (taminotEslatma)', har: 'hafta:1:09:00', eski: 'taminotEslatma — har dushanba 09:00', ish: (kod, opt) => KX.taminotEslatma(kod, opt) },
  { nom: 'kechki_hisobot', fn: 'kechkiHisobotYubor', tavsif: '🏢 Guruhga kunlik/haftalik/oylik hisobot (kechkiHisobotYubor)', har: 'kun:20:00', eski: 'kechkiHisobotYubor — har kuni 20:00', ish: (kod, opt) => KX.kechkiHisobot(kod, opt) },
  { nom: 'baza_solishtir', fn: 'bazaSolishtir', tavsif: '🗄 Baza: server hisobi ↔ Google jadval, har qator (farq bo\'lsa direktorga)', har: 'kun:03:00', eski: 'yo\'q — yangi ish', ish: (kod, opt) => require('./baza_kunlik').bazaSolishtir(kod, opt) },
  { nom: 'zaxira_kunlik', fn: 'zaxiraKunlik', tavsif: '💾 AKS_BAZA kunlik zaxira nusxasi (zaxiraKunlik)', har: 'kun:02:00', eski: 'zaxiraKunlik — har kecha 02:00', ish: (kod, opt) => KX.zaxiraKunlik(kod, opt) },
  { nom: 'qaytarish_muddat', fn: 'qaytarishMuddatNazorat', tavsif: '⏰ Pul qaytarish muddati nazorati — 30 kun qolganda/o\'tganda direktorga (06.11.2026)', har: 'kun:09:10', eski: 'yo\'q — yangi ish (06.11)',
    ish: () => require('../api/qaytarish')._ichki.muddatNazorat() },
  { nom: 'mijoz_eslatma', fn: 'mijozEslatma', tavsif: '🤝 Mijozlarga to\'lov va va\'da eslatmasi — mijozlar boti (3 kun oldin, 2 kun oldin, o\'sha kuni; yakshanba ham, shanba — yakshanbaniki ham; dushanba — muddati o\'tgan)', har: 'kun:10:00', eski: 'yo\'q — yangi ish (10.11)',
    ish: (kod, opt) => require('./mijoz_bot').eslatma(kod, opt) },
  { nom: 'holat_skan', fn: 'holatSkan', tavsif: '✅ «Shartnoma olmagan» + imzolangan skan → «Aktiv» (06.11.2026 qarori)', har: 'kun:06:40', eski: 'yo\'q — yangi ish (06.11)',
    ish: (kod, opt) => require('./holat_skan').tuzat({ quruq: !!(opt && opt.quruq) }).then(r => ({ soni: (r.L || []).length, shartnomalar: (r.L || []).map(x => x.no), band: !!r.band })) },
  { nom: 'bron_yop', fn: 'bronSotilganYop', tavsif: '🔒 Sotilgan do\'konning ochiq qolgan broni yopiladi (22.12.2026 qarori)', har: 'daq:60', eski: 'yo\'q — yangi ish (22.12)', ish: (kod, opt) => require('../api/sotuv')._ichki.bronSotilganYop(opt) },
  { nom: 'server_nusxa', fn: 'serverNusxa', tavsif: '🗄 Server fayllari «SERVER NUSXA» ga — uzilib qolsa davom ettirish (serverNusxa)', har: 'daq:60', eski: 'yo\'q — yangi ish (03.11)', ish: (kod, opt) => require('./arxiv').nusxaKerak(kod, opt) },
  { nom: 'skan_naz', fn: 'skanNazTekshir', tavsif: '🗂 Yangi shartnoma skanlari — ixtiyoriy nazorat (skanNazTekshir_)', har: 'daq:10', eski: 'tgTugmaPoll ichida — har 10 daqiqada', ish: (kod, opt) => require('./tg_ishlar').skanNaz(kod, opt) },
  { nom: 'tq_kechki', fn: 'tqKechki', tavsif: '⚖ Direktorga «Yurist bugun» xulosasi (tqKechki_)', har: 'kun:20:05', eski: 'tgTugmaPoll ichida — har kuni 20:05', ish: (kod, opt) => require('./tg_ishlar').tqKechki(kod, opt) },
  { nom: 'ijro_tanla', fn: 'ijroTekshiruvTanla', tavsif: '🎲 Tasodifiy tekshiruv + oylik xulosa (ijroTekshiruvTanla)', har: 'kun:09:30', eski: 'ijroTekshiruvTanla — har kuni 09:30', ish: (kod, opt) => IK.ijroTekshiruvTanla(kod, Object.assign({ oylikKor: !!(opt && opt.quruq) }, opt)) },
];

// ------------------------------------------------------------------ bajarish va jurnal
async function jurnalYoz(ish, t0, ok, natija, xato) {
  const yoz = { vaqt: toshkent().dmyHm, nom: ish.nom, ms: Date.now() - t0, ok, natija: natija || null, xato: xato ? s(xato).slice(0, 300) : null };
  try { await redis.lpush('vaqt_jurnal', JSON.stringify(yoz)); await redis.ltrim('vaqt_jurnal', 0, 299); await redis.set('vaqt:' + ish.nom + ':oxirgi', JSON.stringify(yoz)); } catch (e) { }
  q('INSERT INTO rpc_jurnal (fn, qayerda, ms, ok, xato) VALUES ($1,$2,$3,$4,$5)', [ish.fn || ish.nom, 'vaqt', yoz.ms, ok, yoz.xato]).catch(() => {});
  return yoz;
}
// bitta ishni hozir bajarish (jadval yoki aks-vaqt hozir). Qaytaradi jurnal yozuvi
async function bajar(ish) {
  const t0 = Date.now();
  const qulf = 'vaqt:' + ish.nom + ':qulf';
  if (!(await redis.set(qulf, '1', 'NX', 'PX', 25 * 60000))) return { nom: ish.nom, ok: false, xato: 'hozir bajarilmoqda (qulf)', ms: 0 };
  try {
    const kod = await adminKod();
    const n = await require('./ikki_yozuv').bilan('vaqt:' + ish.nom, () => ish.ish(kod));
    const y = await jurnalYoz(ish, t0, true, n, null);
    console.log(new Date().toISOString(), '⏰', ish.nom, 'bajarildi', JSON.stringify(n), (y.ms / 1000).toFixed(1) + ' s');
    return y;
  } catch (e) {
    const y = await jurnalYoz(ish, t0, false, null, e.message);
    console.error(new Date().toISOString(), '⏰', ish.nom, 'XATO:', e.message);
    return y;
  } finally { await redis.del(qulf).catch(() => {}); }
}
let ishlayapti = false;
async function tekshir() {
  if (ishlayapti) return; ishlayapti = true;
  try {
    const t = toshkent();
    for (const ish of ISHLAR) {
      const yoq = await BQ.vaqt(ish.nom);
      if (!yoq) continue;
      const b = bolak(ish, t); if (!b) continue;
      if ((await redis.get('vaqt:' + ish.nom + ':bolak')) === b) continue;   // bu bo'lakda bajarilgan
      const uk = 'vaqt:' + ish.nom + ':urinish:' + b;
      const u = Number(await redis.get(uk)) || 0; if (u >= 3) continue;    // 3 marta xato — bo'lak tashlab ketiladi (keyingisida yana)
      await redis.set(uk, String(u + 1), 'EX', 4 * 3600);
      const y = await bajar(ish);
      if (y.ok) await redis.set('vaqt:' + ish.nom + ':bolak', b, 'EX', 48 * 3600);
    }
  } catch (e) { console.error('vaqt:', e.message); } finally { ishlayapti = false; }
}
function boshla() { const t = setInterval(() => tekshir().catch(() => {}), 60000); t.unref(); setTimeout(() => tekshir().catch(() => {}), 20000).unref(); }

// ------------------------------------------------------------------ holat (aks-vaqt / aks-holat uchun)
async function holat() {
  const t = toshkent(), out = [];
  for (const ish of ISHLAR) {
    const yoq = await BQ.vaqt(ish.nom); let ox = null; try { ox = JSON.parse((await redis.get('vaqt:' + ish.nom + ':oxirgi')) || 'null'); } catch (e) { }
    out.push({ nom: ish.nom, tavsif: ish.tavsif, har: ish.har, eski: ish.eski, yoq, keyingi: yoq ? keyingi(ish, t) : '', oxirgi: ox });
  }
  return out;
}
// quruq sinov: hech narsa yozmaydi va yubormaydi — nima bo'lishini qaytaradi (aks-vaqt sinov <nom>)
async function sinov(ish) { return ish.ish(await adminKod(), { quruq: true }); }
module.exports = { ISHLAR, boshla, tekshir, bajar, sinov, holat, toshkent, bolak, adminKod, harMatn };
