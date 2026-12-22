// AKS TIZIM — 👤 Mijozlar: qidiruv (Mijoz.gs v2.2 dagi mijozQidir ning serverdagi o'rni).
// Manba: ko'zgudagi 02_Mijozlar, 03_Sotuv_shartnomalar, 04_Ijara_shartnomalar. Natija eski tizim bilan BIR XIL shaklda.
'use strict';
const S = require('./sessiya');
const V = require('../lib/varaq');
const J = require('../lib/jurnallar');
const KR = require('../lib/korinish');   // shartnoma holati bo'yicha ko'rinish (18.10.2026)

const MJ_HUQUQ = ['shartnoma', 'undiruv', 'hujjat', 'tolov', 'xat', 'yurist'];

const mjBor = u => !!(u.admin || MJ_HUQUQ.some(h => u.huquq.includes(h)));
async function mjRuxsat(kodSes) {
  const u = await S.ruxsat(kodSes);
  if (!mjBor(u)) throw new S.Xato('Mijozlar bo\'limiga ruxsatingiz yo\'q.');
  return u;
}

const { lat } = require('../lib/odam_mos');   // qidiruv uchun: kirill → lotin (22.12.2026: umumiy qidiruv bilan bitta joyda)

// mid → [{no, tur, dokon, holati}]
async function shartnomalar() {
  const SH = {};
  (await V.qatorlar('03_Sotuv_shartnomalar')).forEach(({ r }) => {
    if (!r[0]) return; const mid = String(r[4] || '').trim();
    (SH[mid] = SH[mid] || []).push({ no: String(r[0]).trim(), tur: 'sotuv', dokon: String(r[5] || ''), holati: String(r[13] || ''), und: String(r[17] || '') });
  });
  (await V.qatorlar('04_Ijara_shartnomalar')).forEach(({ r }) => {
    if (!r[0]) return; const mid = String(r[5] || '').trim();
    (SH[mid] = SH[mid] || []).push({ no: String(r[0]).trim(), tur: 'ijara', dokon: String(r[4] || ''), holati: String(r[2] || '') });
  });
  return SH;
}

// Shu xodimga ko'rinadigan mijozlar: [{ r, id, sh }]. Umumiy qidiruv (api/odam_qidir.js) ham shundan oladi — ko'rinish qoidasi bitta joyda.
async function koringanMijozlar(u) {
  const k = await KR.korish(u), SH = await shartnomalar(), R = [];
  (await V.qatorlar('02_Mijozlar')).forEach(({ r }) => {
    if (!r[0]) return;
    const id = String(r[0]).trim(), shA = SH[id] || [], sh = shA.filter(s => k(s.holati, s.und, s.no));
    if ((shA.length || k.cheklangan) && !sh.length) return;   // faqat yashirin shartnomalari bor mijoz (undiruvchi/yurist — shartnomasizi ham) ko'rinmaydi
    R.push({ r, id, sh });
  });
  return R;
}
// Mijoz yozilgan matnga aynan mosmi: ism (ketma-ket), telefon, pasport, ID, shartnoma raqami, do'kon
function mijozMos(q) {
  const ql = lat(q), qd = q.replace(/\D/g, ''), qu = q.toUpperCase().replace(/\s/g, '');
  return ({ r, id, sh }) => {
    const tel = String(r[4] || '').replace(/\D/g, ''), tel2 = String(r[5] || '').replace(/\D/g, ''), pas = String(r[6] || '').toUpperCase().replace(/\s/g, '');
    return lat(r[2]).indexOf(ql) >= 0 || (qd.length >= 4 && (tel.indexOf(qd) >= 0 || tel2.indexOf(qd) >= 0)) || (qu.length >= 4 && pas.indexOf(qu) >= 0) || id === q
      || sh.some(s => s.no.toUpperCase().indexOf(qu) >= 0 && qu.length >= 3) || sh.some(s => s.dokon.toUpperCase() === qu);
  };
}
const shNomi = s => s.no + (s.holati && /bekor|yakun/i.test(s.holati) ? ' (' + s.holati + ')' : '');

