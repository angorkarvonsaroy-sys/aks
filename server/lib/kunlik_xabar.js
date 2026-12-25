// AKS TIZIM — ⏰ faqat Telegram xabar yuboradigan vaqt bo'yicha ishlar (lib/vaqt.js chaqiradi; jadvalga yozmaydi). Matnlar eski kod bilan aynan.
//   yuristKunlik   — Yurist.gs yuristKunlik (har kuni 20:05, yakshanba ham): direktor(lar)ga «⚖ Yurist bo'limi» — yuristdagi ishlar, cho'zilganlar (10 tagacha),
//                    tasdiq kutayotganlar, yurist tekshirishi kerak bo'lgan isbotlar. Har direktorga shaxsan (07_Xodimlar: admin, Ishlayapti, Telegram).
//   taminotEslatma — Taminot.gs taminotEslatma (dushanba 09:00): o'tgan hafta tasdiqlangan ta'minot bo'lsa — direktorga (tgYubor_) dalolatnoma eslatmasi.
//   kechkiHisobot  — Hisobot.gs kechkiHisobotYubor (20:00): GURUHGA (tgGuruh_) kunlik hisobot — shanba, yakshanba va rasmiy bayram kunlari yo'q (bayramda tabrik),
//                    keyingi ish kuni o'sha kunlar bilan birga;
//                    shanba — faqat haftalik (dushanba–juma); yakshanba — hech narsa;
//                    oy tugagan kuni — + oylik (oy oxiri dam olish kuniga to'g'ri kelsa — dushanba). Hisob — hisob09b_ (01b, 03, 04, 05) — api/hisobot_pdf.js pdfYigish (eski bilan solishtirilgan).
//   zaxiraKunlik   — Zaxira.gs zaxiraKunlik (har kecha 02:00): AKS_BAZA ning Drive nusxasi «AKS TIZIM / 99 ZAXIRA» ga — Koprik v1.16 koprikZaxira
//                    (Drive'ga faqat direktor hisobi yozadi); 30 kundan eskilari savatga (o'sha funksiyaning o'zi).
// opt.quruq — yubormaydi, xabarlarni qaytaradi (aks-vaqt sinov).
'use strict';
const V = require('./varaq');
const J = require('./jurnallar');
const U = require('./undiruv_yordam');
const TS = require('./tasdiq');
const KC = require('./kechikkan');
const koprik = require('../api/koprik');

const dmy = iso => iso ? String(iso).split('-').reverse().join('.') : '';
const tamPul = n => Math.round(Number(n) || 0).toLocaleString('ru-RU').replace(/ /g, ' ').replace(/,/g, ' ');

async function yuristKunlik(kod, opt = {}) {
  const YQ = require('../api/yurist').Q, bugun = V.bugun();
  const S = {}; (await U.undShartnomalar()).forEach(x => { S[x.no] = x; });
  const I = await J.yuIshlar(); const K = await YQ.yuKesh();
  const faol = I.filter(i => YQ.YU_FAOL.indexOf(i.holati) >= 0).map(i => YQ.yuKorinish(i, S[i.no], bugun, K));
  const chozil = faol.filter(i => i.kechikdi > 0);
  const kutish = I.filter(i => i.holati === 'Tasdiq kutilmoqda').length + I.filter(i => i.holati === "Yopish so'ralgan").length;
  let m = '⚖ <b>Yurist bo\'limi — ' + dmy(bugun) + '</b>\nYuristda: <b>' + faol.length + '</b> ish · cho\'zilmoqda: <b>' + chozil.length + '</b>';
  if (kutish) m += '\nSizning tasdig\'ingizni kutmoqda: <b>' + kutish + '</b>';
  chozil.slice(0, 10).forEach(i => { m += '\n' + (i.yuMas ? '⛔ ' : '⚠ ') + i.no + ' ' + i.fishQ + ' — ' + i.keyingi + ', ' + i.kechikdi + ' kun kechikdi' + (i.yuMas ? ' (yurist)' : ''); });
  try { const T = (await TS.tasdiqNavbat()).filter(it => it.tasdiqchi === 'yurist'); const tk = T.filter(it => it.kech).length;
    if (T.length) m += '\n🔎 Yurist tekshirishi kerak bo\'lgan isbotlar: <b>' + T.length + '</b>' + (tk ? ' (muddati o\'tgan: <b>' + tk + '</b>)' : ''); } catch (e) { }
  const XD = await KC.xodimlar(), xabarlar = []; let ok = 0;
  for (const id of XD.adm) {
    if (opt.quruq) { xabarlar.push({ kimga: 'direktor (' + id + ')', matn: m }); continue; }
    try { await koprik.chaqir('koprikTgChat', kod, [id, m]); ok++; } catch (e) { console.error('yuristKunlik:', e.message); }
  }
  if (opt.quruq) return { quruq: true, xabarlar, sabab: XD.adm.length ? '' : 'Telegram\'li direktor yo\'q — xabar yuborilmaydi' };
  return { faol: faol.length, chozil: chozil.length, kutish, yuborildi: ok, direktor: XD.adm.length };
}

