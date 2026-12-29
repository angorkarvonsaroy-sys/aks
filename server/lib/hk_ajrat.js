// AKS TIZIM — 💬 Hisob-kitob: gapdan pul yozuvini ajratish, Claude'SIZ (24.12.2026).
// Ikki vazifasi bor: 1) Claude ulanmagan yoki javob bermagan paytda oyna ishlab turaversin; 2) Claude topgan summani tekshirish —
// matnda bunday raqam bo'lmasa, yozuvga «tekshiring» belgisi qo'yiladi (raqamlar shu yerdagi `summalar` bilan solishtiriladi).
// Ehtiyotkor: yo'nalishi aniq bo'lmasa taxmin qilmaydi — «noaniq» qaytaradi, odam o'zi tugma bilan tanlaydi.
'use strict';
const ISM = require('./ism');

const apos = t => String(t == null ? '' : t).replace(/[ʻʼ‘’`´]/g, "'").replace(/\u00a0/g, ' ');
const lot = t => apos(ISM.lotinga(apos(t)));

// ---------------------------------------------------------------- so'z bilan yozilgan son
const SON = { nol: 0, bir: 1, bitta: 1, ikki: 2, ikkita: 2, uch: 3, "to'rt": 4, tort: 4, besh: 5, olti: 6, yetti: 7, etti: 7, sakkiz: 8, "to'qqiz": 9, toqqiz: 9,
  "o'n": 10, on: 10, yigirma: 20, "o'ttiz": 30, ottiz: 30, qirq: 40, ellik: 50, oltmish: 60, yetmish: 70, sakson: 80, "to'qson": 90, toqson: 90 };
const DARAJA = { yuz: 100, ming: 1e3, mln: 1e6, million: 1e6, milion: 1e6, millon: 1e6, mlrd: 1e9, milliard: 1e9, miliard: 1e9 };
const QOSHIMCHA = "(?:dan|ga|ni|ning|da|lik|lab|ta|tacha|cha|si|i|gina|ini|idan|iga)?";
const DOLLAR = /^(\$|usd|dollar|dollor|dolar|dolr)/, SOM = /^(so'm|som|sum|so'mm|uzs)/;

// token: {t matn, b boshi, o oxiri, son?, daraja?, val?}
function tokenlar(m) {
  const L = []; const re = /\$|\d[\d .,]*\d|\d|[a-z']+(?:\/[a-z0-9]+)*/g; let k;
  while ((k = re.exec(m))) {
    let t = k[0], b = k.index;
    if (/^\d/.test(t)) {
      // «27/999», «F-9-99», «14.12.2026», «90 123 45 67» — pul emas
      const old = m.slice(Math.max(0, b - 2), b), key = m.slice(b + t.length, b + t.length + 2);
      const son = raqam(t);
      if (son === null || /[a-z]-$|-$|\/$|№\s?$|#$/.test(old) || /^\/|^-\d|^\s?%|^-(?:shartnoma|do|yil|dek|yan|noy)/.test(m.slice(b + t.length, b + t.length + 12)) || /^\/|^%/.test(key)) { L.push({ t, b, o: b + t.length, yoq: 1 }); continue; }
      if (Array.isArray(son)) { son.forEach(z => L.push({ t: z.t, b: b + z.i, o: b + z.i + z.t.length, son: z.son })); continue; }
      L.push({ t, b, o: b + t.length, son }); continue;
    }
    const z = { t, b, o: b + t.length };
    if (DOLLAR.test(t)) z.val = 'USD'; else if (SOM.test(t)) z.val = 'UZS';
    else {
      const d = new RegExp("^(" + Object.keys(DARAJA).join('|') + ")" + QOSHIMCHA + "$").exec(t);
      if (d) z.daraja = DARAJA[d[1]];
      else if (t in SON) z.son = SON[t], z.soz = 1;
      else if (/^yarim/.test(t)) z.yarim = 1;
    }
    L.push(z);
  }
  return L;
}
// «5 000 000», «5.000.000», «5,5», «5» → son; sana / telefon → null; yopishib qolgan ikki son («100 25») → bo'laklar
function raqam(t) {
  t = t.trim().replace(/[.,]+$/, '');
  if (/^\d{1,2}\.\d{1,2}\.(\d{2}|\d{4})$/.test(t)) return null;
  if (/^\d{1,3}([ .,]\d{3})+$/.test(t)) return Number(t.replace(/[ .,]/g, ''));
  if (/^\d+$/.test(t)) return Number(t);
  if (/^\d+[.,]\d{1,2}$/.test(t)) { const [a, b] = t.split(/[.,]/); return (b.length === 2 && Number(a) <= 31 && Number(b) <= 12 && Number(b) >= 1 && /\./.test(t)) ? null : Number(a + '.' + b); }
  if (/^\d{2} \d{3} \d{2} \d{2}$/.test(t)) return null;
  const B = []; const re = /\d{1,3}(?: \d{3})+(?!\d)|\d+(?:[.,]\d+)?/g; let k; while ((k = re.exec(t))) { const s = raqam(k[0]); if (typeof s === 'number') B.push({ t: k[0], i: k.index, son: s }); }
  return B.length ? B : null;
}

// matndagi hamma pul summasi: [{tiyin, valyuta, valAniq, b, o}] — valyuta aytilmagan va 1000 dan kichik son («3 ta», «5 berdim») aniq=false bilan
function summalar(matn) {
  const m = lot(matn).toLowerCase(), T = tokenlar(m), N = []; let i = 0;
  while (i < T.length) {
    let val = null, bosh = i;
    if (T[i].t === '$' && T[i + 1] && T[i + 1].son !== undefined) { val = 'USD'; i++; }
    if (T[i].son === undefined && !T[i].yarim && !(T[i].daraja >= 100 && T[i].son === undefined)) { i++; continue; }
    if (T[i].daraja && !(T[i].daraja === 100 || T[i].daraja === 1000)) { i++; continue; }   // yolg'iz «million»
    let jami = 0, bolak = 0, bor = false, daraja = false, oxir = i, oxirgiD = Infinity;
    for (; i < T.length; i++) {
      const z = T[i], old = T[i - 1];
      if (i > bosh && old && !/^[\s]*$/.test(m.slice(old.o, z.b)) && !(z.val)) break;   // orada vergul/nuqta — boshqa gap
      if (z.yoq) break;
      if (z.son !== undefined) {
        if (bor && !z.soz && !old.daraja) break;                    // ketma-ket ikki raqam — boshqa summa
        if (bor && !z.soz && old.daraja && z.son >= oxirgiD) break; // «5 mln 5 000 000»
        if (bor && jami && T[i + 1] && T[i + 1].daraja >= oxirgiD) break;   // «20 mlndan 2 mln» — ikkita summa
        bolak += z.son; bor = true; oxir = i;
      } else if (z.yarim) {                                          // «yarim million», «bir yarim mln», «5 yarim mln»
        bolak += 0.5; bor = true; oxir = i;
      } else if (z.daraja) {
        if (z.daraja === 100) { bolak = (Math.floor(bolak % 100) || 1) * 100 + (bolak - bolak % 100); daraja = true; oxir = i; bor = true; }
        else { if (z.daraja >= oxirgiD) break; jami += (bolak || 1) * z.daraja; bolak = 0; oxirgiD = z.daraja; daraja = true; bor = true; oxir = i; }
      } else if (z.val) { val = z.val; oxir = i; i++; break; }
      else break;
    }
    // «5 mln 300» — og'zaki «5 mln 300 ming»
    if (jami >= 1e6 && oxirgiD === 1e6 && bolak >= 100 && bolak < 1000 && val !== 'USD') bolak *= 1000;
    const s = jami + bolak;
    if (bor && s > 0) N.push({ tiyin: Math.round(s * 100), valyuta: val || 'UZS', aniq: !!val || daraja || s >= 1000, b: T[bosh].b, o: T[oxir].o });
    if (i === bosh) i++;
  }
  return N;
}

// ---------------------------------------------------------------- yo'nalish
const so = (m, re) => re.test(m);
const B = "(^|[^a-z'])", OX = "(?![a-z'])";
const F = {   // fe'llar — kim bajargani bilan
  menBerdim: new RegExp(B + "(berdim|bervordim|berib yubordim|berib qo'ydim|berganman|bergandim|bergan edim|topshirdim|topshirganman|tashladim|tashlab berdim|tashlab qo'ydim|tashlaganman|yubordim|yuborganman|o'tkazdim|otkazdim|o'tkazganman|to'ladim|toladim|to'laganman|qaytardim|qaytarganman|uzatdim|qoldirdim)" + OX),
  menOldim: new RegExp(B + "(oldim|olganman|olgandim|olgan edim|qabul qildim|olib qo'ydim)" + OX),
  menSarf: new RegExp(B + "(sotib oldim|xarajat qildim|ishlatdim|sarfladim|xarid qildim|ishlatganman|to'ladim|toladim|to'lab yubordim|to'lab berdim)" + OX),
  senBerding: new RegExp(B + "(berding|berdingiz|bergansan|bergansiz|topshirding|topshirdingiz|tashlading|tashladingiz|yubording|yubordingiz|qaytarding|qaytardingiz|o'tkazding|o'tkazdingiz)" + OX),
  senOlding: new RegExp(B + "(olding|oldingiz|olgansan|olgansiz|olganding|olgandingiz)" + OX),
  buyruq: new RegExp(B + "(ber|bering|bergin|beringlar|bervor|bervoring|berib yubor|tashla|tashlang|tashlagin|tashlab ber|tashlab qo'y|tashlab qo'ying|o'tkaz|otkaz|o'tkazing|o'tkazgin|to'la|to'lang|to'lagin|topshir|topshiring|topshirgin|yubor|yuboring|yuborgin|berib qo'y|berib qo'ying|berib tur|olib ber|olib bering)" + OX + "(?!\\s*\\?)"),
  savol: /\?|(^|[^a-z'])(qancha|nechta|necha|kimga|qachon|nimaga|qoldimi|bormi|berdimi|berdingmi|berdingizmi|hisobla|ko'rsat)(?![a-z'])/,
};
// «X ga» / «X dan» — uchinchi tomon ismi (asl yozilishida)
const OLMOSH = /^(men|sen|siz|biz|u|bu|shu|o'sha|mana|o'z|kim|hamma|nima|qay|ana|pul|so'm|som|dollar|ming|million|mln|kecha|bugun|ertaga|hozir|naqd|karta|plastik|yan)/;
const SHERIK = { d: /^(buxgalter|kassir|azim)/, b: /^(direktor|rahbar|kamol)/ };   // o'zaro ikki kishidan biri atab yozilsa
function tomonOl(matn, qosh, kim) {
  const a = apos(matn), re = new RegExp("([\\p{L}][\\p{L}'.\\-]*(?:\\s+(?:aka|opa|uka|akam|usta))?)" + (qosh === 'ga' ? "(?:ga|ka|qa|га|ка|қа)" : "(?:dan|дан)") + "(?![\\p{L}'])", 'giu');
  let k, topildi = '';
  while ((k = re.exec(a))) {
    const s = lot(k[1]).toLowerCase(); if (s.length < 2 || OLMOSH.test(s) || s in SON || s in DARAJA || /^\d/.test(s)) continue;
    if (SHERIK[kim].test(s)) return { sherik: true, nom: k[1] };
    // oldidagi so'z ham ism bo'lishi mumkin: «Jamoliddin yuristga», «Sardor akaga»
    const old = /([\p{L}][\p{L}']*)\s+$/u.exec(a.slice(0, k.index)); let nom = k[1];
    if (old && /^\p{Lu}/u.test(old[1]) && !OLMOSH.test(lot(old[1]).toLowerCase()) && !(lot(old[1]).toLowerCase() in SON) && !(lot(old[1]).toLowerCase() in DARAJA)) nom = old[1] + ' ' + nom;
    if (qosh === 'ga' && !topildi) topildi = nom; else if (!topildi) topildi = nom;
  }
  return topildi ? { nom: topildi } : null;
}

function yonalish(gap, kim) {   // kim: 'd' | 'b' → {tur, tomon, reja}
  const m = ' ' + lot(gap).toLowerCase().replace(/\s+/g, ' ') + ' ';
  const ga = tomonOl(gap, 'ga', kim), dan = tomonOl(gap, 'dan', kim);
  const senga = so(m, /[^a-z'](senga|sizga)[^a-z']/) || !!(ga && ga.sherik), menga = so(m, /[^a-z'](menga|manga|mengayam)[^a-z']/);
  const sendan = so(m, /[^a-z'](sendan|sizdan)[^a-z']/) || !!(dan && dan.sherik), mendan = so(m, /[^a-z'](mendan|mandan)[^a-z']/);
  const uchGa = ga && !ga.sherik ? ga.nom : '', uchDan = dan && !dan.sherik ? dan.nom : '';
  const bank = so(m, /[^a-z'](bankka|hisob raqam\w*|raschyot\w*|kassaga)[^a-z']/);
  const oz = kim === 'd' ? { menSherikka: 'd_b', sherikMenga: 'b_d' } : { menSherikka: 'b_d', sherikMenga: 'd_b' };
  const Y = (tur, tomon, reja) => ({ tur, tomon: tomon || '', reja: !!reja });
  const buxSarf = kim === 'b';
  if (so(m, F.menSarf) && !senga && buxSarf) return Y('chiqim', bank ? 'Bank' : uchGa);
  if (so(m, F.menBerdim)) {
    if (senga) return Y(oz.menSherikka);
    if (buxSarf && (bank || uchGa)) return Y('chiqim', bank ? 'Bank' : uchGa);
    if (!uchGa && !bank && kim === 'd') return Y('d_b');            // direktor «5 mln berdim» — suhbat faqat buxgalter bilan
    return Y('noaniq', uchGa);
  }
  if (so(m, F.menOldim)) {
    if (sendan) return Y(oz.sherikMenga);
    if (buxSarf && uchDan) return Y('kirim', uchDan);
    return Y('noaniq', uchDan);
  }
  if (so(m, F.senBerding)) {
    if (menga) return Y(oz.sherikMenga);
    if (kim === 'd' && (uchGa || bank)) return Y('chiqim', bank ? 'Bank' : uchGa);
    if (kim === 'b' && !uchGa) return Y('d_b');
    return Y('noaniq', uchGa);
  }
  if (so(m, F.senOlding)) {
    if (mendan) return Y(oz.menSherikka);
    if (kim === 'd' && uchDan) return Y('kirim', uchDan);
    return Y('noaniq', uchDan);
  }
  if (so(m, F.buyruq)) {
    if (menga) return Y(oz.sherikMenga, '', true);
    if (kim === 'd' && (uchGa || bank)) return Y('chiqim', bank ? 'Bank' : uchGa, true);
    return Y('noaniq', uchGa);
  }
  return Y('noaniq', uchGa || uchDan);
}

const shaklOl = m => /naqd|naxt/.test(m) ? 'naqd' : /plastik|karta|payme|click/.test(m) ? 'karta' : /bank|pereve?chis|hisob raqam/.test(m) ? 'bank' : '';
function egasiOl(gap) { const k = /([\p{L}][\p{L}']*(?:\s+(?:aka|opa))?)(?:ning|нинг|ni|ни)\s+(?:puli|pulini|pulidan|пули|пулини|пулидан)(?![\p{L}])/iu.exec(apos(gap)); return k && !OLMOSH.test(lot(k[1]).toLowerCase()) ? k[1] : ''; }

// matn → { turi, yozuvlar:[{tur,tiyin,valyuta,tomon,egasi,egasi2,nima,shakl,reja,shubha}] }
function ajrat(matn, kim) {
  const toliq = String(matn || '').replace(/\s+/g, ' ').trim(), m = lot(toliq).toLowerCase(), H = summalar(toliq).filter(x => x.aniq);
  if (!H.length) return { turi: so(m, F.savol) || /(^|[^a-z'])(nima|necha|jami|hisobot|qoldiq)/.test(m) ? 'savol' : 'gap', yozuvlar: [] };
  if (so(m, F.savol) && !so(m, F.menBerdim) && !so(m, F.menOldim)) return { turi: 'savol', yozuvlar: [] };
  // har summa o'z bo'lagida: ajratuvchi — vergul, nuqta, «va», «keyin». Fe'li yo'q bo'lak keyingi/oldingi fe'lni oladi
  const kes = [0]; for (let i = 1; i < H.length; i++) { const ora = m.slice(H[i - 1].o, H[i].b), z = /[,;.!\n]|\s(?:va|keyin|yana|undan)\s/.exec(ora); kes.push(z ? H[i - 1].o + z.index + 1 : H[i].b); } kes.push(m.length + 1);
  const bir = m.length === toliq.length;   // kirill matnda uzunlik farq qiladi — bo'laklash faqat uzunlik teng bo'lsa
  const umumiy = yonalish(toliq, kim);
  const Y = H.map((h, i) => {
    const gap = H.length > 1 ? (bir ? toliq : m).slice(kes[i], kes[i + 1]) : toliq;
    let y = yonalish(gap, kim);
    // «Sardorga 5 mln, Botirga 2 mln berdim» — fe'l faqat oxirida: birinchi bo'lak ham shu fe'l bilan
    if (y.tur === 'noaniq' && H.length > 1 && umumiy.tur !== 'noaniq' && (!y.tomon || umumiy.tomon)) y = { tur: umumiy.tur, tomon: y.tomon || umumiy.tomon, reja: umumiy.reja };
    return { tur: y.tur, tiyin: h.tiyin, valyuta: h.valyuta, tomon: y.tomon, egasi: egasiOl(gap), egasi2: '', nima: gap.replace(/^[\s,;.]+|[\s,;.]+$/g, '').slice(0, 300), shakl: shaklOl(lot(gap).toLowerCase()), reja: y.reja, shubha: '' };
  });
  return { turi: Y.every(y => y.reja) ? 'topshiriq' : 'yozuv', yozuvlar: Y };
}

module.exports = { ajrat, summalar, yonalish, tomonOl, lot };
