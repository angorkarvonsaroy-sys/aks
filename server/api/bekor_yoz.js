// AKS TIZIM — ✂ shartnomani bir tomonlama BEKOR QILISH so'rovi va hujjatlari serverda (Bekor.gs v25.8.5 bekorKirit / bekorQaytaYasa /
// bekorBuyruqSkan / bekorXabarnomaSkan, Qadam.gs v2.2 qadamBekorKirit bilan bir xil tekshiruvlar, xato matnlari, BQ/BX raqamlash, 06h qatori va javob).
// Hujjatlar — lib/bekor_hujjat.js (Chromium; eski Google Docs buyrug'i va xabarnomasi bilan qatorma-qator solishtirilgan).
// PDF lar avval SERVERDA saqlanadi (/opt/aks/hujjat/bekor/<yil>/…), 06h «Buyruq_PDF» / «Xabarnoma_PDF» = «SRV:<yo'l>» — xodim darhol oladi.
// Word (.docx) nusxasi ham serverda (lib/bekor_word.js — Google eksporti bilan bir xil tuzilish), 06h P / R = «SRV:<yo'l>» — «Word» tugmasi darhol.
// Keyin fonda eski tizim (Koprik koprikBekorSaqla) shu fayllarni direktorning Drive'iga — «AKS TIZIM / 07 BEKOR QILISH / <yil>» — qo'yadi
// (v1.10: serverdagi Word faylining o'zi; v1.9: Word o'rniga Google Doc'ni eski bekorBuyruq_ / bekorXabarnoma_ yasaydi); 06h O–R ga Drive ID lar
// yoziladi, «Word» baribir serverdagi nusxadan beriladi (Redis xat_srv:<Drive ID>). Direktor tasdig'i / rad etish / qaytarish va 17:15 nazorati — hali eski tizimda.
// Yoqilishi: Redis yozuv_yondi:bekor («aks-yozuv-sinov bekor») va Koprik ≥ 1.9. Aks holda — eski tizim.
'use strict';
const BQ = require('../lib/bayroq');   // yozuv/vaqt bayroqlari — standart holat kodda (02.11.2026)
const ARX = require('../lib/arxiv');   // Drive arxivi: server o'zi yuklaydi (yozuv_yondi:arxiv), aks holda eski tizim
const fs = require('fs');
const path = require('path');
const S = require('./sessiya');
const V = require('../lib/varaq');
const G = require('../lib/google');
const env = require('../lib/env');
const koprik = require('./koprik');
const tetik = require('../lib/kozgu_tetik');
const { redis } = require('../lib/db');
const U = require('../lib/undiruv_yordam');
const XP = require('../lib/xat_pdf');
const BH = require('../lib/bekor_hujjat');
const BW = require('../lib/bekor_word');
const { xatKirill } = require('../lib/ism');
const NR = require('../lib/narx');   // 28.11.2026: bekor qilinganda baza narxi prays-listga qaytadi (praysBaza)
const pulM = n => Math.round(Number(n) || 0).toLocaleString('ru-RU').replace(/[\u00a0\u202f,]/g, ' ') + ' so\'m';
const { xodimTeng } = require('../lib/xodim');
const QY = require('./qadam_yoz')._ichki;
const XC = require('./xat_chiqar')._ichki;
const XI = require('./xat_isbot')._ichki;
const HY = require('./hujjat_yoz')._ichki;

const BEK = '06h_Bekor_sorovlari', HUJ = '06d_Hujjatlar', XAT_V = XI.XAT_V;
const BEKOR_YOPIQ = ['Bekor qilindi', 'Rad etildi', 'Qaytarildi'];
const BEKOR_SKAN_ISH_KUN = 2, BEKOR_IJARA_OGOH_KUN = 10, XAT_ESKI_CHEGARA = '2025-08-30';
const ILDIZ = env.hujjatPapka || '/opt/aks/hujjat';
const s = v => String(v == null ? '' : v);
const { yhIso, yhDmy } = BH;
const kut = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
const yangila = () => kut(tetik.varaqlarYangila([BEK]).catch(e => console.error('ko\'zgu (bekor):', e.message)), 15000);
function hozir() { const t = new Date(Date.now() + 5 * 3600 * 1000), p = n => String(n).padStart(2, '0');
  const d = p(t.getUTCDate()) + '.' + p(t.getUTCMonth() + 1) + '.' + t.getUTCFullYear() + ' ' + p(t.getUTCHours()) + ':' + p(t.getUTCMinutes());
  return { dmyHm: d, dmyHms: d + ':' + p(t.getUTCSeconds()) }; }
const harf = n => { let x = ''; while (n > 0) { const m = (n - 1) % 26; x = String.fromCharCode(65 + m) + x; n = Math.floor((n - 1) / 26); } return x; };
const kat = (qator, ustun, qiymatlar) => ({ varaq: BEK, katak: harf(ustun) + qator + (qiymatlar.length > 1 ? ':' + harf(ustun + qiymatlar.length - 1) + qator : ''), qiymat: [qiymatlar] });

// ------------------------------------------------------------------ yoqilganmi
let kv = { ver: '', t: 0 };
async function koprikVer(kod) {   // eski tizim ko'prigi versiyasi — 30 daqiqa kesh (1.9 dan past / xato bo'lsa 2 daqiqa)
  const ok = () => !!kv.ver && XC.verOk(kv.ver, '1.9');
  if (kv.t && Date.now() - kv.t < (ok() ? 30 : 2) * 60000) return kv.ver;
  try { kv = { ver: koprik.bor() ? String(await koprik.chaqir('koprikVersiya', kod, [])) : '', t: Date.now() }; } catch (e) { kv = { ver: '', t: Date.now() }; }
  return kv.ver;
}
async function koprik19(kod) { if (await require('../lib/versiya').serverOzi(['koprikBekorSaqla', 'koprikDriveSaqla'])) return true; const v = await koprikVer(kod); return !!v && XC.verOk(v, '1.9'); }    // koprikBekorSaqla
async function koprik110(kod) { if (await require('../lib/versiya').serverOzi(['koprikBekorSaqla'])) return true; const v = await koprikVer(kod); return !!v && XC.verOk(v, '1.10'); }  // koprikBekorSaqla Word (.docx) faylini qabul qiladi
async function serverda(kod) {
  try { if (!(await BQ.yozuv('bekor'))) return false; } catch (e) { return false; }
  return koprik19(kod);
}
async function eskiTizim(fn, u, args) { const r = await koprik.chaqir(fn, u.kod, args); await tetik.yangilaKut(20000); return r; }
async function bekorKirish(kodSes) {   // bekorKirish_
  const u = await S.ruxsat(kodSes);
  if (!u.admin && !u.huquq.includes('undiruv') && !u.huquq.includes('hujjat')) throw new S.Xato('Bu bo\'limga ruxsatingiz yo\'q.');
  return u;
}

