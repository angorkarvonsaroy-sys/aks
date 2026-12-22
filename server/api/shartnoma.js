// AKS TIZIM — shartnoma tuzish va to'lov bo'limlarining o'qish amallari serverda (Kod.gs v9.7; natija eski tizim bilan bir xil):
//   shartnomaBoshlang (forma uchun ro'yxatlar) · bugungiTolovlar (bugun kiritilgan to'lovlar)
// Saqlash (shartnomaSaqlash, mijozSaqlash, ijaraSaqlash) — eski tizimda (ko'prik); tolovSaqlash, tashrifSaqlash — api/kassa.js.
'use strict';
const S = require('./sessiya');
const V = require('../lib/varaq');
const KR = require('../lib/korinish');   // shartnoma holati bo'yicha ko'rinish (18.10.2026)

const SHARTNOMA_TURLARI = ['Тайёр дўкон (Муддатли тўлов шартномаси)', 'Қурилаётган дўкон (Муддатли тўлов шартномаси)',
  'Тайёр дўкон (100% тўлов шартномаси)', 'Қурилаётган дўкон (100% тўлов шартномаси)'];
const { NARX_JADVAL, narxHisob } = require('../lib/narx');   // rasmiy prays-list (ijara hujjati ham shundan oladi)

function aOxiri(rows) { let m = 0; rows.forEach(({ n, x }) => { if (x[0] !== null && x[0] !== undefined && x[0] !== '') m = n; }); return rows.filter(z => z.n <= m); }
const kor = (r, n) => { const o = []; for (let i = 0; i < n; i++) o.push(r[i] == null ? '' : String(r[i])); return o; };
const xom = (x, n) => { const o = []; for (let i = 0; i < n; i++) o.push(x[i] == null ? '' : x[i]); return o; };
function oraliq(rows, bosh, soni) { const M = {}; rows.forEach(z => { M[z.n] = z; }); const o = []; for (let n = bosh; n < bosh + soni; n++) o.push(M[n] || { n, x: [], r: [] }); return o; }