async function taminotEslatma(kod, opt = {}) {
  const TM = require('../api/taminot')._ichki;
  const d = TM.tamOtganHafta();
  const R = (await TM.tamRows()).filter(x => x.holati === 'Tasdiqlandi' && x.iso >= d.bosh && x.iso <= d.oxir);
  if (!R.length) return opt.quruq ? { quruq: true, xabarlar: [], sabab: 'o\'tgan hafta (' + dmy(d.bosh) + '–' + dmy(d.oxir) + ') tasdiqlangan ta\'minot yo\'q — xabar yuborilmaydi' } : { yuborilmadi: 'o\'tgan hafta tasdiqlangan ta\'minot yo\'q' };
  const jami = R.reduce((a, x) => a + x.summa, 0);
  const m = "📦 <b>Ta'minot — haftalik dalolatnoma vaqti</b>\nO'tgan hafta (" + dmy(d.bosh) + '–' + dmy(d.oxir) + '): ' + R.length + ' pozitsiya, ' + tamPul(jami) + " so'm (tasdiqlangan).\nIlovada: 👔 Direktor → Tasdiqlar → 📄 Dalolatnoma yaratish.";
  if (opt.quruq) return { quruq: true, xabarlar: [{ kimga: 'direktor (tgYubor_)', matn: m }] };
  try { await koprik.chaqir('koprikTgYubor', kod, [m]); } catch (e) { console.error('taminot eslatma:', e.message); return { pozitsiya: R.length, yuborilmadi: e.message }; }
  return { pozitsiya: R.length, jami, yuborildi: 1 };
}