// ------------------------------------------------------------------ o'qish (Google'dan YANGI — yozishdan oldin)
// 06h_Bekor_sorovlari (bekorJurnal_ — getDisplayValues)
async function bekorJurnalYangi() {
  const n = v => Number(s(v).replace(/[^\d.-]/g, '')) || 0;
  return (await HY.yangiQatorlar(BEK, 'AE')).map(({ qator, r: r0 }) => { const r = []; for (let k = 0; k < 31; k++) r.push(s(r0[k]));
    return { qator, id: r[0], no: r[1], tur: r[2], fish: r[3], dokon: r[4], sabab: r[5], holati: r[6], raqam: r[7], sana: r[8],
      shablon: r[9], jami: n(r[10]), tolangan: n(r[11]), jarima: n(r[12]), qaytar: n(r[13]),
      bPdf: r[14], bDoc: r[15], xPdf: r[16], xDoc: r[17], bSkan: r[18], usul: r[19], yetSana: r[20], pochta: r[21], xSkan: r[22],
      xatOgoh: r[23] === 'Ha', kim: r[24], vaqt: r[25], tKim: r[26], tVaqt: r[27], eski: r[28], izoh: r[29], xRaqam: r[30] }; }).filter(z => z.id);
}
async function hujjatlarYangi() {   // hujjatJurnal_ — kerakli maydonlar
  return (await HY.yangiQatorlar(HUJ, 'O')).map(({ r }) => ({ id: s(r[0]), no: s(r[1]), turi: s(r[5]), sana: s(r[6]), holati: s(r[13]) })).filter(h => h.id);
}
function bekorKeyingi(Jr, kalit, seriya, yil) {   // bekorKeyingi_ — BQ yoki BX ning yildagi keyingi raqami (bekor qilingani ham hisobda)
  const t = Jr.filter(z => s(z[kalit]).indexOf(seriya + '-' + yil + '/') === 0).reduce((m, z) => Math.max(m, Number(s(z[kalit]).split('/')[1]) || 0), 0) + 1;
  return seriya + '-' + yil + '/' + ('000' + t).slice(-4);
}