// 22.12.2026: shartnoma varag'ida bo'sh yoki xato chiqadigan mijoz ma'lumotlari — PDF chiqqandan keyin emas, mijoz tanlanganda aytiladi
// (ro'yxat lib/sotuv_hujjat.js dagi «bosh» bilan bir xil)
function mijozKam(r) {
  const b = i => !String(r[i] == null ? '' : r[i]).trim();
  const K = [[6, 'pasport'], [11, 'JSHSHIR'], [9, 'pasport berilgan sana'], [14, 'manzil (tuman)'], [4, 'telefon']].filter(z => b(z[0])).map(z => z[1]);
  const p = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(String(r[10] || '').trim());
  if (p && p[3] + '-' + p[2] + '-' + p[1] < V.bugun()) K.push('pasport muddati tugagan (' + p[0] + ')');
  if (!b(11) && String(r[11]).replace(/\D/g, '').length !== 14) K.push('JSHSHIR 14 raqam emas');
  return K;
}
async function shartnomaBoshlang([kodSes]) {
  const u = await S.ruxsat(kodSes, 'shartnoma');
  const [R2, R1b, R1, RL, R4, RH, R3, R7] = await Promise.all(['02_Mijozlar', '01b_Tashrif_jurnali', '01_Dokonlar', '08_Lugatlar', '04_Ijara_shartnomalar', '08b_Hududlar', '03_Sotuv_shartnomalar', '07_Xodimlar'].map(v => V.qatorlar(v)));
  const mijozlar = aOxiri(R2).map(z => kor(z.r, 25)).filter(r => r[0]).map(r => ({
    id: Number(r[0]), fish: r[2], tel: r[4], pasport: r[6], jshshir: r[11], viloyat: r[13], tuman: r[14], mfy: r[15], kam: mijozKam(r) }));
  const byTel = {};
  for (const r of aOxiri(R1b).map(z => kor(z.r, 7))) {
    if (!r[0] || !r[3]) continue;
    const o = byTel[r[3]] || (byTel[r[3]] = { tel: r[3], soni: 0 });
    o.soni++; o.fish = r[2]; o.manzil = r[4]; o.kasb = r[5]; o.sana = r[1]; o.maqsad = r[6];
  }
  const mijozTel = new Set(mijozlar.map(x => x.tel));
  const tashriflar = Object.values(byTel).filter(x => !mijozTel.has(x.tel));
  const dokonlar = R1.filter(V.dokonMi).map(z => xom(z.x, 26)).filter(r => r[0]).map(r => ({
    id: String(r[0]), blok: String(r[2]), qavat: Number(r[3]), no: String(r[4] == null ? '' : r[4]).trim(), maydon: Number(r[5]), baza: Number(r[6]),   // 28.11: no matn («2A»)
    umumiy: Number(r[15]), qurilish: String(r[7]), taqiq: String(r[8]) === 'Ha', rais: String(r[11]) === 'Ha', zona: r[16] === '' ? '' : Number(r[16]),
    sotuvNo: String(r[17] || ''), egasi: String(r[18] || ''), ijara: String(r[21] || ''), ijarachi: String(r[22] || '') }));
  // 03.12.2026 (direktor qarori): JUFT DO'KON (hojatxona L-1-12 + L-1-13) \u2014 ro'yxatda BITTA bo'lib turadi.
  // Asosiysining maydoni ikkalasining yig'indisi, ikkinchisi ro'yxatdan chiqadi \u2014 alohida tanlab bo'lmaydi.
  { const JF = require('../lib/juft'), xar = {}; dokonlar.forEach(z => { xar[z.id] = z; });
    for (const a in JF.JUFT) { const A = xar[a], B = xar[JF.JUFT[a].juft]; if (!A || !B) continue;
      A.maydon = Math.round((A.maydon + B.maydon) * 100) / 100;
      A.umumiy = Math.round(A.baza * A.maydon);
      A.juft = B.id; A.juftNomi = JF.nomi(a);
      if (!A.sotuvNo && B.sotuvNo) { A.sotuvNo = B.sotuvNo; A.egasi = B.egasi; }
      if (!A.ijara && B.ijara) { A.ijara = B.ijara; A.ijarachi = B.ijarachi; }
      const i = dokonlar.indexOf(B); if (i >= 0) dokonlar.splice(i, 1); } }
  const faoliyat = oraliq(RL, 2, 300).map(z => String(xom(z.x, 8)[7] || '').trim()).filter(Boolean);   // 27.11.2026: 30 → 300 — xodim yozgan yangi turlar H ustuniga qo'shilib boradi (ijaraSaqlash)
  let mx4 = 99; for (const z of aOxiri(R4)) { const mm = /^IJ-27\/(\d+)$/.exec(String(z.x[0] || '')); if (mm) mx4 = Math.max(mx4, Number(mm[1])); }
  const hud = oraliq(RH, 2, 210).map(z => xom(z.x, 2)).filter(r => r[0] && r[1]).map(r => [String(r[0]), String(r[1])]);
  let mx = 0; for (const z of aOxiri(R3)) { const mm = /^27\/(\d+)$/.exec(String(z.x[0] || '')); if (mm) mx = Math.max(mx, Number(mm[1])); }
  // 01.11.2026: undiruvchilar ro'yxati 07 O formulasidan emas — ilovadagi huquqdan: ishlayapti va «undiruv» huquqi bor, yana direktor (ID 1,
  // eski formuladagidek). Ilovadan qo'shilgan yangi xodimda O formulasi yo'q edi — u bu ro'yxatga tushmasdi. Monitoring ham huquqqa qaraydi.
  // 01.11 dagi ma'lumotda natija eskisi bilan bir xil (3 kishi, shu tartibda).
  const huqRoy = v => String(v == null ? '' : v).toLowerCase().split(',').map(h => h.trim()).filter(Boolean);
  const undiruvchilar = R7.filter(z => String(z.x[10] || '').trim() === 'Ishlayapti' && (huqRoy(z.x[18]).includes('undiruv') || String(z.x[0]).replace(/\.0$/, '') === '1'))
    .map(z => String(z.x[1] || '').trim()).filter(Boolean);
  // holati bo'yicha yashirin shartnomalar: do'kon band ko'rinadi, lekin egasi / shartnoma raqami — «*».
  // 23.10.2026 (direktor qarori, Zaynab holati): MIJOZ ro'yxatdan OLINMAYDI — avval «faqat yashirin shartnomali mijoz ro'yxatda yo'q» edi (18.10 2-bosqich), lekin
  // bekor qilingan shartnomali mijozga yangi shartnoma tuzish kerak bo'lganda xodim uni ro'yxatda ko'rmay «yangi mijoz» qilardi, mijozSaqlash esa «bu pasport
  // allaqachon ro'yxatda (ID …) — ro'yxatdan tanlang» deb to'xtatardi — boshi berk ko'cha. Eski tizim (Kod.gs shartnomaBoshlang) mijozni hech qachon yashirmagan.
  // Yashirinlik shartnomaga tegishli (raqami, do'koni, to'lovi) — mijozning o'zi (F.I.Sh, pasport, manzil) yangi shartnoma uchun ko'rinaveradi.
  // 22.12.2026: do'kon bronda bo'lsa oynada ko'rinadi (avval faqat do'kon kartasida edi — bronni ko'rmay boshqa odamga sotib yuborish mumkin edi).
  try { const BO = await require('./sotuv')._ichki.bronOchiqlar();
    dokonlar.forEach(d => { const L = BO[d.id.toUpperCase()]; if (L) d.bron = L.map(b => ({ fish: b.fish, tel: b.tel, sana: b.sana, tugash: b.tugash, otdi: b.holati !== 'Faol', pul: b.pul ? b.izoh : '', kim: b.kim })); }); }
  catch (e) { console.error('shartnomaBoshlang (bron):', e.message); }
  const Y = await KR.yopiqlar(u);
  if (Y.size) dokonlar.forEach(d => { if (d.sotuvNo && Y.has(d.sotuvNo.trim())) { d.sotuvNo = '*'; d.egasi = '*'; } if (d.ijara && Y.has(d.ijara.trim())) { d.ijara = '*'; d.ijarachi = '*'; } });
  // 19.11.2026: masʼul sotuvchi ro'yxati — ishlayapti va «tashrif» huquqi bor xodimlar (sotuv bo'limi), yana direktor
  const sotuvchilar = R7.filter(z => String(z.x[10] || '').trim() === 'Ishlayapti' && (huqRoy(z.x[18]).includes('tashrif') || String(z.x[0]).replace(/\.0$/, '') === '1'))
    .map(z => String(z.x[1] || '').trim()).filter(Boolean);
  // 22.12.2026: ko'rsatiladigan «keyingi raqam» saqlashdagi bilan bir xil bo'lsin — qayta tuzish loyihasi band qilgan raqam o'tkaziladi
  // (22.12 da oynada 27/390 turgan, shartnoma esa 27/391 bo'lib saqlangan: 27/390 — loyihada band).
  let kn = mx + 1;
  try { const band = new Set(); (await V.qatorlar('06k_Qayta_tuzish')).forEach(({ x }) => { if (['Loyiha', 'Qaytarildi', 'Tekshiruvda', 'Yozilmoqda'].includes(String(x[2] || ''))) band.add(String(x[4] || '').trim()); });
    (await V.qatorlar('03b_Tolov_jadvali')).forEach(({ x }) => { band.add(String(x[1] == null ? '' : x[1]).trim()); });
    while (band.has('27/' + kn)) kn++; } catch (e) { console.error('shartnomaBoshlang (raqam):', e.message); }
  // 27.11.2026: oxirgi / oxirgiIjara — Index pdfNo katagiga oxirgi shartnoma raqami (direktor). DIQQAT: bu qatorga «//» izoh qo'yilmaydi — 27.11 da shunday izoh qatorning qolganini yutib, Yangi shartnoma oynasi 15 daqiqa ishlamagan.
  return { mijozlar, tashriflar, dokonlar, hud, keyingi: '27/' + kn, keyingiIjara: 'IJ-27/' + (mx4 + 1), oxirgi: mx ? '27/' + mx : '', oxirgiIjara: mx4 > 99 ? 'IJ-27/' + mx4 : '', faoliyat, turlar: SHARTNOMA_TURLARI, undiruvchilar, sotuvchilar, admin: u.admin, narxJadval: NARX_JADVAL,
    bugun: V.bugun() };
}