// ------------------------------------------------------------------ kechkiHisobotYubor (Hisobot.gs v27.10)
const H_KUNLAR = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'];
const H_OYLAR = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const H_SARLAVHA = '🏢 <b>«ANGOR KARVON SAROY» МЧЖ</b>';
const pulTG = n => Math.round(n || 0).toLocaleString('ru-RU').replace(/,/g, ' ').replace(/\u00a0/g, ' ');
const hafta = iso => new Date(iso + 'T12:00:00Z').getUTCDay();
const kunQosh = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
function sanaChiroyli(s) { const [y, m, d] = s.split('-'); return d + '.' + m + '.' + y + ', ' + H_KUNLAR[hafta(s)]; }
// 25.12.2026 DIREKTOR QARORI: tushum ikki qatorda — shu kundan boshlab tuzilgan shartnomalar puli (yangi marketing jamoasi) va avvalgi eski shartnomalar puli.
const JAMOA_BOSH = '2026-12-01';
// hisob09b_: tashrif maqsadlari, ijara, sotuv (+ qiymat), tushum (yangi jamoa / eski shartnomalar), kunlar bo'yicha tushum
async function hisob09b(bosh, oxir) {
  const HP = require('../api/hisobot_pdf')._ichki;
  const kunlar = HP.pdfKunlar(bosh, oxir), K = await HP.pdfYigish(kunlar, { bekorsiz: true, jamoaBosh: JAMOA_BOSH });   // 25.12.2026: bekor qilingan shartnoma soniga ham, qiymatiga ham kirmaydi
  const h = { maqsad: {}, mijoz: 0, ijara: 0, sotuv: 0, qiymat: 0, yangi: 0, jamoa: 0, tushum: 0, kunlar: {} };
  kunlar.forEach(k => { const x = K[k];
    x.m.forEach((v, i) => { if (v) { const m = HP.H09_MAQSAD[i][0]; h.maqsad[m] = (h.maqsad[m] || 0) + v; h.mijoz += v; } });
    h.ijara += x.ij; h.sotuv += x.sv; h.qiymat += x.qiy; h.tushum += x.jami; h.yangi += x.yangi; h.jamoa += x.jamoa; if (x.jami) h.kunlar[k] = x.jami; });
  h.eski = h.tushum - h.jamoa;
  // 06.11.2026: ↩ mijozga qaytarilgan pul (KO-2) — guruh hisobotida alohida qator (faqat bo'lsa)
  h.qaytarildi = 0; h.qaytSoni = 0; h.qaytKut = 0;   // qaytKut — «Skan kutilmoqda» (pul berilgan, imzoli skan yuklanmagan)
  try { (await V.qatorlar('05q_Qaytarishlar')).forEach(({ x: r }) => { const d = V.iso(r[2]), hl = String(r[13] || ''); if (r[0] == null || r[0] === '' || (hl !== 'Faol' && hl !== 'Skan kutilmoqda') || !d || d < bosh || d > oxir) return; h.qaytarildi += Math.round(Number(r[6]) || 0); h.qaytSoni++; if (hl !== 'Faol') h.qaytKut++; }); } catch (e) { }
  h.bosh_ = h.mijoz + h.ijara + h.sotuv + h.tushum + h.qaytarildi === 0;
  return h;
}
function bloklar(h) {
  const HP = require('../api/hisobot_pdf')._ichki, L = [];
  if (h.mijoz) { L.push('👥 <b>MIJOZLAR — ' + h.mijoz + ' ta</b>'); HP.H09_MAQSAD.forEach(([k, ik, nom]) => { if (h.maqsad[k]) L.push('   ' + ik + ' ' + nom + ' — ' + h.maqsad[k]); }); L.push(''); }
  if (h.ijara || h.sotuv) { L.push('📑 <b>SHARTNOMALAR</b>');
    if (h.ijara) L.push('   📝 Ijara shartnomasi — ' + h.ijara);
    if (h.sotuv) L.push('   🤝 Oldi-sotdi shartnomasi — ' + h.sotuv);
    if (h.qiymat) L.push('   💼 Shartnoma qiymati — ' + pulTG(h.qiymat) + ' so\'m');
    L.push(''); }
  if (h.tushum) { L.push('💰 <b>TUSHUM — ' + pulTG(h.tushum) + ' so\'m</b>');
    L.push('   🆕 Yangi marketing jamoasi shartnomalaridan (1-dekabrdan keyingi) — ' + pulTG(h.jamoa));   // 0 bo'lsa ham — ikkala ulush yonma-yon ko'rinsin
    L.push('   📥 Avvalgi eski shartnomalardan — ' + pulTG(h.eski));
    L.push(''); }
  if (h.qaytarildi) { L.push('↩ <b>MIJOZGA QAYTARILDI (KO-2) — ' + pulTG(h.qaytarildi) + ' so\'m</b> (' + h.qaytSoni + ' ta)' + (h.qaytKut ? ' · ⚠ ' + h.qaytKut + ' tasining imzoli skani yuklanmagan' : '')); L.push(''); }
  return L;
}
// 07.12.2026 DIREKTOR QARORI: rasmiy bayram (ishlanmaydigan) kunlari ham shanba/yakshanba kabi — guruhga hisobot ketmaydi, o'rniga tabrik;
// o'sha kungi shartnoma va tushum keyingi ISH KUNI dagi hisobotga qo'shiladi. Ro'yxat qo'lda yuritiladi: hayit sanalari va ko'chirilgan
// dam olish kunlari har yili Prezident farmoni bilan e'lon qilinadi — yangi farmon chiqqanda shu ro'yxatga qo'shiladi.
const BAYRAM = {
  '2026-12-08': 'Ўзбекистон Республикаси Конституцияси куни',
  '2026-12-31': 'Янги йил арафаси — қўшимча дам олиш куни',
  '2027-01-01': 'Янги йил',
  '2027-01-14': 'Ватан ҳимоячилари куни',
  '2027-03-08': 'Хотин-қизлар куни',
  '2027-03-21': 'Наврўз байрами',
  '2027-05-09': 'Хотира ва қадрлаш куни',
  '2027-09-01': 'Мустақиллик куни',
  '2027-10-01': 'Устоз ва мураббийлар куни',
  '2027-12-08': 'Ўзбекистон Республикаси Конституцияси куни'
};
const damKun = d => { const k = hafta(d); return k === 0 || k === 6 || !!BAYRAM[d]; };
// hisobot qamraydigan davr boshi: bugundan orqaga qarab, ketma-ket kelgan dam olish/bayram kunlarini qo'shib oladi
function davrBosh(bugun) { let b = bugun, d = kunQosh(bugun, -1); while (damKun(d)) { b = d; d = kunQosh(d, -1); } return b; }
function bayramTabrik(bugun) {
  return [H_SARLAVHA, '', '🎉 <b>' + (BAYRAM[bugun] || 'Байрам') + '</b>', '', 'Жамоамизни ва барча ҳамкорларимизни байрам билан самимий табриклаймиз!',
    'Тинчлик, барака ва эзгу ишларда муваффақият тилаймиз.', '', '📊 Ҳисобот кейинги иш кунида — соат 20:00 да.'].join('\n');
}
// 06.12.2026 DIREKTOR QARORI: shanba va yakshanba — bank ishlamaydi. O'sha ikki kunda qilingan shartnoma va tushum guruhga o'sha kuni BERILMAYDI;
// dushanba 20:00 dagi hisobotda, dushanbaning o'z ko'rsatkichlari bilan birga, «bugungi» shartnoma va tushum sifatida ko'rsatiladi (kunlarga ajratilmaydi).
// bosh — hisob davrining boshlanishi: odatda = bugun, dushanba kuni = shanba (3 kun).
async function kunlikMatn(bugun, bosh0) {
  const bosh = bosh0 || bugun, hk = hafta(bugun), h = await hisob09b(bosh, bugun), L = [H_SARLAVHA];
  if (h.bosh_) { L.push('');
    if (hk === 0 || hk === 6) { L.push('🌿 Bugun — ' + H_KUNLAR[hk] + ', bank ishlamaydi.'); L.push(''); L.push('☀️ Dushanba kuni yangi hisobot bilan ko\'rishamiz! 💪'); }
    else { L.push('📅 ' + sanaChiroyli(bugun)); L.push('Bugun mijoz, shartnoma va tushum qayd etilmadi.'); L.push(''); L.push('☀️ Ertangi kuningiz barakali o\'tsin!'); }
  } else { L.push('Sotuv bo\'limi kunlik hisoboti'); L.push('📅 <b>' + sanaChiroyli(bugun) + '</b>'); L.push(''); bloklar(h).forEach(x => L.push(x)); }
  return L.join('\n').replace(/\n+$/, '');
}
async function davrMatn(nom, bosh, oxir, kunlarBilan) {
  const h = await hisob09b(bosh, oxir), f = s => s.split('-').reverse().join('.');
  const L = [H_SARLAVHA, nom, '📅 <b>' + f(bosh) + ' — ' + f(oxir) + '</b>', ''];
  if (h.bosh_) { L.push('Bu davrda mijoz, shartnoma va tushum qayd etilmadi.'); return L.join('\n'); }
  bloklar(h).forEach(x => L.push(x));
  if (kunlarBilan) { const k = Object.keys(h.kunlar).sort().filter(x => h.kunlar[x]);
    if (k.length > 1) { L.push('📆 <b>Kunlar bo\'yicha tushum</b>'); k.forEach(x => L.push('   ' + ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'][hafta(x)] + ' ' + x.slice(8) + '.' + x.slice(5, 7) + ' — ' + pulTG(h.kunlar[x]))); L.push(''); } }
  return L.join('\n').replace(/\n+$/, '');
}
// 06.12.2026: haftalik hisobot avvalgidek SHANBA kuni kechqurun — lekin DUSHANBADAN JUMAGACHA (shanba o'zi kirmaydi: uning tushumi dushanbaga yoziladi).
async function haftalikMatn(oxir) { return (await davrMatn('📊 <b>Haftalik hisobot</b>', kunQosh(oxir, -4), oxir, true)) + '\n\n🌿 Hafta yakuni muborak! Ertaga — dam olish kuni.'; }
async function oylikMatn(bugun) { return davrMatn('📈 <b>Oylik hisobot — ' + H_OYLAR[Number(bugun.slice(5, 7)) - 1] + ' ' + bugun.slice(0, 4) + '</b>', bugun.slice(0, 8) + '01', bugun, false); }
async function kechkiHisobot(kod, opt = {}) {
  const bugun = V.bugun(), hk = hafta(bugun), shanba = hk === 6, dush = hk === 1;
  // 06.12.2026 DIREKTOR QARORI: shanba va yakshanba bank ishlamaydi — o'sha ikki kundagi shartnoma va tushum guruhga o'sha kuni BERILMAYDI,
  // dushanba 20:00 dagi hisobotda dushanbaning o'z ko'rsatkichlari bilan birga «bugungi» sifatida ko'rsatiladi (kunlarga ajratilmaydi).
  //   shanba  20:00 — faqat haftalik hisobot (dushanba..juma), kunlik yo'q
  //   yakshanba       — hech narsa
  //   dushanba 20:00 — kunlik (shanba+yakshanba+dushanba) [+ oylik, agar oy shu uch kun ichida tugagan bo'lsa]
  //   seshanba..juma  — odatdagidek
  const bayram = BAYRAM[bugun] || '';
  if (hk === 0 && !bayram && !opt.quruq && !opt.korsat) return { yuborilmadi: 'yakshanba — bank ishlamaydi; bu kungi shartnoma va tushum keyingi ish kunidagi hisobotda beriladi' };
  const M = [];
  if (bayram) M.push({ nom: 'bayram tabrigi (' + bayram + ')', matn: bayramTabrik(bugun) });   // bayram kuni — faqat tabrik, hisobot keyingi ish kunida
  if (!bayram && !shanba) { const bosh = davrBosh(bugun);   // oldingi dam olish va bayram kunlari shu hisobotga qo'shiladi
    M.push({ nom: 'kunlik' + (bosh !== bugun ? ' (' + dmy(bosh) + ' dan beri)' : ''), matn: await kunlikMatn(bugun, bosh) });
    // oylik — oy qamrab olingan kunlar ichida tugagan bo'lsa (oy oxiri dam olish/bayram kuniga to'g'ri kelsa — keyingi ish kunida, o'sha oy uchun)
    let oyKun = ''; for (let d = bosh; ; d = kunQosh(d, 1)) { if (kunQosh(d, 1).slice(8) === '01') oyKun = d; if (d === bugun) break; }
    if (oyKun) M.push({ nom: 'oylik' + (oyKun === bugun ? '' : ' (oy ' + dmy(oyKun) + ' da tugadi)'), matn: await oylikMatn(oyKun) });
  }
  // haftalik — shanba kuni kechqurun, dushanbadan jumagacha (shanbaning o'zi kirmaydi)
  if ((shanba && !bayram) || opt.quruq) M.push({ nom: 'haftalik (dushanba–juma)' + (shanba ? '' : ' — NAMUNA: faqat shanba kuni yuboriladi'), matn: await haftalikMatn(kunQosh(bugun, shanba ? -1 : -(((hk + 1) % 7) || 7))) });
  if (opt.quruq && !M.some(z => /^kunlik/.test(z.nom))) M.unshift({ nom: 'kunlik — NAMUNA: shanba/bayram kuni yuborilmaydi', matn: await kunlikMatn(bugun, bugun) });
  if (opt.quruq && !M.some(z => /^oylik/.test(z.nom))) M.push({ nom: 'oylik — NAMUNA: faqat oy tugagan kuni yuboriladi', matn: await oylikMatn(bugun) });
  if (opt.quruq && !bayram) M.push({ nom: 'bayram tabrigi — NAMUNA: faqat rasmiy bayram kunlari', matn: bayramTabrik('2026-12-08') });
  if (opt.quruq) return { quruq: true, xabarlar: M.map(z => ({ kimga: 'GURUH (tgGuruh_) — ' + z.nom, matn: z.matn })) };
  // 09.12.2026 DIREKTOR QARORI: pauza holatida hisobot guruhga ketmaydi — direktorga «📤 Гуруҳга юбориш» tugmasi bilan boradi (lib/tg_hisobot.js)
  const HS = require('./tg_hisobot');
  if (opt.korsat || !(await HS.avtoYoqilgan())) return HS.oldinKorsat(kod, bugun, M);
  // eski tizim: birinchi xatoda to'xtaydi (trigger xato). Bu yerda: hech biri ketmagan bo'lsa — xato (jadval 1 daqiqadan keyin qayta uradi); qismi ketgan bo'lsa — qayta yuborilmaydi
  let ok = 0; const xato = [];
  for (const z of M) { try { await koprik.chaqir('koprikTgGuruh', kod, [z.matn]); ok++; } catch (e) { if (!ok) throw e; xato.push(z.nom + ': ' + e.message); } }
  return { yuborildi: M.map(z => z.nom).slice(0, ok).join(', '), xato: xato.length ? xato.join('; ') : undefined };
}

// ------------------------------------------------------------------ zaxiraKunlik (Zaxira.gs) — Koprik v1.16 orqali
async function zaxiraKunlik(kod, opt = {}) {
  // 02.11.2026: arxiv yoniq bo'lsa — server o'zi: AKS_BAZA (xlsx) «AKS ARXIV / 99 ZAXIRA» ga (30 kun) va serverdagi fayllar «SERVER NUSXA» ga (fonda)
  const ARX = require('./arxiv');
  if (await ARX.yoniq()) {
    if (opt.quruq) return { quruq: true, xabarlar: [], sabab: 'arxiv yoniq — AKS_BAZA nusxasi server orqali «AKS ARXIV / 99 ZAXIRA» ga (quruq sinovda olinmaydi)' };
    const r = await ARX.zaxira();
    ARX.nusxa().then(n => console.log(new Date().toISOString(), 'server fayllari nusxasi:', JSON.stringify(n))).catch(e => console.error('server fayllari nusxasi:', e.message));
    return { nom: r.nom, arxiv: true };
  }
  const { verOk } = require('./versiya');
  const v = await koprik.chaqir('koprikVersiya', kod, []);
  if (!verOk(v, '1.16')) throw new Error('Koprik ' + v + ' — zaxira uchun v1.16 kerak (koprikZaxira)');
  if (opt.quruq) return { quruq: true, xabarlar: [], sabab: 'Koprik ' + v + ' ✅ — zaxira olishga tayyor (quruq sinovda nusxa olinmaydi; haqiqiy sinov: aks-vaqt hozir zaxira_kunlik)' };
  const r = await koprik.chaqir('koprikZaxira', kod, [], { muddat: 300000, urinish: 1 });
  return { nom: r && r.nom };
}

module.exports = { yuristKunlik, taminotEslatma, kechkiHisobot, zaxiraKunlik, hisob09b };