// ------------------------------------------------------------------ shartnoma ma'lumotlari (bekorShartnoma_ + bekorMijozQosh_ + bekorDokonQosh_)
function aOxiri(rows) { let m = 0; rows.forEach(({ n, x }) => { if (x[0] !== null && x[0] !== undefined && x[0] !== '') m = n; }); return rows.filter(z => z.n <= m); }
const xom = (x, n) => { const o = []; for (let i = 0; i < n; i++) o.push(x[i] == null ? '' : x[i]); return o; };   // getValues
function oraliq(rows, bosh, soni) { const M = {}; rows.forEach(z => { M[z.n] = z; }); const o = []; for (let n = bosh; n < bosh + soni; n++) o.push(M[n] || { n, x: [], r: [] }); return o; }
const isoV = v => typeof v === 'number' ? V.iso(v) : yhIso(v);
// Shartnoma qatori: ko'zgudan topiladi, qiymatlari (to'langan, qarz — formulalar) Google'dan shu zahoti yangi o'qiladi
async function qatorYangi(varaq, rows, no, gacha, n) {
  const i = rows.findIndex(z => s(z.x[0]).trim() === no);
  if (i < 0) return null;
  const q = rows[i].n;
  try {
    const r = ((await G.oraliqOqi(env.aksBazaId, varaq, 'A' + q + ':' + gacha + q, env.googleKey, 'UNFORMATTED_VALUE'))[0]) || [];
    if (s(r[0]).trim() === no) return { qator: q, r: xom(r, n) };
  } catch (e) { console.error('bekor (' + varaq + ' qatori):', e.message); }
  return { qator: q, r: xom(rows[i].x, n) };
}
async function bekorShartnoma(no) {
  no = s(no).trim();
  let x;
  if (/^IJ-/.test(no)) {
    const q = await qatorYangi('04_Ijara_shartnomalar', aOxiri(await V.qatorlar('04_Ijara_shartnomalar')), no, 'X', 24);
    if (!q) return null;
    const r = q.r;
    x = { tur: 'ijara', qator: q.qator, no, sana: isoV(r[1]), holati: s(r[2]), dokon: s(r[4]), mid: s(r[5]), beruvchi: s(r[6]), bosh: isoV(r[9]), tug: isoV(r[10]),
      oylik: Number(s(r[14]).replace(/[^\d.-]/g, '')) || 0, masul: s(r[20]).trim(), fish: s(r[23]),
      shablon: 'IJARA', qiymat: 0, tolangan: 0, asosiy: 0, qoshimcha: 0, jami: 0, muddati: 0, kechikkan: 0, undiruvchi: '' };
  } else {
    const q = await qatorYangi('03_Sotuv_shartnomalar', aOxiri(await V.qatorlar('03_Sotuv_shartnomalar')), no, 'AG', 33);
    if (!q) return null;
    const r3 = q.r;
    x = { tur: 'sotuv', qator: q.qator, no, sana: isoV(r3[2]), turi: s(r3[3]), mid: s(r3[4]), dokon: s(r3[5]), maydon: Number(r3[6]) || 0, holati: s(r3[13]), notarial: isoV(r3[15]),
      undiruvchi: s(r3[17]).trim(), fish: s(r3[20]), qiymat: Number(r3[22]) || 0, tolangan: Number(r3[27]) || 0, asosiy: Number(r3[28]) || 0, qoshimcha: Number(r3[29]) || 0,
      jami: Number(r3[30]) || 0, muddati: Number(r3[31]) || 0, kechikkan: Number(r3[32]) || 0, masul: '' };
    // 03 T izohida «Qog'ozda imzolangan sana: dd.mm.yyyy» bo'lsa (27/311–313, 9.7-band) — hujjatlarda qog'ozdagi sana yoziladi (06.11.2026)
    const qs = /Qog'ozda imzolangan sana:\s*(\d{2})\.(\d{2})\.(\d{4})/.exec(s(r3[19]));
    if (qs) x.qogozSana = qs[3] + '-' + qs[2] + '-' + qs[1];
  }
  // bekorMijozQosh_ (02_Mijozlar, 26 ustun)
  const m = aOxiri(await V.qatorlar('02_Mijozlar')).map(z => xom(z.x, 26)).find(z => s(z[0]) === s(x.mid));
  x.fishK = xatKirill(x.fish || (m ? s(m[2]) : ''));
  x.manzil = m ? U.mijozManzil(m) : '';
  x.tel = m ? s(m[4]) : '';
  // bekorDokonQosh_ (01_Dokonlar 2..641)
  const d = (await V.qatorlar('01_Dokonlar')).filter(V.dokonMi).map(z => ({ n: z.n, r: xom(z.x, 26) })).find(z => s(z.r[0]) === s(x.dokon));
  if (!d) x.dk = null;
  else {
    const r = d.r;
    x.dk = { qator: d.n, blok: String(r[2]), qavat: String(r[3]), nomer: String(r[4]), maydon: Number(r[5]) || 0, qurilish: s(r[7]), sotuvNo: s(r[17]), egasi: s(r[18]),
      ijaraNo: s(r[21]), ijarachi: s(r[22]), holat: s(r[25]) };
    if (!x.maydon) x.maydon = x.dk.maydon;
  }
  if (x.tur === 'sotuv') {
    if (/100%/.test(x.turi)) x.shablon = 'TOLIQ';
    else if (x.sana && x.sana < XAT_ESKI_CHEGARA) x.shablon = x.dk && x.dk.qurilish === 'Якунланмаган' ? 'ESKI_QURILAYOTGAN' : 'ESKI_TAYYOR';
    else x.shablon = /Қурилаётган/.test(x.turi) ? 'YANGI_QURILAYOTGAN' : 'YANGI_TAYYOR';
  }
  return x;
}
// bekorXatlar_ — yuborilgan ogohlantirish xatlari jumlasi (buyruq va xabarnoma uchun bir xil)
function bekorXatlar(x, HJ, XJ) {
  if (x.tur === 'ijara') {
    const og = HJ.filter(h => h.no === x.no && h.turi === 'OGOHLANTIRISH' && h.holati === 'Faol').sort((a, b) => yhIso(a.sana) < yhIso(b.sana) ? -1 : 1);
    if (og.length) return { jumla: 'Жамият томонидан Ижарачига ' + og.map(h => BH.yhSozDa(yhIso(h.sana))).join(', ')
      + ' ёзма огоҳлантириш хати юборилган (нусхаси иш материалларида), бироқ камчилик бартараф этилмаган.', yoq: false, og };
    return { jumla: 'Ижарачига ёзма огоҳлантириш хати юборилмаган.', yoq: true, og: [] };
  }
  const yub = XJ.filter(h => h.no === x.no && h.holati === 'Yuborildi');
  if (yub.length) return { jumla: 'Жамият томонидан мижозга ' + yub.map(h => yhDmy(yhIso(h.yetSana || h.sana)) + ' санада №' + h.raqam + '-рақамли огоҳлантириш хати').join(', ')
    + ' юборилган, бироқ қарздорлик бартараф этилмаган.', yoq: false, og: yub };
  if (!x.tolangan) return { jumla: 'Мижоз томонидан шартнома бўйича бирорта тўлов амалга оширилмаган.', yoq: true, og: [] };
  return { jumla: '', yoq: true, og: [] };   // hujjatda yozilmaydi — ogohlantirish faqat direktorga
}
// bekorTekshir_ — so'rov kiritish mumkinmi
async function bekorTekshir(u, no, BJ) {
  const x = await bekorShartnoma(no);
  if (!x) return { ok: false, sabab: 'Shartnoma bazada topilmadi: ' + no };
  if (/bekor/i.test(x.holati)) return { ok: false, sabab: 'Shartnoma allaqachon bekor qilingan (' + x.holati + ').', x };
  if (x.shablon === 'TOLIQ') return { ok: false, sabab: '100% to\'lov shartnomasi — bekor qilish tartibi alohida ko\'rib chiqiladi, Kamoliddinga ayting.', x };
  const ochiq = BJ.find(z => z.no === no && BEKOR_YOPIQ.indexOf(z.holati) < 0);
  if (ochiq) return { ok: false, sabab: 'Bu shartnoma bo\'yicha ochiq so\'rov bor: ' + ochiq.raqam + ' (' + ochiq.holati + ', ' + ochiq.kim + ').', x, s: ochiq };
  if (!u.admin) {
    if (x.tur === 'sotuv' && !xodimTeng(x.undiruvchi, u.fish))
      return { ok: false, sabab: 'Sotuv shartnomasini bekor qilishga faqat biriktirilgan undiruvchi (' + (x.undiruvchi || 'biriktirilmagan') + ') yoki direktor kiritadi.', x };
    if (x.tur === 'ijara' && !xodimTeng(x.masul, u.fish))
      return { ok: false, sabab: 'Ijara shartnomasini bekor qilishga faqat uni tuzgan xodim (' + (x.masul || 'noma\'lum') + ') yoki direktor kiritadi.', x };
  }
  const HJ = await hujjatlarYangi();
  if (!HJ.some(h => h.no === no && h.turi === 'SHARTNOMA' && h.holati === 'Faol')) return { ok: false, sabab: 'Imzolangan shartnoma skani yuklanmagan — avval «📎 Hujjatlar» bo\'limida SHARTNOMA turini yuklang.', x };
  const X = bekorXatlar(x, HJ, x.tur === 'ijara' ? [] : await XI.xatlarYangi(XAT_V));
  if (x.tur === 'ijara') {
    if (!X.og.length) return { ok: false, sabab: 'Ijara shartnomasining 6.3-bandi: avval yozma ogohlantirish yuboriladi (skani «📎 Hujjatlar»da OGOHLANTIRISH turi bilan yuklanadi) va kamchilikni tuzatishga ' + BEKOR_IJARA_OGOH_KUN + ' kun beriladi.', x };
    const bugun = V.bugun();
    const chegara = new Date(Date.now() + 5 * 3600000 - BEKOR_IJARA_OGOH_KUN * 86400000).toISOString().slice(0, 10);
    const bor = X.og.some(h => { const t = yhIso(h.sana); return t && t <= chegara && t <= bugun; });
    if (!bor) return { ok: false, sabab: 'Ijara 6.3-band: ogohlantirish xatidan keyin ' + BEKOR_IJARA_OGOH_KUN + ' kun o\'tishi kerak (oxirgi ogohlantirish: ' + yhDmy(yhIso(X.og[X.og.length - 1].sana)) + ').', x };
  }
  const ogoh = [];
  let xatOgoh = false;
  if (x.tur === 'sotuv' && X.yoq && (x.shablon === 'YANGI_TAYYOR' || x.shablon === 'YANGI_QURILAYOTGAN')) {
    xatOgoh = true;
    ogoh.push('Bu yangi shartnoma bo\'yicha bironta ogohlantirish xati yuborilmagan — so\'rov qabul qilinadi, lekin direktorga qizil ogohlantirish bilan boradi.');
  }
  if (/^ESKI/.test(x.shablon))
    ogoh.push('Eski shartnoma (4.2.1): xabarnoma SHARTNOMADA ko\'rsatilgan manzilga yuboriladi — manzilni imzolangan shartnoma skani bilan solishtiring (elektron va imzolangan nusxada manzil farq qilishi mumkin).');
  if (x.tur === 'ijara' && x.beruvchi && x.beruvchi !== 'MChJ')
    ogoh.push('Ijara do\'kon egasi nomidan tuzilgan (' + x.beruvchi + (x.dk && x.dk.egasi !== 'SOTILMAGAN' ? ': ' + x.dk.egasi : '') + ') — bekor qilishni egasi bilan kelishing.');
  if (x.tur === 'sotuv' && x.dk && x.dk.ijaraNo)
    ogoh.push('Do\'konda faol ijara bor (' + x.dk.ijaraNo + ') — sotuv bekor qilinganda ijara shartnomasiga tegilmaydi, u alohida ko\'rib chiqiladi.');
  return { ok: true, x, X, ogoh, xatOgoh };
}
async function bekorMasulmi(u, z) {   // bekorMasulmi_
  if (u.admin || z.kim === u.fish) return true;
  const x = await bekorShartnoma(z.no);
  if (!x) return false;
  return (x.tur === 'sotuv' && xodimTeng(x.undiruvchi, u.fish)) || (x.tur === 'ijara' && xodimTeng(x.masul, u.fish));
}

