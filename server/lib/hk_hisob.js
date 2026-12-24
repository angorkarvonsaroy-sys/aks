// AKS TIZIM — 💬 Hisob-kitob: ARIFMETIKA (24.12.2026). Faqat shu yerda hisoblanadi — Claude hech qachon qo'shib-ayirmaydi.
// Qoldiq = buxgalterning qo'lida turgan, direktor oldida hisob berishi kerak bo'lgan pul. Manfiy bo'lsa — direktor buxgalterga berishi kerak.
// Hamma summa butun «tiyin»da (× 100). Hisobga faqat TASDIQLANGAN yozuv kiradi.
'use strict';

const ISHORA = { d_b: 1, kirim: 1, bosh_b: 1, b_d: -1, chiqim: -1, bosh_d: -1, kochir: 0, noaniq: 0 };
const VAL = ['UZS', 'USD'];
const n = v => Number(v);

// yozuvning qoldiqqa ta'siri (tiyin). Bekor qiluvchi (storno) — teskari ishora
const tasir = y => { const t = (ISHORA[y.tur] || 0) * n(y.tiyin); return y.storno_id ? -t || 0 : t; };
const kalit = t => String(t || '').toLowerCase().replace(/[ʻʼ‘’`']/g, "'").replace(/\s+/g, ' ').trim();

// Y: [{id, tur, tiyin, valyuta, egasi, egasi2, storno_id, reja, holat}] → qoldiq, kutayotgan, kimning puli
function hisobla(Y) {
  const Q = {}, K = {}, E = {};
  VAL.forEach(v => { Q[v] = 0; K[v] = 0; E[v] = {}; });
  let kutmoqda = 0, topshiriq = 0;
  for (const y of Y) {
    const v = y.valyuta;
    if (y.reja) { if (y.holat === 'kutmoqda') topshiriq++; continue; }
    const t = tasir(y);
    if (y.holat === 'kutmoqda') { kutmoqda++; K[v] += t; continue; }
    if (y.holat !== 'tasdiq') continue;
    Q[v] += t;
    const qosh = (nom, s) => { const k = kalit(nom); const o = E[v][k] || (E[v][k] = { nom: String(nom || '').trim(), tiyin: 0 }); o.tiyin += s; };
    if (y.tur === 'kochir') { const s = (y.storno_id ? -1 : 1) * n(y.tiyin); qosh(y.egasi, -s); qosh(y.egasi2, s); }
    else qosh(y.egasi, t);
  }
  const egalar = [];
  VAL.forEach(v => Object.values(E[v]).filter(z => z.tiyin !== 0).sort((a, b) => Math.abs(b.tiyin) - Math.abs(a.tiyin)).forEach(z => egalar.push({ nom: z.nom, valyuta: v, tiyin: z.tiyin })));
  return { qoldiq: Q, kutayotgan: K, kutmoqda, topshiriq, egalar };
}

// savol bo'yicha tanlab qo'shish: { tur:[], tomon, egasi, soz, dan, gacha, valyuta } — faqat tasdiqlanganlar; bekor qilinganlar o'zini yopadi
function tanla(Y, f) {
  f = f || {};
  const bor = (a, b) => !b || kalit(a).includes(kalit(b));
  const L = Y.filter(y => !y.reja && y.holat === 'tasdiq' && y.tur !== 'noaniq')
    .filter(y => (!f.tur || !f.tur.length || f.tur.includes(y.tur)) && bor(y.tomon, f.tomon) && bor(y.egasi + ' ' + y.egasi2, f.egasi)
      && bor([y.nima, y.tomon, y.egasi, y.egasi2].join(' '), f.soz) && (!f.dan || y.sana >= f.dan) && (!f.gacha || y.sana <= f.gacha) && (!f.valyuta || y.valyuta === f.valyuta));
  const jami = {}; L.forEach(y => { const o = jami[y.valyuta] || (jami[y.valyuta] = {}); const s = (y.storno_id ? -1 : 1) * n(y.tiyin); o[y.tur] = (o[y.tur] || 0) + s; });
  return { royxat: L, jami };
}

function pul(tiyin, valyuta) {
  const m = Math.abs(n(tiyin)), b = Math.floor(m / 100), k = m % 100;
  return (n(tiyin) < 0 ? '-' : '') + String(b).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (k ? ',' + String(k).padStart(2, '0') : '') + (valyuta === 'USD' ? ' $' : " so'm");
}

module.exports = { hisobla, tanla, tasir, pul, kalit, ISHORA, VAL };
