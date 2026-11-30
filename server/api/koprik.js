// AKS TIZIM — eski tizimga (Apps Script) ko'prik. Serverda hali yozilmagan amallar shu orqali eski kodda bajariladi.
// Server tomonida: BRIDGE_URL (…/exec) va BRIDGE_SECRET (.env). Apps Script tomonida: Koprik.gs (doPost) + Script Properties BRIDGE_SECRET.
//
// Google bir vaqtda ko'p so'rov kelsa (bosh sahifa 15+ bo'limni birdan so'raydi) JSON o'rniga xato SAHIFASI (HTML, 200/404)
// qaytaradi. Shuning uchun: (1) Google'ga bir vaqtda ko'pi bilan NAVBAT ta so'rov boradi, qolganlari kutadi;
// (2) HTML/404/429/5xx kelsa so'rov 2 marta qayta uriniladi; (3) har urinish 70 soniyadan oshsa uziladi.
'use strict';
const env = require('../lib/env');

const NAVBAT = 4;            // Google'ga bir vaqtda ketadigan so'rovlar soni
const URINISH = 3;           // jami urinishlar
const MUDDAT_MS = 70000;     // bitta urinish uchun (katta fayl yuborilsa — har MB ga +3 s)

let band = 0;
const kutayotganlar = [];
function joyOl() { return new Promise(res => { if (band < NAVBAT) { band++; res(); } else kutayotganlar.push(res); }); }
function joyBer() { const k = kutayotganlar.shift(); if (k) k(); else band--; }

function bor() { return !!(env.bridgeUrl && env.bridgeSecret); }

class Vaqtinchalik extends Error {}   // qayta urinsa bo'ladigan xato

async function birUrinish(tana, opt) {
  const ac = new AbortController();
  const muddat = ((opt && opt.muddat) || MUDDAT_MS) + Math.round(tana.length / 1048576) * 3000;
  const t = setTimeout(() => ac.abort(), muddat);
  let r, matn;
  try {
    r = await fetch(env.bridgeUrl, {
      method: 'POST', redirect: 'follow', signal: ac.signal,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },   // Apps Script: preflight bo'lmasin
      body: tana,
    });
    matn = await r.text();
  } catch (e) {
    throw new Vaqtinchalik(e.name === 'AbortError' ? 'Eski tizim ' + Math.round(muddat / 1000) + ' soniyada javob bermadi' : 'Eski tizimga ulanib bo\'lmadi: ' + e.message);
  } finally { clearTimeout(t); }
  let j;
  try { j = JSON.parse(matn); } catch (e) { j = null; }
  if (!j || typeof j !== 'object') {
    const qisqa = matn.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
    throw new Vaqtinchalik('Eski tizim javobi tushunarsiz (' + r.status + '): ' + qisqa);
  }
  if (!j.ok) throw new Error(j.xato || 'Eski tizimda xato');
  return j.r;
}

// Har bir eski tizim chaqiruvi rpc_jurnal ga (qayerda = 'eski') — server ichidan ketganlari ham (aks-bugun koprik: haqiqiy ko'chirish navbati)
function jurnal(fn, ms, ok, xato, qayerda) {
  if (fn === 'koprikVersiya') return;
  try { require('../lib/db').q('INSERT INTO rpc_jurnal (fn, qayerda, ms, ok, xato) VALUES ($1,$2,$3,$4,$5)', [String(fn).slice(0, 80), qayerda || 'eski', ms, ok, xato ? String(xato).slice(0, 300) : null]).catch(() => {}); } catch (e) { }
}
// fn — eski tizimdagi funksiya nomi; kod — xodimning kirish kodi (sessiyasiz); args — qolgan argumentlar;
// opt — { muddat: ms, urinish: n } (uzoq fon ishlari: masalan eski qaytaHujjatlar 40–70 s — bitta urinish, takror chaqirilsa Drive'da nusxalar ko'payadi)
// 01.12.2026 direktor qarori: xodimga ketadigan Telegram xabari uning QO'SHIMCHA raqamiga ham boradi (lib/qosh_raqam.js).
// Shu yerda — bitta joyda, shuning uchun ertalabki topshiriq, 17:00 hisoboti, xat ogohlantirishi va boshqa hamma xabar
// o'zi ikkala qurilmaga ketadi; har bir xabarni alohida tuzatish kerak emas. Qo'shimcha yuborish xato bersa — e'tiborsiz
// (asosiy xabar allaqachon ketgan, uni to'xtatib bo'lmaydi).
async function chaqir(fn, kod, args, opt) {
  const r = await chaqirBir(fn, kod, args, opt);
  if (fn === 'koprikTgChat' && !(opt && opt.qoshYoq) && args && args[0]) {
    try {
      const QR = require('../lib/qosh_raqam');
      const q2 = await QR.qoshId(args[0]);
      if (q2) chaqirBir(fn, kod, [q2, args[1]], Object.assign({}, opt, { qoshYoq: true }))
        .catch(e => console.error('qosh raqam (' + q2 + '):', e.message));
    } catch (e) { console.error('qosh raqam:', e.message); }
  }
  return r;
}