// ------------------------------------------------------------------ hujjatlar (bekorHujjatYasa_) — serverda saqlanadi
function saqla(rel, pdf) {
  const yol = path.join(ILDIZ, rel);
  fs.mkdirSync(path.dirname(yol), { recursive: true });
  fs.writeFileSync(yol, pdf);
  return 'SRV:' + rel;
}
async function hujjatYasa(x, X, P, raqam, xRaqam, sanaIso, u) {
  const noF = x.no.replace(/\//g, '-'), rF = raqam.replace('/', '-');
  const fam = s(x.fish).split(/\s+/)[0] || 'Mijoz';
  const bNom = 'Bekor_buyruq_' + noF + '_' + fam + '_' + rF, xNom = 'Bekor_xabarnoma_' + noF + '_' + fam + '_' + xRaqam.replace('/', '-');
  const b = await BH.buyruqYasa(x, X, P, raqam, sanaIso);
  const ij = await XC.ijrochi(u.fish);
  const h = await BH.xabarnomaYasa(x, X, P, raqam, xRaqam, sanaIso, ij);
  const yil = sanaIso.slice(0, 4), belgi = Date.now().toString(36) + Math.random().toString(36).slice(2, 5), fx = n => n.replace(/[\/\\]/g, '-');
  const bRel = 'bekor/' + yil + '/' + belgi + '/' + fx(bNom) + '.pdf', xRel = 'bekor/' + yil + '/' + belgi + '/' + fx(xNom) + '.pdf';
  // Word nusxasi (eski tizimdagi Google Doc o'rniga — «Word» tugmasi darhol ishlaydi). Yasalmasa — avvalgidek eski tizim Drive'da yasaydi.
  let bDocRel = '', xDocRel = '';
  let wordOn = false; try { wordOn = (await BQ.yozuv('bekor_word')); } catch (e) { }   // «aks-yozuv-sinov bekor» — namuna tasdiqlangach
  if (wordOn) try {
    const bd = BW.buyruqDocx(b.matn, raqam, sanaIso, b.k), xd = BW.xabarnomaDocx(x, h.matn, xRaqam, sanaIso, ij, h.k);
    bDocRel = bRel.replace(/\.pdf$/, '.docx'); xDocRel = xRel.replace(/\.pdf$/, '.docx'); saqla(bDocRel, bd); saqla(xDocRel, xd);
  } catch (e) { console.error('bekor Word nusxasi:', e.message); bDocRel = ''; xDocRel = ''; }
  return { bPdf: saqla(bRel, b.pdf), bDoc: bDocRel ? 'SRV:' + bDocRel : '', xPdf: saqla(xRel, h.pdf), xDoc: xDocRel ? 'SRV:' + xDocRel : '', bNom: bNom + '.pdf', bB64: b.pdf.toString('base64'), xNom: xNom + '.pdf', xB64: h.pdf.toString('base64'),
    bet: h.bet, kochir: { yil, bNom, xNom, bRel, xRel, bDocRel, xDocRel, x, X, P, raqam, xRaqam, sana: sanaIso, fish: u.fish } };
}

// ------------------------------------------------------------------ Drive'ga ko'chirish (fon) — Koprik v1.9 koprikBekorSaqla
// Kutilayotganlar Redis'da (server qayta ishga tushsa ham yo'qolmaydi): bekor_kochir (to'plam) + bekor_kochir:<id> (JSON).
const yolda = new Set();
async function navbatga(id, k) { try { await redis.set('bekor_kochir:' + id, JSON.stringify(k), 'EX', 60 * 86400); await redis.sadd('bekor_kochir', String(id)); } catch (e) { console.error('bekor navbat:', e.message); } }
async function navbatdan(id, k) {
  try { const j = await redis.get('bekor_kochir:' + id); if (j && JSON.parse(j).bRel !== k.bRel) return;   // shu orada qayta yasalgan — yangisi navbatda qoladi
    await redis.del('bekor_kochir:' + id); await redis.srem('bekor_kochir', String(id)); } catch (e) { }
}
async function driveGa(kod, id, k, urinish = 0) {
  const ul = await ARX.bor(); if (!ul || yolda.has(id + '|' + k.bRel)) return null;   // 02.11: arxiv yoki ko'prik
  yolda.add(id + '|' + k.bRel);
  try {
    const b64 = rel => fs.readFileSync(path.join(ILDIZ, rel)).toString('base64');
    const m = { yil: k.yil, bNom: k.bNom, xNom: k.xNom, bB64: b64(k.bRel), xB64: b64(k.xRel), x: k.x, X: { jumla: k.X.jumla }, P: k.P,
      raqam: k.raqam, xRaqam: k.xRaqam, sana: k.sana, fish: k.fish, eski: k.eski || [] };
    // Koprik v1.10: serverdagi Word fayli Drive'ga o'zi qo'yiladi; v1.9: Google Doc nusxasini eski tizim yasaydi (bekorBuyruq_ / bekorXabarnoma_)
    if (k.bDocRel && k.xDocRel && ((await ARX.yoniq()) || (await koprik110(kod)))) { m.bDocB64 = b64(k.bDocRel); m.xDocB64 = b64(k.xDocRel); }
    const r = await ARX.chaqir('koprikBekorSaqla', kod, [m]);
    if (!r || !r.bPdf || !r.xPdf) throw new Error('Drive ID qaytmadi');
    try {
      await redis.set('xat_srv:' + r.bPdf, k.bRel, 'EX', 400 * 86400); await redis.set('xat_srv:' + r.xPdf, k.xRel, 'EX', 400 * 86400);
      if (r.bDoc && k.bDocRel) await redis.set('xat_srv:' + r.bDoc, k.bDocRel, 'EX', 400 * 86400);   // «Word» — serverdagi nusxa beriladi
      if (r.xDoc && k.xDocRel) await redis.set('xat_srv:' + r.xDoc, k.xDocRel, 'EX', 400 * 86400);
    } catch (e) { }
    const yozildi = await QY.qulf('bekor', async () => {
      const z = (await bekorJurnalYangi()).find(q => s(q.id) === s(id));
      if (!z || z.bPdf !== 'SRV:' + k.bRel || z.xPdf !== 'SRV:' + k.xRel) return false;
      await G.yoz(env.aksBazaId, [kat(z.qator, 15, [r.bPdf, r.bDoc || z.bDoc, r.xPdf, r.xDoc || z.xDoc])], env.googleKey);
      return true;
    });
    await navbatdan(id, k);
    if (yozildi) { tetik.varaqlarYangila([BEK]).catch(() => {}); console.log(new Date().toISOString(), 'bekor hujjatlari Drive ga ko\'chdi:', k.raqam, '→', r.bPdf, r.xPdf); return r; }
    ARX.chaqir('koprikBekorSaqla', kod, [{ eski: [r.bPdf, r.bDoc, r.xPdf, r.xDoc].filter(Boolean) }]).catch(e => console.error('bekor (eski nusxa savatga):', e.message));
    console.log(new Date().toISOString(), 'bekor hujjatlari qayta yasalgan — ko\'chgan nusxa savatga:', k.raqam);
    return null;
  } catch (e) {
    console.error(new Date().toISOString(), 'bekor Drive ko\'chirish (' + (urinish + 1) + '):', k.raqam, e.message);
    if (urinish < 3) setTimeout(() => driveGa(kod, id, k, urinish + 1).catch(() => {}), 10 * 60000).unref();
    return null;
  } finally { yolda.delete(id + '|' + k.bRel); }
}
// Har 15 daqiqada: navbatda qolganlar (Koprik yangilanmagan / internet uzilgan / server qayta ishga tushgan bo'lsa)
let aylanmoqda = false;
async function qolganlarniKochir() {
  const ul = await ARX.bor(); if (aylanmoqda || !ul) return; aylanmoqda = true;   // 02.11: arxiv yoki ko'prik
  try {
    const ids = await redis.smembers('bekor_kochir'); if (!ids.length) return;
    const { q } = require('../lib/db');
    const a = (await q(`SELECT kirish_kodi FROM v_xodimlar WHERE holat='Ishlayapti' AND 'admin' = ANY(huquqlar) ORDER BY qator_no LIMIT 1`)).rows[0];
    if (!a || !(await koprik19(a.kirish_kodi))) return;
    for (const id of ids.slice(0, 3)) {
      const j = await redis.get('bekor_kochir:' + id); if (!j) { await redis.srem('bekor_kochir', id); continue; }
      const k = JSON.parse(j);
      if (!fs.existsSync(path.join(ILDIZ, k.bRel)) || !fs.existsSync(path.join(ILDIZ, k.xRel))) { await navbatdan(id, k); continue; }
      await driveGa(a.kirish_kodi, id, k, 3);
    }
  } catch (e) { console.error('qolgan bekor hujjatlari:', e.message); } finally { aylanmoqda = false; }
}
function boshla() { const t = setInterval(() => qolganlarniKochir().catch(() => {}), 15 * 60000); t.unref(); setTimeout(() => qolganlarniKochir().catch(() => {}), 120000).unref(); }

// 06h yangi qator (bekorKirit): B, H, I, U, AE — matn (@), qolgani — eski tizimdagi setValues kabi (USER_ENTERED)
async function qatorYoz(varaq, row, q) {
  const g = await G.gid(env.aksBazaId, varaq, env.googleKey);
  const matn = (c, qiymat) => ({ updateCells: { range: { sheetId: g, startRowIndex: row - 1, endRowIndex: row, startColumnIndex: c - 1, endColumnIndex: c - 1 + (qiymat ? qiymat.length : 1) },
    rows: [{ values: qiymat ? qiymat.map(v => ({ userEnteredValue: { stringValue: s(v) }, userEnteredFormat: { numberFormat: { type: 'TEXT', pattern: '@' } } }))
      : [{ userEnteredFormat: { numberFormat: { type: 'TEXT', pattern: '@' } } }] }],
    fields: qiymat ? 'userEnteredValue,userEnteredFormat.numberFormat' : 'userEnteredFormat.numberFormat' } });
  await G.soralar(env.aksBazaId, [matn(2, [q[1]]), matn(8, [q[7], q[8]]), matn(21), matn(31, [q[30]])], env.googleKey);
  const k = (c, v) => ({ varaq, katak: harf(c) + row + (v.length > 1 ? ':' + harf(c + v.length - 1) + row : ''), qiymat: [v] });
  await G.yoz(env.aksBazaId, [k(1, [q[0]]), k(3, q.slice(2, 7)), k(10, q.slice(9, 30))], env.googleKey);   // U (21) — bo'sh, formati yuqorida
}

// ------------------------------------------------------------------ 1-2-bosqich: so'rov + hujjatlar (bekorKirit)
async function bekorKirit(args) {
  const [kodSes, no0, sabab0] = args;
  const u = await bekorKirish(kodSes);
  if (!(await serverda(u.kod))) return eskiTizim('bekorKirit', u, args.slice(1));
  const no = s(no0).trim();
  const sabab = s(sabab0).replace(/\s+/g, ' ').trim();
  if (sabab.length < 15) throw new S.Xato('Sababini to\'liq yozing (kamida 15 belgi) — buyruq va xabarnoma shu asosda chiqadi.');
  const r = await QY.qulf('bekor', async () => {
    const BJ = await bekorJurnalYangi();
    const t = await bekorTekshir(u, no, BJ);
    if (!t.ok) throw new S.Xato(t.sabab);
    const x = t.x;
    const bugunIso = V.bugun(), yil = bugunIso.slice(0, 4);
    const raqam = bekorKeyingi(BJ, 'raqam', 'BQ', yil), xRaqam = bekorKeyingi(BJ, 'xRaqam', 'BX', yil);
    const P = BH.bekorPul(x);
    const f = await hujjatYasa(x, t.X, P, raqam, xRaqam, bugunIso, u);
    const A = await G.ustunOqi(env.aksBazaId, BEK, 'A', env.googleKey);   // ustunA_oxiri_
    const last = A.length;
    const ids = last >= 2 ? A.slice(1, last).map(v => Number(v) || 0) : [0];
    const id = Math.max.apply(null, ids) + 1;
    await qatorYoz(BEK, last + 1, [id, no, x.tur === 'ijara' ? 'Ijara' : 'Sotuv', x.fishK, x.dokon, sabab,
      'Hujjatlar tayyorlandi', raqam, yhDmy(bugunIso), x.shablon, x.jami, x.tolangan, P.jarima, P.qaytar,
      f.bPdf, f.bDoc, f.xPdf, f.xDoc, '', '', '', '', '', t.xatOgoh ? 'Ha' : '', u.fish,
      hozir().dmyHms, '', '', '', f.bet > 1 ? 'Xabarnoma ' + f.bet + ' bet' : '', xRaqam]);
    await navbatga(id, f.kochir);
    const ogoh = t.ogoh.concat(XP.ismOgoh(x.fish));
    if (f.bet > 1) ogoh.push('Xabarnoma ' + f.bet + ' betga chiqdi — ikkala betni chop eting.');
    return { id, kochir: f.kochir, javob: { ok: true, id, raqam, xRaqam, no, fish: x.fishK, holati: 'Hujjatlar tayyorlandi',
      buyruqNom: f.bNom, buyruqB64: f.bB64, xabNom: f.xNom, xabB64: f.xB64, ogoh,
      eslatma: 'Ikkala hujjatni chop eting → direktorga imzolating (muhr bilan) → xabarnomani mijozga yetkazing → ikkala skanini shu yerdan yuklang. Skanlar yuklanmasa ertaga Telegram eslatmasi, ' + BEKOR_SKAN_ISH_KUN + ' ish kundan keyin direktorga qizil xabar boradi.' } };
  });
  await yangila();
  driveGa(u.kod, r.id, r.kochir).catch(() => {});
  return r.javob;
}

// ------------------------------------------------------------------ qayta yasash (raqam qoladi, sana yangilanadi) — bekorQaytaYasa
async function bekorQaytaYasa(args) {
  const [kodSes, id] = args;
  const u = await bekorKirish(kodSes);
  if (!(await serverda(u.kod))) return eskiTizim('bekorQaytaYasa', u, args.slice(1));
  const r = await QY.qulf('bekor', async () => {
    const BJ = await bekorJurnalYangi();
    const z = BJ.find(q => s(q.id) === s(id));
    if (!z) throw new S.Xato('So\'rov topilmadi (ID ' + id + ').');
    if (z.holati !== 'Hujjatlar tayyorlandi') throw new S.Xato('Qayta yasash faqat skan yuklanmagan «Hujjatlar tayyorlandi» holatida mumkin (hozir: ' + z.holati + ').');
    if (!u.admin && z.kim !== u.fish) throw new S.Xato('Bu hujjatlarni faqat so\'rovni kiritgan xodim yoki direktor qayta yasay oladi.');
    const x = await bekorShartnoma(z.no);
    if (!x) throw new S.Xato('Shartnoma topilmadi: ' + z.no);
    const X = bekorXatlar(x, x.tur === 'ijara' ? await hujjatlarYangi() : [], x.tur === 'ijara' ? [] : await XI.xatlarYangi(XAT_V));
    const P = BH.bekorPul(x);
    const bugunIso = V.bugun();
    const xRaqam = z.xRaqam || bekorKeyingi(BJ, 'xRaqam', 'BX', bugunIso.slice(0, 4));   // v25.8.4 gacha kiritilganlarga BX shu yerda beriladi
    const f = await hujjatYasa(x, X, P, z.raqam, xRaqam, bugunIso, u);
    // eski fayllar: Drive'dagilari — yangisi ko'chganda savatga (eski tizim darhol yhOchir_ qilardi); hali serverda (SRV) bo'lsa — uning ko'chirilishi o'zi savatga tashlaydi
    f.kochir.eski = [z.bPdf, z.bDoc, z.xPdf, z.xDoc].filter(fid => fid && !/^SRV:/.test(fid));
    const Y = [kat(z.qator, 9, [yhDmy(bugunIso)]), kat(z.qator, 11, [x.jami, x.tolangan, P.jarima, P.qaytar]), kat(z.qator, 15, [f.bPdf, f.bDoc, f.xPdf, f.xDoc]),
      kat(z.qator, 30, [(z.izoh ? z.izoh + ' | ' : '') + 'Qayta yasaldi (' + u.fish + ', ' + hozir().dmyHm + ')'])];
    if (!z.xRaqam) {
      const g = await G.gid(env.aksBazaId, BEK, env.googleKey);
      await G.soralar(env.aksBazaId, [{ updateCells: { range: { sheetId: g, startRowIndex: z.qator - 1, endRowIndex: z.qator, startColumnIndex: 30, endColumnIndex: 31 },
        rows: [{ values: [{ userEnteredValue: { stringValue: xRaqam }, userEnteredFormat: { numberFormat: { type: 'TEXT', pattern: '@' } } }] }], fields: 'userEnteredValue,userEnteredFormat.numberFormat' } }], env.googleKey);
    }
    await G.yoz(env.aksBazaId, Y, env.googleKey);
    await navbatga(z.id, f.kochir);
    return { id: z.id, kochir: f.kochir, javob: { ok: true, id: z.id, raqam: z.raqam, xRaqam, buyruqNom: f.bNom, buyruqB64: f.bB64, xabNom: f.xNom, xabB64: f.xB64 } };
  });
  await yangila();
  driveGa(u.kod, r.id, r.kochir).catch(() => {});
  return r.javob;
}

// ------------------------------------------------------------------ 4-bosqich: skanlar (bekorBuyruqSkan, bekorXabarnomaSkan)
// Fayl va 06d yozuvi — hujjatYukla_ ning o'zi (api/hujjat_yoz.js yuklaYadro); 06h holati — fayl yuklangach, qulf ostida yangi o'qib
async function bekorSkanOldin(u, id) {   // bekorSkanOldin_
  const z = (await bekorJurnalYangi()).find(q => s(q.id) === s(id));
  if (!z) throw new S.Xato('So\'rov topilmadi (ID ' + id + ').');
  if (BEKOR_YOPIQ.indexOf(z.holati) >= 0) throw new S.Xato('So\'rov yopilgan: ' + z.holati + '.');
  if (!(await bekorMasulmi(u, z))) throw new S.Xato('Bu so\'rov bo\'yicha skan yuklashga ruxsatingiz yo\'q.');
  return z;
}
function bekorSkanSana(z, sana) {   // bekorSkanSana_
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s(sana))) throw new S.Xato('Sanani tanlang.');
  const bIso = yhIso(z.sana);
  if (bIso && sana < bIso) throw new S.Xato('Sana buyruq sanasidan (' + z.sana + ') oldin bo\'lolmaydi.');
}
const bekorSh = z => ({ no: z.no, tur: z.tur === 'Ijara' ? 'ijara' : 'sotuv', fish: z.fish, dokon: z.dokon });
async function holatYoz(z, kataklar) {   // bekorHolatYangila_ — ikkala skan bo'lsa «Tasdiq kutilmoqda». Qaytaradi: true — endi direktor tasdig'ini kutadi
  let tayyor = false;
  await QY.qulf('bekor', async () => {
    const y = (await bekorJurnalYangi()).find(q => s(q.id) === s(z.id)) || z;
    const bSkan = kataklar.bSkan !== undefined ? kataklar.bSkan : y.bSkan, xSkan = kataklar.xSkan !== undefined ? kataklar.xSkan : y.xSkan;
    await G.yoz(env.aksBazaId, kataklar.Y.concat([kat(y.qator, 7, [bSkan && xSkan ? 'Tasdiq kutilmoqda' : 'Hujjatlar kutilmoqda'])]), env.googleKey);
    tayyor = !!(bSkan && xSkan);
  });
  await yangila();
  return tayyor;
}
// 11.12.2026 (direktor): ikkala skan yuklangach so'rov direktorga Telegram'da skanlar va «✅ / ✖» tugmalari bilan boradi (lib/tg_sorov.js) — avval bu haqda xabar bo'lmagan
const tasdiqqaTg = (u, z) => { try { require('../lib/tg_sorov').yuborFon(u.kod, 'b' + z.id, ''); } catch (e) { console.error('bekor tg:', e.message); } };
async function bekorBuyruqSkan(args) {
  const [kodSes, id, sana, b64, sahifa] = args;
  const u = await bekorKirish(kodSes);
  if (!(await serverda(u.kod))) return eskiTizim('bekorBuyruqSkan', u, args.slice(1));
  const z = await bekorSkanOldin(u, id);
  if (z.bSkan) throw new S.Xato('Buyruq skani allaqachon yuklangan: ' + z.bSkan);
  bekorSkanSana(z, sana);
  const r = await HY.yuklaYadro(u, { turi: 'BEKOR_BUYRUQ', sana, b64, sahifa, izoh: z.raqam + ' · Бекор қилиш буйруғи (имзоланган, муҳрланган)' }, bekorSh(z));
  if (await holatYoz(z, { bSkan: r.nom, Y: [kat(z.qator, 19, [r.nom])] })) tasdiqqaTg(u, z);
  return { ok: true, id: z.id, nom: r.nom };
}
async function bekorXabarnomaSkan(args) {
  const [kodSes, id, usul, sana, b64, sahifa, pochtaNo0] = args;
  const u = await bekorKirish(kodSes);
  if (!(await serverda(u.kod))) return eskiTizim('bekorXabarnomaSkan', u, args.slice(1));
  const z = await bekorSkanOldin(u, id);
  if (z.xSkan) throw new S.Xato('Xabarnoma skani allaqachon yuklangan: ' + z.xSkan);
  if (usul !== 'qol' && usul !== 'pochta') throw new S.Xato('Yetkazish usulini tanlang.');
  const pochtaNo = s(pochtaNo0).replace(/\s+/g, '').toUpperCase();
  if (usul === 'pochta' && pochtaNo.length < 5) throw new S.Xato('Pochta jo\'natma raqamini yozing (masalan RB191625837UZ) — bekor qilish sanasi yetkazilgan kundan hisoblanadi, isbot shu.');
  bekorSkanSana(z, sana);
  const r = await HY.yuklaYadro(u, { turi: 'BEKOR_XABARNOMA', sana, b64, sahifa,
    izoh: (z.xRaqam || z.raqam) + ' · Бекор қилиш хабарномаси (буйруқ ' + z.raqam + ') · ' + (usul === 'pochta' ? 'почта ' + pochtaNo + ' (имзоланган нусха + квитанция)' : 'қўлма-қўл (мижоз имзоси билан)') }, bekorSh(z));
  if (await holatYoz(z, { xSkan: r.nom, Y: [kat(z.qator, 20, [usul === 'pochta' ? 'Pochta' : 'Qo\'lma-qo\'l', s(sana).split('-').reverse().join('.'), pochtaNo, r.nom])] })) tasdiqqaTg(u, z);
  return { ok: true, id: z.id, nom: r.nom };
}

