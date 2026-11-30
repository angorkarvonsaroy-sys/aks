// AKS TIZIM — 👥 XODIMNING QO'SHIMCHA RAQAMI (direktor qarori 01.12.2026).
// Muammo: xodimga xabar faqat bitta qurilmaga borardi. Sharipov G'ayrat planshetda ishlaydi — qo'lida telefoni bo'lganda
//   xabarni ko'rmay qolardi. Endi har xodimga IKKINCHI raqam qo'shiladi va xabar IKKALA joyga ham boradi.
// Tartib: (1) direktor ilovada Huquqlar → xodim → «Qo'shimcha raqam» ga raqamni yozadi (07_Xodimlar V ustuni);
//   (2) xodim O'SHA telefondan botni ochib «📱 Raqamni yuborish» ni bosadi; (3) bot chat ID ni W ustuniga yozadi;
//   (4) shundan keyin xodimga ketadigan har bir Telegram xabari ikkala raqamga ham boradi (api/koprik.js chaqir — bitta joy).
// XAVFSIZLIK: qo'shimcha raqam FAQAT XABAR OLADI. U bilan tizimga kirish, PIN qo'yish, kod olish yo'q — telefon
//   yo'qolsa yoki boshqa odam qo'liga o'tsa, tizimga yo'l ochilmasin. Kirish faqat asosiy raqamda qoladi.
// Direktor raqamni o'chirsa — W (chat ID) ham o'chadi, eski qurilma xabar olmay qoladi.
'use strict';
const V = require('./varaq');

const T07 = '07_Xodimlar';
const I_FISH = 1, I_TEL = 5, I_HOLAT = 10, I_TG = 20, I_QTEL = 21, I_QTG = 22;   // 0 dan: B, F, K, U, V, W
const U_QTEL = 22, U_QTG = 23;                                                   // 1 dan (G.xomYoz uchun): V, W
const KESH_MS = 60000;

const s = v => String(v == null ? '' : v);
const telNorm = t => { let d = s(t).replace(/\D/g, ''); if (d.length === 12 && d.startsWith('998')) d = d.slice(3); return d; };
const idNorm = v => s(v).trim().replace(/\.0$/, '');   // jadvalda Telegram ID son bo'lib yozilgan bo'lsa «.0» qo'shiladi

let kesh = { vaqt: 0, juft: {}, teskari: {} };
// asosiy Telegram ID → qo'shimcha Telegram ID (va teskarisi — qo'shimchaga kelgan xabarni ikki marta yubormaslik uchun)
async function xarita() {
  if (Date.now() - kesh.vaqt < KESH_MS) return kesh;
  const juft = {}, teskari = {};
  try {
    for (const z of await V.qatorlar(T07)) {
      const tg = idNorm(z.x[I_TG]), qtg = idNorm(z.x[I_QTG]);
      if (!tg || !qtg || tg === qtg) continue;
      if (s(z.x[I_HOLAT]).trim() !== 'Ishlayapti') continue;
      juft[tg] = qtg; teskari[qtg] = tg;
    }
    kesh = { vaqt: Date.now(), juft, teskari };
  } catch (e) { console.error('qosh_raqam xarita:', e.message); }
  return kesh;
}
function keshTashla() { kesh.vaqt = 0; }

// Shu Telegram ID ga tegishli QO'SHIMCHA ID (bo'lmasa bo'sh). Qo'shimchaning o'ziga yuborilganda — bo'sh (takror bo'lmasin).
async function qoshId(tg) { const t = idNorm(tg); if (!t) return ''; const k = await xarita(); return k.teskari[t] ? '' : (k.juft[t] || ''); }

// Raqam bo'yicha xodim: qo'shimcha raqami (V) shu raqam bo'lgan, ishlayotgan xodim
async function qoshXodim(tel) {
  const t = telNorm(tel); if (t.length !== 9) return null;
  for (const z of await V.qatorlar(T07)) {
    if (telNorm(z.x[I_QTEL]) !== t) continue;
    if (s(z.x[I_HOLAT]).trim() !== 'Ishlayapti') continue;
    return { qator: z.n, fish: s(z.x[I_FISH]).trim(), tel: s(z.x[I_TEL]).trim(), tg: idNorm(z.x[I_TG]), qoshTel: t, qoshTg: idNorm(z.x[I_QTG]) };
  }
  return null;
}

module.exports = { qoshId, qoshXodim, xarita, keshTashla, telNorm, idNorm, T07, I_QTEL, I_QTG, U_QTEL, U_QTG };