async function chaqirBir(fn, kod, args, opt) {
  // 23.10.2026 Telegram 2-qadam: tg* funksiyalar serverning o'zidan (lib/telegram.js) — bayroq yozuv_yondi:tg va TG_TOKEN bo'lsa; aks holda avvalgidek Koprik
  const TG = require('../lib/telegram');
  if (TG.KOPRIK_ORNI[fn] && (await TG.serverda(fn))) { const t0 = Date.now(); let koprikka = false;
    try { const r = await TG.koprikOrni(fn, args); if (r && r.koprikka) koprikka = true; else { jurnal(fn, Date.now() - t0, true, null, 'tg'); return r; } } catch (e) { jurnal(fn, Date.now() - t0, false, e.message, 'tg'); throw e; }
    if (koprikka) jurnal(fn, Date.now() - t0, true, 'fayl robotga ko\'rinmadi → Koprik', 'tg');   // davom — eski Koprik (direktor hisobi faylni ko'radi)
  }
  if (!bor()) throw new Error('Bu amal («' + fn + '») hali serverga ko\'chirilmagan, eski tizim ko\'prigi esa sozlanmagan.');
  eskiXabar(fn);
  const tana = JSON.stringify({ s: env.bridgeSecret, fn, kod, args: args || [] });
  const t0 = Date.now();
  await joyOl();
  try {
    let oxirgi;
    const UR = (opt && opt.urinish) || URINISH;
    for (let i = 1; i <= UR; i++) {
      try { const r = await birUrinish(tana, opt); jurnal(fn, Date.now() - t0, true); ikkiKeyin(fn); return r; }
      catch (e) {
        if (!(e instanceof Vaqtinchalik)) { jurnal(fn, Date.now() - t0, false, e.message); throw e; }
        oxirgi = e;
        if (i < UR) await new Promise(r => setTimeout(r, 1500 * i));
      }
    }
    jurnal(fn, Date.now() - t0, false, oxirgi.message);
    throw new Error(oxirgi.message + (UR > 1 ? ' (' + UR + ' urinishdan keyin)' : ''));
  } finally { joyBer(); }
}

// 02.11.2026: eski tizimga AMAL borsa (koprik* yordamchilari — Drive / Telegram / sozlama — emas) — direktorga xabar,
// har amal uchun soatiga ko'pi bilan bitta. Hamma yozuv bayroqlari yoniq va standart holat kodda (lib/bayroq.js) — bunday chaqiruv bo'lmasligi kerak:
// bo'lsa — bayroq ataylab o'chirilgan yoki server amalni bajara olmay eski tizimga uzatgan. bekorTasdiq / bekorQaytarish — ataylab eski tizimda (bekor_tasdiq).
// 02.11 (kechqurun): shartnomaPdf / ijaraPdf / qaytaHujjatlar endi ro'yxatda YO'Q — PDF ning Drive nusxasini server o'zi qo'yadi (lib/arxiv.js);
// ular eski tizimga borsa — arxiv o'chiq yoki ulanish fayli yo'q (aks-arxiv).
const ESKI_ODATIY = new Set(['topRoyxat', 'qadamVersiya', 'bekorTasdiq', 'bekorQaytarish']);
function eskiXabar(fn) {
  if (/^koprik/.test(fn) || ESKI_ODATIY.has(fn)) return;
  try {
    const { redis } = require('../lib/db');
    redis.set('eski_xabar:' + fn, '1', 'EX', 3600, 'NX').then(ok => ok && require('../lib/telegram').direktor('⚠️ <b>Amal eski tizim orqali bajarildi:</b> <code>' + String(fn).replace(/[<>&]/g, '') +
      '</code>\nServer bu amalni o\'zi bajarmadi. Sababini aniqlash uchun serverda: <code>aks-bugun eski 3</code> va <code>aks-bayroq</code> — natijani Claude\'ga ko\'rsating.\n(Shu amal bo\'yicha xabar soatiga ko\'pi bilan bitta.)'))
      .catch(e => console.error('eski tizim xabari:', e.message));
  } catch (e) { }
}

// 3-bosqich: eski tizim jadvalga yozgan ustunlar «baza» ga ham (lib/ikki_yozuv.js KOPRIK_TORT; bayroq ikki_yozuv_yondi o'chiq bo'lsa — hech narsa). Kutilmaydi.
function ikkiKeyin(fn) { try { const IK = require('../lib/ikki_yozuv'); if (IK.KOPRIK_TORT[fn]) IK.koprikdanKeyin(fn).catch(e => console.error('ikki yozuv (koprik ' + fn + '):', e.message)); } catch (e) { } }

function holat() { return { band, navbatda: kutayotganlar.length, navbat: NAVBAT }; }

module.exports = { bor, chaqir, holat };
module.exports._ichki = { eskiXabar, ESKI_ODATIY };