// ------------------------------------------------------------------ ▶ Bugungi ish (Qadam.gs v2.2 qadamBekorKirit)
async function qadamBekorKirit(args) {
  const [kodSes, d0] = args; const dd = d0 || {};
  const u = await S.ruxsat(kodSes, 'undiruv');
  if (!(await serverda(u.kod))) return eskiTizim('qadamBekorKirit', u, args.slice(1));
  const r = await bekorKirit([kodSes, s(dd.no || ''), s(dd.sabab || '')]);
  const m = await require('./qadam').qadamMijoz([kodSes, dd.no]); m.saqlandi = r; return m;
}

// ------------------------------------------------------------------ DIREKTOR QARORI: tasdiq / rad etish / qaytarish (Bekor.gs v25.8.5)
// Bu ikki amal SHARTNOMA HOLATINI va DO'KON EGASINI o'zgartiradi, shuning uchun ALOHIDA bayroq: yozuv_yondi:bekor_tasdiq.
// Bayroq yoqilmaguncha avvalgidek eski tizimga tushadi (aks-yozuv-sinov bilan sinab ko'rilgach yoqiladi).
// 01_Dokonlar kataklari Google'dan YANGI o'qiladi: FORMULA bo'lsa — tegilmaydi va ogohlantiriladi (eski kod kabi);
// qator mos kelmasa (qator surilgan bo'lsa) — hech narsa yozilmaydi. Hamma yozuv bitta so'rovda ketadi.
const harfU = n => { let r = ''; while (n > 0) { const m = (n - 1) % 26; r = String.fromCharCode(65 + m) + r; n = Math.floor((n - 1) / 26); } return r; };
async function tasdiqServerda() { try { return (await BQ.yozuv('bekor_tasdiq')); } catch (e) { return false; } }
async function dokonYangi(qator) {
  const a1 = 'A' + qator + ':Z' + qator;
  const [V0, F0] = await Promise.all([
    G.oraliqOqi(env.aksBazaId, '01_Dokonlar', a1, env.googleKey),
    G.oraliqOqi(env.aksBazaId, '01_Dokonlar', a1, env.googleKey, 'FORMULA')]);
  return { V: xom(V0[0] || [], 26), F: xom(F0[0] || [], 26) };
}
const formulami = v => s(v).charAt(0) === '=';
const BEKOR_VARAQLAR = [BEK, '01_Dokonlar', '03_Sotuv_shartnomalar', '04_Ijara_shartnomalar'];