async function bugungiTolovlar([kodSes]) {
  const u = await S.ruxsat(kodSes, 'tolov');
  const R = aOxiri(await V.qatorlar('05_Tolovlar'));
  if (!R.length) return { royxat: [], jami: 0 };
  const last = R[R.length - 1].n;
  const bugun = V.bugun().split('-').reverse().join('.');
  const from = Math.max(2, last - 400);
  const v = oraliq(R, from, last - from + 1).map(z => { const r = kor(z.r, 14); r[13] = V.matn(z.x[13]); return r; });   // 05 N Mijoz_FISH — xom qiymatdan (02.11.2026)
  const Y = await KR.yopiqlar(u);
  const royxat = v.filter(r => String(r[10]).indexOf(bugun) === 0 && (u.admin || r[9] === u.fish) && !Y.has(String(r[2]).trim()))
    .map(r => ({ id: r[0], sana: r[1], no: r[2], summa: Number(String(r[3]).replace(/[^\d]/g, '')), shakl: r[4], fish: r[13], kim: r[9], vaqt: String(r[10]).slice(11, 16) }));
  // ↩ naqd to'lov pulidan KO-2 bilan mijozga qaytarilgani (06.11.2026)
  const KX = await require('../lib/ko2_xarita').ko2Xarita();
  royxat.forEach(x => { const k = KX.manba[String(x.id).trim()]; if (k) x.ko2 = k.map(z => ({ raqam: z.raqam, olindi: z.olindi, fish: z.fish, no: z.no, holati: z.holati })); });
  return { royxat: royxat.reverse(), jami: royxat.reduce((s, x) => s + x.summa, 0) };
}