async function mijozQidir([kodSes, q]) {
  const u = await mjRuxsat(kodSes);
  q = String(q || '').trim(); const royxatRejim = q === '*';   // v27.172: «*» — ro'yxat rejimi: oxirgi 40 mijoz (sahifa ochilganda, qidiruvsiz)
  if (!royxatRejim && q.length < 2) return { royxat: [] };
  const mos = mijozMos(q);
  const R = (await koringanMijozlar(u)).filter(z => royxatRejim || mos(z))
    .map(({ r, id, sh }) => ({ id, fish: String(r[2] || ''), tel: r[4] || '', pasport: r[6] || '', shartnomalar: sh.map(shNomi), dokonlar: sh.map(s => s.dokon).filter(Boolean) }));
  if (royxatRejim) { R.sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0)); return { royxat: R.slice(0, 40), jami: R.length, royxatRejim: true }; }
  return { royxat: R.slice(0, 25), jami: R.length };
}

// ------------------------------------------------------------------ karta (Mijoz.gs mijozKarta v2.2 bilan bir xil)
async function mijozKarta([kodSes, mid]) {
  const u = await mjRuxsat(kodSes);
  mid = String(mid || '').trim(); if (!mid) throw new S.Xato('Mijoz ID yo\'q.');
  const M2 = await V.qatorlar('02_Mijozlar');
  const row = M2.find(({ r }) => String(r[0] || '').trim() === mid);
  if (!row) throw new S.Xato('Mijoz topilmadi: ' + mid);
  const r = row.r;
  const mijoz = { id: mid, turi: r[1] || '', fish: r[2] || '', tel: r[4] || '', tel2: r[5] || '', pasport: r[6] || '', iib: [r[7], r[8]].filter(Boolean).join(', '), pSana: r[9] || '', pMuddat: r[10] || '', jshshir: r[11] || '',
    manzil: [r[13], r[14], r[15], r[16], r[17] ? r[17] + '-uy' : '', r[18] ? r[18] + '-xonadon' : ''].filter(Boolean).join(', '), izoh: r[23] || '' };
  const num = V.son;
  const k = await KR.korish(u), YO = {};
  // shartnomalar
  const SH = [], NO = {};
  // 02.11.2026 (3-bosqichga tayyorgarlik): hisoblangan ustunlar (03 Z–AG, 04 AC) ko'ringan matndan emas, XOM qiymatdan (x0) — aks-baza xom: 0 farq
  (await V.qatorlar('03_Sotuv_shartnomalar')).forEach(({ r: x, x: x0 }) => { if (!x[0] || String(x[4] || '').trim() !== mid) return; if (!k(x[13], x[17], String(x[0]).trim())) { YO[String(x[0]).trim()] = 1; return; } NO[String(x[0]).trim()] = 1;
    SH.push({ no: String(x[0]).trim(), tur: 'sotuv', sana: x[2] || '', dokon: x[5] || '', maydon: x[6] || '', holati: x[13] || '', qiymat: num(x0[25]), asosiyQiymat: num(x0[22]), oylik: num(x0[26]), tolangan: num(x0[27]), asosiy: num(x0[28]), qoshimcha: num(x0[29]), jami: num(x0[30]), muddati: num(x0[31]), kechikkan: num(x0[32]), undiruvchi: x[17] || '', bekorSana: x[14] || '' }); });
  (await V.qatorlar('04_Ijara_shartnomalar')).forEach(({ r: x, x: x0 }) => { if (!x[0] || String(x[5] || '').trim() !== mid) return; if (!k(x[2], '', String(x[0]).trim())) { YO[String(x[0]).trim()] = 1; return; } NO[String(x[0]).trim()] = 1;
    SH.push({ no: String(x[0]).trim(), tur: 'ijara', sana: x[1] || '', dokon: x[4] || '', maydon: x[13] || '', holati: x[2] || '', bosh: x[9] || '', tugash: x[10] || '', muddat: x[11] || '', bepul: x[12] || '', oylik: num(x[14]), faoliyat: x[18] || '', masul: x[20] || '', bepulTugash: V.korSana(x0[28]) || '', bekorSana: x[3] || '' }); });
  if (!SH.length && (Object.keys(YO).length || k.cheklangan)) throw new S.Xato('Mijoz topilmadi: ' + mid);
  try { const M = await require('../lib/sorovlar').ochiqSorovlar(); SH.forEach(sh => { if (M[sh.no]) sh.sorovlar = M[sh.no]; }); } catch (e) { }   // v27.178: ochiq so'rovlar (kelishuv, imzosiz, bekor, yurist, qayta tuzish)   // faqat yashirin shartnomalari bor (undiruvchi/yurist — shartnomasiz ham)
  // 03b: keyingi to'lov sanasi va jadval tugashi
  const bugunIso = V.bugun(); const JD = {}, JDR = {};
  (await V.qatorlar('03b_Tolov_jadvali')).forEach(({ x }) => { const no = String(x[1] == null ? '' : x[1]).trim(); if (!NO[no]) return; const d = V.iso(x[3]); if (!d) return; (JD[no] = JD[no] || []).push(d); (JDR[no] = JDR[no] || []).push({ tartib: num(x[2]), sana: d, summa: num(x[4]), turi: x[6] || '' }); });
  SH.forEach(s => { const L = (JD[s.no] || []).sort(); if (!L.length) return; s.tugash = L[L.length - 1].split('-').reverse().join('.'); const k = L.find(d => d >= bugunIso); s.keyingi = k ? k.split('-').reverse().join('.') : 'jadval tugagan'; });
  // do'konlar (01_Dokonlar)
  const DK = []; const DKN = {}; SH.forEach(s => { if (s.dokon && !/bekor/i.test(s.holati)) DKN[String(s.dokon).trim()] = s; });
  // 02.11.2026: hisoblangan ustunlar (01 Q, S, V–Z; 05 M) — xom qiymatdan (x0)
  if (Object.keys(DKN).length) (await V.qatorlar('01_Dokonlar')).forEach(({ r, x: x0 }) => { const id = String(r[0] || '').trim(); const s = DKN[id]; if (!s) return;
    const real = num(r[5]), sh = num(s.maydon);
    DK.push({ id, blok: r[2] || '', qavat: r[3] || '', raqam: r[4] || '', real, shartnoma: sh, farq: real && sh ? Math.round((real - sh) * 100) / 100 : 0, qurilish: r[7] || '', taqiq: r[8] || '', rais: r[11] || '',
      zona: V.matn(x0[16]) || '', no: s.no, tur: s.tur, egasi: V.matn(x0[18]) || '', ijaraNo: V.matn(x0[21]) || '', ijarachi: V.matn(x0[22]) || '', faoliyat: V.matn(x0[23]) || '', savdo: V.matn(x0[24]) || '',
      xarita: V.matn(x0[25]) || '', hujjat: r[26] || '', narx: num(r[6]) }); });
  // to'lovlar
  const T = [];
  (await V.qatorlar('05_Tolovlar')).forEach(({ r: x, x: x0 }) => { if (!x[0]) return; if ((NO[String(x[2] || '').trim()] || V.matn(x0[12]).trim() === mid) && !YO[String(x[2] || '').trim()]) T.push({ id: String(x[0]).trim(), sana: x[1] || '', sanaIso: V.iso(x0[1]) || V.iso(x[1]) || '', no: x[2] || '', summa: num(x[3]), shakl: x[4] || '', hujjat: x[5] || '', kim: x[9] || '', izoh: x[11] || '' }); });
  T.reverse();
  // 19.11.2026: TO'LOV JADVALI QATOR-QATOR — har qator holati, har to'lov «nimani yopdi», keyingi to'lov, progress (lib/jadval_holat — bazadagi AB/AF/AG formulalari bilan bir xil, 206/206 shartnomada tekshirilgan)
  { const JH = require('../lib/jadval_holat'); const BUF = {};
    (await V.qatorlar('05b_Bufer_tolovlar')).forEach(({ r: x, x: x0 }) => { if (!x[0]) return; const no = String(x[2] || '').trim(); if (NO[no] && String(x[6] || '').trim() === 'Буферда') (BUF[no] = BUF[no] || []).push({ id: 'b' + String(x[0]).trim(), sana: V.iso(x0[1]) || V.iso(x[1]) || bugunIso, summa: num(x[3]), bufer: true }); });
    const dmy = d => d ? String(d).split('-').reverse().join('.') : '';
    SH.forEach(s => { if (s.tur !== 'sotuv' || !(JDR[s.no] || []).length) return;
      const tl = T.filter(t => String(t.no).trim() === s.no).map(t => ({ id: t.id, sana: t.sanaIso, summa: t.summa, shakl: t.shakl })).concat(BUF[s.no] || []);
      const jh = JH.jadvalHolat({ qatorlar: JDR[s.no], tolovlar: tl, bugun: bugunIso, qiymat: s.asosiyQiymat || s.qiymat, umumiy: s.qiymat });   // 03 W — asosiy, Z — umumiy (W + qo'shimcha maydon)
      s.jadval = jh.qatorlar.map(q => ({ tartib: q.tartib, nom: q.nom, sana: dmy(q.sana), summa: q.summa, tolandi: q.tolandi, qoldiq: q.qoldiq, holat: q.holat, kun: q.kun }));
      s.keyingiTolov = jh.keyingi ? { nom: jh.keyingi.nom, sana: dmy(jh.keyingi.sana), summa: jh.keyingi.summa, kechikkan: jh.keyingi.kechikkan } : null;
      s.progress = jh.progress; s.jadvalSoni = jh.soni; s.jadvalJami = { tolangan: jh.jamiTolangan, muddatiOtgan: jh.muddatiOtgan, kechikkanKun: jh.kechikkanKun, jadvalSumma: jh.jadvalSumma, umumiy: jh.umumiy, farq: Math.round(jh.jadvalSumma - jh.umumiy) };
      jh.tolovlar.forEach(y => { const t = T.find(z => z.id === y.id); if (t) t.yopdi = y.yopdi; }); }); }
  // ↩ KO-2 (06.11.2026): mijozga qaytarilganlar va to'lov pulidan boshqa mijozga berilganlar
  const KX = await require('../lib/ko2_xarita').ko2Xarita();
  T.forEach(t => { const k = KX.manba[t.id]; if (k) t.ko2 = k.map(z => ({ raqam: z.raqam, olindi: z.olindi, fish: z.fish, no: z.no, holati: z.holati })); });
  const QK = [].concat(...Object.keys(NO).map(no => KX.shartnoma[no] || []));
  // xatlar, hujjatlar, undiruv, yurist
  const X = (await J.xatJurnal()).filter(h => NO[h.no]).map(h => ({ raqam: h.raqam, no: h.no, sana: h.sana, shablon: h.shablon, bosqich: h.bosqich, holati: h.holati, yetSana: h.yetSana, kim: h.kim })).reverse();
  const H = (await J.hujjatJurnal()).filter(h => NO[h.no]).map(h => ({ id: h.id, no: h.no, turi: h.turi, sana: h.sana, nom: h.nom, kim: h.kim, vaqt: h.vaqt, holati: h.holati, faylId: h.faylId })).reverse();
  const U = (await J.undJurnal()).filter(j => NO[j.no]).map(j => ({ sana: j.sana ? String(j.sana).split('-').reverse().join('.') : '', no: j.no, chora: j.chora, mazmun: j.mazmun, vada: j.vadaSana ? String(j.vadaSana).split('-').reverse().join('.') : '', vadaSumma: j.vadaSumma, natija: j.vadaNatija || j.natija, kim: j.kim })).reverse();
  const Y = (await J.yuIshlar()).filter(i => NO[i.no]).map(i => ({ no: i.no, holati: i.holati, yurist: i.yurist, topshirilgan: i.topshirilgan, davoNo: i.davoNo, qaror: i.qaror }));
  // tashriflar (telefon bo'yicha)
  const tel = String(mijoz.tel || '').replace(/\D/g, '').slice(-9); const TS = [];
  if (tel.length === 9) { (await V.qatorlar('01b_Tashrif_jurnali')).forEach(({ r: x }) => { if (x[0] && String(x[3] || '').replace(/\D/g, '').slice(-9) === tel) TS.push({ sana: x[1] || '', maqsad: String(x[6] || '').replace(' масаласида', ''), izoh: x[7] || '', kim: x[8] || '', turi: String(x[16] || '').trim() === 'Telefon' ? 'Telefon' : 'Tashrif' }); }); TS.reverse(); }
  const faol = SH.filter(s => !/bekor|yakun/i.test(s.holati));
  // hujjatlar nazorati
  const bor = {}; H.forEach(h => { if (h.holati === 'Faol') bor[h.no + '|' + h.turi] = h; });
  const pasBor = H.find(h => h.holati === 'Faol' && h.turi === 'PASPORT');
  const pIso = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(String(mijoz.pMuddat || '')); const pQ = pIso ? Math.round((new Date(pIso[3] + '-' + pIso[2] + '-' + pIso[1] + 'T12:00:00Z') - new Date(bugunIso + 'T12:00:00Z')) / 86400000) : null;
  const nazorat = faol.map(s => ({ no: s.no, tur: s.tur, sana: s.sana, royxat: [
    { turi: 'SHARTNOMA', nom: 'Shartnoma skani (imzolangan)', bor: bor[s.no + '|SHARTNOMA'] || null },
    { turi: 'PASPORT', nom: 'Pasport nusxasi', bor: bor[s.no + '|PASPORT'] || pasBor || null },
    { turi: 'DALOLATNOMA', nom: 'Qabul-topshirish dalolatnomasi', bor: bor[s.no + '|DALOLATNOMA'] || null }] }));
  // topshiriqlar
  const TP = (await J.topRows()).filter(t => (NO[t.no] || t.mid === mid) && !YO[t.no]).map(J.topKor).reverse();
  return { ok: true, mijoz, shartnomalar: SH, dokonlar: DK, nazorat, pasportQolgan: pQ, topshiriqlar: TP.slice(0, 40), tolovlar: T.slice(0, 60), qaytarishlar: QK, xatlar: X, hujjatlar: H, chora: U.slice(0, 60), yurist: Y, tashriflar: TS.slice(0, 40),
    jami: { shartnoma: SH.length, faol: faol.length, qiymat: faol.reduce((a, s) => a + (s.qiymat || 0), 0), qarz: faol.reduce((a, s) => a + (s.jami || 0), 0), asosiy: faol.reduce((a, s) => a + (s.asosiy || 0), 0), qoshimcha: faol.reduce((a, s) => a + (s.qoshimcha || 0), 0),
      muddati: faol.reduce((a, s) => a + (s.muddati || 0), 0), tolangan: SH.reduce((a, s) => a + (s.tolangan || 0), 0), tolovSoni: T.length, oxirgiTolov: T[0] || null },
    admin: u.admin, huquq: u.huquq };
}

module.exports = { mijozQidir, mijozKarta, _lat: lat,   // _lat — bron_ism.js ham shu qidiruv qoidasi bilan
  _ichki: { mjBor, koringanMijozlar, mijozMos, shNomi } };   // umumiy qidiruv uchun (api/odam_qidir.js)