async function bekorTasdiq(args) {
  const [kodSes, id, ha0, izoh0] = args;
  const u = await S.ruxsat(kodSes, 'admin');
  const ha = !!ha0, izoh = s(izoh0).trim();
  const svNatija = r0 => { try { require('../lib/tg_sorov').qarorFon('b' + id, ha, u.fish, izoh, (r0 || {}).natija); } catch (e) { } return r0; };   // direktordagi tugmali Telegram xabari yangilanadi (11.12.2026)
  if (!(await tasdiqServerda())) return svNatija(await eskiTizim('bekorTasdiq', u, [id, ha0, izoh0]));
  const r = await QY.qulf('bekor', async () => {
    const z = (await bekorJurnalYangi()).find(q => s(q.id) === s(id));
    if (!z) throw new S.Xato('So\'rov topilmadi (ID ' + id + ').');
    if (BEKOR_YOPIQ.indexOf(z.holati) >= 0) throw new S.Xato('So\'rov allaqachon yopilgan: ' + z.holati + '.');
    const vaqt = hozir().dmyHm;   // 02.11.2026 tuzatildi: avval obyekt ({dmyHm, dmyHms}) edi — AB ga obyekt ketib, Google so'rovni rad etardi; izohda «[object Object]»
    if (!ha) {
      if (izoh.length < 5) throw new S.Xato('Rad etish sababini yozing (kamida 5 belgi).');
      await G.yoz(env.aksBazaId, [
        { varaq: BEK, katak: 'G' + z.qator, qiymat: [['Rad etildi']] },
        { varaq: BEK, katak: 'AA' + z.qator + ':AB' + z.qator, qiymat: [[u.fish, vaqt]] },
        { varaq: BEK, katak: 'AD' + z.qator, qiymat: [[(z.izoh ? z.izoh + ' | ' : '') + 'Rad etildi: ' + izoh + ' (' + u.fish + ', ' + vaqt + ')']] }], env.googleKey);
      return { ok: true, natija: z.no + ' bo\'yicha so\'rov rad etildi.' };
    }
    const yoq = [];
    if (!z.bSkan) yoq.push('imzolangan buyruq skani');
    if (!z.xSkan) yoq.push('yetkazilgan xabarnoma skani');
    if (yoq.length) throw new S.Xato('Tasdiqlash uchun yetishmayapti: ' + yoq.join(', ') + '. Xodim ikkala skanini yuklagach tugma yashil bo\'ladi.');
    return tasdiqQollash(u, z, izoh, vaqt);
  });
  await kut(tetik.varaqlarYangila(BEKOR_VARAQLAR).catch(e => console.error('ko\'zgu (bekor tasdiq):', e.message)), 20000);
  return svNatija(r);
}
// Tasdiqning yadrosi (06.11.2026 ajratildi — «Xaridor tashabbusi bilan» bekor qilish (api/bekor_xaridor.js) ham shuni ishlatadi):
// 03 N / 04 C «Bekor qilindi», 01_Dokonlar bo'shatiladi, 06h G/AA/AB/AC. qosh — qo'shimcha kataklar (masalan 03 O bekor sanasi, T izoh)
async function tasdiqQollash(u, z, izoh, vaqt, qosh) {
  {
    const x = await bekorShartnoma(z.no);
    if (!x) throw new S.Xato('Shartnoma topilmadi: ' + z.no);
    const ogoh = [], D = [], eski = { dokon: x.dokon };
    if (x.tur === 'sotuv') D.push({ varaq: '03_Sotuv_shartnomalar', katak: 'N' + x.qator, qiymat: [['Bekor qilindi']] });
    else D.push({ varaq: '04_Ijara_shartnomalar', katak: 'C' + x.qator, qiymat: [['Bekor qilindi']] });
    if (x.dk) {
      const { V, F } = await dokonYangi(x.dk.qator);
      if (s(V[0]) !== s(x.dokon)) throw new S.Xato('01_Dokonlar qatori mos kelmadi (' + x.dokon + ') — sahifani yangilang va qayta urinib ko\'ring.');
      const sotuvNo = s(V[17]), egasi = s(V[18]), ijaraNo = s(V[21]), ijarachi = s(V[22]), holat = s(V[25]);
      const yoz = (ustun, qiymat, nomi) => {
        if (formulami(F[ustun - 1])) { ogoh.push('01_Dokonlar ' + nomi + ' ustunida FORMULA bor — qo\'lda tekshiring, tizim tegmadi.'); return; }
        D.push({ varaq: '01_Dokonlar', katak: harfU(ustun) + x.dk.qator, qiymat: [[qiymat]] });
      };
      if (x.tur === 'sotuv') {
        eski.sotuvNo = sotuvNo; eski.egasi = egasi; eski.holat = holat; eski.baza = s(V[6]);
        yoz(18, '', 'Sotuv_shartnoma_№'); yoz(19, 'SOTILMAGAN', 'Egasi'); yoz(26, ijaraNo ? 'Bo\'sh+ijara' : 'Bo\'sh', 'Holat');
        // 28.11.2026 (direktor qarori): do'kon bo'shagach G ustunidagi shartnoma narxi prays-listga qaytadi
        // ⚠ Shu blokda V — do'konning QATORI (const { V, F } = await dokonYangi(...)), 16-qatordagi varaq moduli EMAS.
        // 30.11–02.12.2026: shu yerda V.qatorlar(...) deb yozilgan edi — massivda qatorlar() funksiyasi yo'q, shuning uchun
        // HAR QANDAY sotuv shartnomasini bekor qilish «Dasturda nosozlik chiqdi» bilan yiqilardi. Modul alohida olinadi.
        {
          const VRQ = require('../lib/varaq');
          const hozirgi = Number(V[6]) || 0;
          const prays = NR.praysBaza(await VRQ.qatorlar('01_Dokonlar'), s(V[2]), s(V[3]), Number(V[5]) || 0);
          if (!prays) ogoh.push('Do\'kon bazasida shartnoma narxi qolgan (' + pulM(hozirgi) + ') — prays-list narxini 01_Dokonlar G ustuniga qo\'lda qo\'ying.');
          else if (prays !== hozirgi) { yoz(7, prays, 'Baza_narx'); ogoh.push('Baza narx prays-listga qaytarildi: ' + pulM(hozirgi) + ' → ' + pulM(prays) + ' (1 m²).'); }
        }
        if (ijaraNo) ogoh.push('Do\'konda faol ijara bor (' + ijaraNo + ', ' + ijarachi + ') — 04 ga tegilmadi, ijarani alohida ko\'rib chiqing.');
      } else {
        eski.ijaraNo = ijaraNo; eski.ijarachi = ijarachi; eski.holat = holat;
        yoz(22, '', 'Ijara_№'); yoz(23, '', 'Ijarachi'); yoz(26, egasi !== 'SOTILMAGAN' ? 'Sotilgan' : 'Bo\'sh', 'Holat');
      }
    } else ogoh.push('Do\'kon 01_Dokonlar da topilmadi (' + x.dokon + ') — qo\'lda tekshiring.');
    D.push({ varaq: BEK, katak: 'G' + z.qator, qiymat: [['Bekor qilindi']] });
    D.push({ varaq: BEK, katak: 'AA' + z.qator + ':AB' + z.qator, qiymat: [[u.fish, vaqt]] });
    D.push({ varaq: BEK, katak: 'AC' + z.qator, qiymat: [[JSON.stringify(eski)]] });
    if (izoh) D.push({ varaq: BEK, katak: 'AD' + z.qator, qiymat: [[(z.izoh ? z.izoh + ' | ' : '') + 'Tasdiq izohi: ' + izoh]] });
    (qosh || []).forEach(k => D.push(k));
    await G.yoz(env.aksBazaId, D, env.googleKey);
    return { ok: true, natija: z.no + ' bekor qilindi, do\'kon ' + x.dokon + ' bo\'shatildi.' + (ogoh.length ? ' ⚠ ' + ogoh.join(' ') : ''), x, ogoh };
  }
}

