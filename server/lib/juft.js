// AKS TIZIM — 🚻 JUFT DO'KONLAR (direktor qarori 03.12.2026).
//
// Ba'zi do'konlar HECH QACHON alohida sotilmaydi — ular bitta butun. Birinchisi: L blokidagi hojatxona.
//   L-1-12 — ayollar hojatxonasi (♀), L-1-13 — erkaklar hojatxonasi (♂).
// Avval xaritada ikkita alohida katak bo'lib turardi: ikkitasi ikki kishiga sotilib ketishi mumkin edi.
// Endi: xaritada BITTA katak (o'rtasida chiziq, chap ♀ L-12, o'ng ♂ L-13), sotuvda BITTA do'kon,
// shartnoma ham BITTA. Narx o'zgarmaydi: 18,2 + 18,2 = 36,4 m², 1 m² — baza narxining o'zi.
//
// Qoida sotuvga ham, ijaraga ham amal qiladi. Yangi juft qo'shish — shu jadvalga bitta qator.
'use strict';

const JUFT = {
  'L-1-12': { juft: 'L-1-13', nom: 'Ҳожатхона', chapBelgi: '♀', ongBelgi: '♂',
              chapIzoh: 'Аёллар', ongIzoh: 'Эркаклар' },
};
const IKKINCHI = {};                       // ikkinchisi → asosiysi
for (const a in JUFT) IKKINCHI[JUFT[a].juft] = a;

const s = v => String(v == null ? '' : v).trim();

const juftmi = id => !!JUFT[s(id)] || !!IKKINCHI[s(id)];
const asosiy = id => IKKINCHI[s(id)] || s(id);          // ikkinchisi berilsa — asosiysini qaytaradi
const ikkinchi = id => (JUFT[s(id)] || {}).juft || '';  // asosiysi berilsa — jufti
const malumot = id => JUFT[asosiy(id)] || null;
// Shu do'kon bilan bog'liq BARCHA id lar (juft bo'lmasa — bittasi)
const hammasi = id => { const a = asosiy(id), j = ikkinchi(a); return j ? [a, j] : [a]; };
// Hujjat va ekranda ko'rinadigan nom: «L-1-12 ва L-1-13 (Ҳожатхона)»
function nomi(id) {
  const a = asosiy(id), m = JUFT[a]; if (!m) return a;
  return a + ' ва ' + m.juft + ' (' + m.nom + ')';
}

module.exports = { JUFT, juftmi, asosiy, ikkinchi, malumot, hammasi, nomi };
