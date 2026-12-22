// AKS TIZIM — odam ismi va telefonini moslashuvchan solishtirish (22.12.2026, direktor so'rovi: umumiy qidiruv).
// Toza funksiyalar: bazaga murojaat yo'q. Ishlatadi: api/odam_qidir.js, api/mijoz.js (lat), api/sotuv.js (raqamlar).
//   • so'zlar tartibi ahamiyatsiz:  «Ism Familiya» = «Familiya Ism»
//   • familiya qo'shimchasi:        -ov / -ova / -ev / -eva / -ovna / -ovich bir xil hisoblanadi
//   • harflar:                      kirill = lotin, h = x, q = k, ў = o, ye = e; uzun so'zda 1–2 harf farqi kechiriladi
//   • telefon:                      998 bilan ham, usiz ham, bo'sh joy va chiziqcha bilan ham
'use strict';

// kirill → lotin, harf farqlari tenglashtiriladi (Mijoz.gs mjLat_ bilan bir xil)
const K = { 'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'yo', 'ж': 'j', 'з': 'z', 'и': 'i', 'й': 'y', 'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ф': 'f', 'х': 'x', 'ц': 'ts', 'ч': 'ch', 'ш': 'sh', 'щ': 'sh', 'ъ': '', 'ы': 'i', 'ь': '', 'э': 'e', 'ю': 'yu', 'я': 'ya', 'ў': 'o', 'қ': 'k', 'ғ': 'g', 'ҳ': 'x' };
function lat(s) {
  return String(s || '').toLowerCase().replace(/[ʻʼ'`’‘]/g, '').split('').map(c => K[c] !== undefined ? K[c] : c).join('')
    .replace(/kh/g, 'x').replace(/(^|[^sc])h/g, '$1x').replace(/q/g, 'k').replace(/\s+/g, ' ').trim();
}

// ------------------------------------------------------------------ ism
const TASHLA = new Set(['kizi', 'kiz', 'ogli', 'ogil', 'ugli', 'ugil']);   // «… qizi», «… o'g'li» — qidiruvda ahamiyatsiz
const soda = w => w.replace(/[^a-z0-9]/g, '').replace(/ts/g, 's').replace(/dj|zx/g, 'j').replace(/w/g, 'v').replace(/ye/g, 'e').replace(/iy|yi/g, 'i').replace(/([a-z])\1+/g, '$1');
const ozak = w => { const o = w.replace(/(ov|ev)(a|na|ich)?$/, ''); return o.length >= 3 ? o : w; };
// ism → [{ w: soddalashtirilgan so'z, o: o'zagi }]
function sozlar(ism) {
  return lat(ism).split(/[^a-z0-9]+/).filter(w => w && !TASHLA.has(w)).map(soda).filter(Boolean).map(w => ({ w, o: ozak(w) }));
}
// a va b orasidagi farq (harflar soni); chegaradan oshsa — chegara + 1
function farq(a, b, chegara) {
  if (Math.abs(a.length - b.length) > chegara) return chegara + 1;
  let old = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const yangi = [i]; let eng = i;
    for (let j = 1; j <= b.length; j++) { yangi[j] = Math.min(old[j] + 1, yangi[j - 1] + 1, old[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (yangi[j] < eng) eng = yangi[j]; }
    if (eng > chegara) return chegara + 1;
    old = yangi;
  }
  return old[b.length];
}
// q — yozilgan so'z, c — bazadagi so'z. 0 — mos emas; 10 — aynan; TAXMIN va undan past — harf farqi bilan
const TAXMIN = 5;
function sozMos(q, c) {
  if (q.w === c.w) return 10;
  if (q.w.length >= 3 && q.o === c.o) return 9;
  if (c.w.startsWith(q.w)) return 8;
  if (q.w.length >= 3 && c.w.includes(q.w)) return 6;
  if (q.o.length < 5) return 0;
  const chegara = q.o.length >= 8 ? 2 : 1;
  if (q.o[0] !== c.o[0] && q.o.length < 7) return 0;   // qisqa so'zda birinchi harf ham boshqa bo'lsa — boshqa ism
  if (farq(q.o, c.o, chegara) <= chegara) return TAXMIN;
  if (c.o.length > q.o.length && farq(q.o, c.o.slice(0, q.o.length), 1) <= 1) return TAXMIN - 1;   // hali oxirigacha yozilmagan so'z
  return 0;
}
// Q — yozilgan so'zlar, C — bazadagi ism so'zlari (ikkalasi sozlar() natijasi). Natija: 0 — mos emas, aks holda 1..10
function ismMos(Q, C) {
  if (!C.length || Q.reduce((n, q) => n + q.w.length, 0) < 2) return 0;
  const band = new Set(); let jami = 0, topildi = 0, past = 10;
  for (const q of Q.slice().sort((a, b) => b.w.length - a.w.length)) {
    let eng = 0, k = -1;
    C.forEach((c, i) => { if (band.has(i)) return; const b = sozMos(q, c); if (b > eng) { eng = b; k = i; } });
    if (k >= 0) { band.add(k); jami += eng; topildi++; past = Math.min(past, eng); }
  }
  if (topildi === Q.length) return past <= TAXMIN ? past : jami / topildi;
  // yozuvda otasining ismi ham bor, bazada yo'q: bazadagi ism-familiyaning HAMMASI topilgan bo'lsa — mos
  if (topildi === C.length && topildi >= 2) return Math.min(past, 7);
  // qo'shilib yoki ajratib yozilgan ism («Abdu Rahmon» = «Abdurahmon»)
  const qb = Q.map(q => q.w).join(''), cb = C.map(c => c.w).join('');
  return qb.length >= 5 && cb.includes(qb) ? 7 : 0;
}

// ------------------------------------------------------------------ telefon
// Matndagi hamma telefon raqamlari — 9 xonali (kod + raqam), takrorsiz. Pul summasi («200 000 000») raqam deb olinmaydi.
const TEL = /(?<!\d)(?:\+?998[\s\-()]*)?((?:20|33|50|55|6\d|7\d|88|9\d)[\s\-()]*\d{3}[\s\-()]*\d{2}[\s\-()]*\d{2})(?!\d)/g;
function raqamlar(matn) {
  const o = [];
  for (const m of String(matn == null ? '' : matn).matchAll(TEL)) { const d = m[1].replace(/\D/g, ''); if (!/0{6}$/.test(d) && !o.includes(d)) o.push(d); }
  return o;
}
// yozilgan matn telefon qismimi: faqat raqam, bo'sh joy, + - ( ) va kamida 4 raqam
const telmi = q => /^[\d\s+()\-]+$/.test(q) && q.replace(/\D/g, '').length >= 4;
const telMos = (tellar, raqam) => tellar.some(t => ('998' + t).includes(raqam));

module.exports = { lat, sozlar, ismMos, raqamlar, telmi, telMos, TAXMIN };