async function bekorQaytarish(args) {
  const [kodSes, id, izoh0] = args;
  const u = await S.ruxsat(kodSes, 'admin');
  if (!(await tasdiqServerda())) return eskiTizim('bekorQaytarish', u, [id, izoh0]);
  const r = await QY.qulf('bekor', async () => {
    const z = (await bekorJurnalYangi()).find(q => s(q.id) === s(id));
    if (!z) throw new S.Xato('So\'rov topilmadi (ID ' + id + ').');
    if (z.holati !== 'Bekor qilindi') throw new S.Xato('Qaytarish faqat «Bekor qilindi» holatidan mumkin (hozir: ' + z.holati + ').');
    let eski = {}; try { eski = JSON.parse(z.eski || '{}'); } catch (e) { }
    const x = await bekorShartnoma(z.no);
    if (!x) throw new S.Xato('Shartnoma topilmadi: ' + z.no);
    const ogoh = [], D = [];
    if (x.dk) {
      const { V, F } = await dokonYangi(x.dk.qator);
      if (s(V[0]) !== s(x.dokon)) throw new S.Xato('01_Dokonlar qatori mos kelmadi (' + x.dokon + ') — sahifani yangilang va qayta urinib ko\'ring.');
      const sotuvNo = s(V[17]), ijaraNo = s(V[21]);
      if (x.tur === 'sotuv' && sotuvNo && sotuvNo !== z.no) throw new S.Xato('Do\'kon ' + x.dokon + ' bu orada boshqa shartnomaga sotilgan (' + sotuvNo + ') — qaytarib bo\'lmaydi.');
      if (x.tur === 'ijara' && ijaraNo && ijaraNo !== z.no) throw new S.Xato('Do\'kon ' + x.dokon + ' bu orada boshqa ijaraga berilgan (' + ijaraNo + ') — qaytarib bo\'lmaydi.');
      const yoz = (ustun, qiymat, nomi) => {
        if (qiymat === undefined) return;
        if (formulami(F[ustun - 1])) { ogoh.push('01_Dokonlar ' + nomi + ' ustunida FORMULA bor — qo\'lda tekshiring.'); return; }
        D.push({ varaq: '01_Dokonlar', katak: harfU(ustun) + x.dk.qator, qiymat: [[qiymat]] });
      };
      if (x.tur === 'sotuv') { yoz(18, eski.sotuvNo, 'Sotuv_shartnoma_№'); yoz(19, eski.egasi, 'Egasi'); yoz(26, eski.holat, 'Holat');
        if (eski.baza !== undefined && eski.baza !== '') yoz(7, Number(eski.baza) || eski.baza, 'Baza_narx'); }
      else { yoz(22, eski.ijaraNo, 'Ijara_№'); yoz(23, eski.ijarachi, 'Ijarachi'); yoz(26, eski.holat, 'Holat'); }
    }
    if (x.tur === 'sotuv') D.push({ varaq: '03_Sotuv_shartnomalar', katak: 'N' + x.qator, qiymat: [['Aktiv']] });
    else D.push({ varaq: '04_Ijara_shartnomalar', katak: 'C' + x.qator, qiymat: [['Aktiv']] });
    const vaqt = hozir().dmyHm;   // 02.11.2026 tuzatildi (avval obyekt — izohda «[object Object]» chiqardi)
    D.push({ varaq: BEK, katak: 'G' + z.qator, qiymat: [['Qaytarildi']] });
    D.push({ varaq: BEK, katak: 'AD' + z.qator, qiymat: [[(z.izoh ? z.izoh + ' | ' : '') + 'Qaytarildi: ' + (s(izoh0).trim() || 'direktor qarori') + ' (' + u.fish + ', ' + vaqt + ')']] });
    await G.yoz(env.aksBazaId, D, env.googleKey);
    return { ok: true, natija: z.no + ' shartnomasi «Aktiv» holatiga qaytarildi.' + (ogoh.length ? ' ⚠ ' + ogoh.join(' ') : '') };
  });
  await kut(tetik.varaqlarYangila(BEKOR_VARAQLAR).catch(e => console.error('ko\'zgu (bekor qaytar):', e.message)), 20000);
  return r;
}

module.exports = { bekorKirit, bekorQaytaYasa, bekorBuyruqSkan, bekorXabarnomaSkan, qadamBekorKirit, bekorTasdiq, bekorQaytarish };
module.exports._ichki = { bekorShartnoma, bekorXatlar, bekorTekshir, bekorJurnalYangi, bekorKeyingi, hujjatYasa, qatorYoz, driveGa, navbatga, koprik19, koprik110, boshla, saqla, tasdiqQollash, holatYoz, bekorSkanOldin, bekorSkanSana, bekorSh, kat, BEKOR_VARAQLAR, koprikVerTozala: () => { kv = { ver: '', t: 0 }; } };