// ------------------------------------------------------------------ 🧮 jadvalHisob — narx, qiymat va to'lov jadvali (saqlashdan oldin ko'rsatish uchun)
function sovga(boshl, oy) {
  if (!oy) return 'Умра сафарига йўлланма + замонавий телевизор';
  if (boshl >= 120000000) return '12-ўлчамли кондиционер';
  if (boshl >= 60000000) return 'Замонавий телевизор';
  return 'Мотивацион эсдалик совғалари';
}
function utc(s) { const p = String(s).split('-').map(Number); if (p.length !== 3 || !p[0]) throw new S.Xato('Sana noto\'g\'ri: ' + s); return new Date(Date.UTC(p[0], p[1] - 1, p[2])); }
const isoG = dt => dt.toISOString().slice(0, 10);
function oyQosh(dt, n, kun) {
  const y = dt.getUTCFullYear(), mo = dt.getUTCMonth() + n;
  const oxiri = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, mo, Math.min(kun || dt.getUTCDate(), oxiri)));
}
async function jadvalHisob([kodSes, d]) {
  await S.ruxsat(kodSes, 'shartnoma');
  d = d || {};
  const baza = Number(d.baza), maydon = Number(d.maydon), boshl = Math.round(Number(d.boshl) || 0), oy = Math.round(Number(d.oy) || 0);
  if (!baza || !maydon) throw new S.Xato('Do\'kon tanlanmagan.');
  let n = narxHisob(baza, boshl, oy);
  if (d.narxQolda && Number(d.narxQolda) > 0) n = { narx: Math.round(Number(d.narxQolda)), manba: 'Qo\'lda kiritilgan narx (direktor)' };
  const qiymat = Math.round(maydon * n.narx);
  if (boshl > qiymat) throw new S.Xato('Boshlang\'ich to\'lov shartnoma qiymatidan katta.');
  const qoldiq = qiymat - boshl;
  const jadval = [];
  const sd = utc(d.sana);
  const bk = Math.round(Number(d.bkun) || 0);
  const bsana = new Date(sd.getTime() + bk * 86400000);
  if (oy > 0 && boshl > 0) jadval.push({ t: 0, sana: isoG(bsana), summa: boshl, turi: 'Boshlang\'ich' });
  if (oy > 0) {
    const oylik = Math.floor(qoldiq / oy / 100) * 100;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d.birinchi || ''))) throw new S.Xato('Birinchi oylik sanasi kiritilmagan.');
    let cur = utc(d.birinchi); let yig = 0;
    for (let i = 1; i <= oy; i++) {
      const s = (i === oy) ? qoldiq - yig : oylik; yig += s;
      jadval.push({ t: i, sana: isoG(cur), summa: s, turi: 'Oylik' });
      cur = oyQosh(cur, 1, Number(d.tkun));
    }
  } else jadval.push({ t: 0, sana: isoG(bsana), summa: qiymat, turi: 'Boshlang\'ich' });
  return { narx: n.narx, manba: n.manba, qiymat, oylik: oy > 0 ? (jadval.find(j => j.t === 1) || {}).summa : 0, foiz: qiymat ? boshl / qiymat : 0, sovga: sovga(boshl, oy), jadval };
}

// 🚶 bugungiTashriflarHammasi (TashrifUmumiy.gs v16.5) — tashriflar ro'yxati (kim yozgani bilan)
// 07.11.2026 (direktor, v27.94): istalgan kun yoki oraliq — [kod, dan, gacha] (yyyy-mm-dd). Berilmasa — bugun (avvalgidek).
// Avval faqat oxirgi 300 qator o'qilardi — eski sanalar chiqmasdi; endi butun jurnal (ko'zgudan, tez).
const isoOl = v => { const m = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(String(v || '').trim()); return m ? m[3] + '-' + m[2] + '-' + m[1] : ''; };
async function bugungiTashriflarHammasi([kodSes, dan, gacha]) {
  await S.ruxsat(kodSes, 'tashrif');
  const bugun = V.bugun(), IZ = /^\d{4}-\d{2}-\d{2}$/;
  let d1 = IZ.test(String(dan || '')) ? String(dan) : bugun, d2 = IZ.test(String(gacha || '')) ? String(gacha) : d1;
  if (d2 < d1) { const t = d1; d1 = d2; d2 = t; }
  if ((new Date(d2) - new Date(d1)) / 864e5 > 366) throw new S.Xato('Oraliq 1 yildan oshmasin');
  const R = aOxiri(await V.qatorlar('01b_Tashrif_jurnali'));
  // 28.11.2026 (Zaynab): ro'yxatda mijoz haqida yozilgani ham ko'rinsin — tashrif izohi, manzili, natijasi va keyingi qadam (01c natijalar)
  const N = {}; try { const ST = require('./sotuv')._ichki; (await ST.natijaKozgu()).forEach(z => { N[String(z.Tashrif_ID == null ? '' : z.Tashrif_ID).trim()] = z; }); } catch (e) { }
  const nomi = k => { try { return require('./sotuv')._ichki.natNomi(k); } catch (e) { return String(k || ''); } };
  const royxat = R.filter(z => z.n >= 2).map(z => kor(z.r, 17)).filter(r => { const i = r[0] && isoOl(r[1]); return i && i >= d1 && i <= d2; })   // 📞 turi — 01b Q «Murojaat_turi» (bo'sh = Tashrif)
    .map(r => { const n = N[String(r[0]).trim()] || null;
      return { fish: r[2], tel: r[3], maqsad: r[6], kim: r[8], sana: String(r[1]).slice(0, 10), vaqt: String(r[9]).slice(11, 16), turi: r[16].trim() === 'Telefon' ? 'Telefon' : 'Tashrif',
        manzil: String(r[4] || ''), izoh: String(r[7] || ''),
        natija: n ? nomi(n.Natija) : '', sabab: n ? String(n.Sabab || '') : '', qadam: n ? String(n.Keyingi_qadam || '') : '', qadamSana: n && n.Qadam_sana ? V.iso(n.Qadam_sana) : '', natIzoh: n ? String(n.Izoh || '') : '' }; });
  return { royxat: royxat.reverse(), dan: d1, gacha: d2, bugun };
}

module.exports = { shartnomaBoshlang, bugungiTolovlar, jadvalHisob, bugungiTashriflarHammasi };
