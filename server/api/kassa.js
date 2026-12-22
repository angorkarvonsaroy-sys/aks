// AKS TIZIM — 💵 to'lov va 🚶 tashrif bo'limlari serverda (Kod.gs v9.7 bilan bir xil tekshiruvlar, xato matnlari, kataklar va formatlar):
//   tashrifTekshir · bugungiTashriflar — o'qish (ko'zgudan)
//   tashrifSaqlash · tolovSaqlash     — server Google jadvalga O'ZI yozadi (robot «Редактор»)
// Yozish faqat «aks-yozuv-sinov» tekshiruvdan o'tgach yoqiladi (Redis: yozuv_yondi:tolov / yozuv_yondi:tashrif). Yoqilmagan bo'lsa,
// yoki robotda yozish huquqi bo'lmasa — amal avvalgidek eski tizim orqali bajariladi.
// Qator qo'shish Google'ning «append» usuli bilan: shu orada eski tizim ham shu varaqqa qator qo'shsa — ustma-ust tushmaydi;
// yozuvdan 10 va 60 soniya keyin qator yana tekshiriladi (o'zgarib qolsa — «yozuv_ogoh» ro'yxatiga, aks-holat ko'rsatadi).
'use strict';
const BQ = require('../lib/bayroq');   // yozuv/vaqt bayroqlari — standart holat kodda (02.11.2026)
const crypto = require('crypto');
const S = require('./sessiya');
const V = require('../lib/varaq');
const G = require('../lib/google');
const env = require('../lib/env');
const koprik = require('./koprik');
const tetik = require('../lib/kozgu_tetik');
const { redis } = require('../lib/db');

const T05 = '05_Tolovlar', T01b = '01b_Tashrif_jurnali', T03 = '03_Sotuv_shartnomalar', T07 = '07_Xodimlar';
const SHAKLLAR = ['Naqt', 'Bank', 'Plastik', 'Barter'];
const MAQSADLAR = ['Дўкон сотиб олиш масаласида', 'Кредитга дўкон олиш масаласида', 'Ижарага туриш масаласида',
  'Ижарани бекор қилиш масаласида', 'Сотув шартномани бекор қилиш масаласида', 'Бошқа масалада'];
const SOXTA_ISMLAR = ['ali', 'vali', "g'ani", 'gani', 'falonchi', 'pistonchi', 'test', 'тест', 'фалончи', 'мижоз', 'mijoz',
  'номаълум', 'nomalum', "noma'lum", 'али', 'вали', 'ғани', 'гани', 'xxx', 'ххх', 'asd', 'qwe'];
// Ustunlar (1 dan): matn («@»), sana formatlari, formula nusxasi (yuqoridagi qatordan, PASTE_FORMULA) — Kod.gs dagidek
const F05 = { matn: [3, 6], sana: { 2: 'dd.MM.yyyy', 11: 'dd.MM.yyyy HH:mm:ss' }, formula: [13, 15], belgi: 3 };
const F01b = { matn: [4], sana: { 2: 'dd.MM.yyyy', 10: 'dd.MM.yyyy HH:mm:ss' }, formula: [11, 16], belgi: 3 };
// 📞 Murojaat turi (direktor qarori 20.10.2026): 01b Q «Murojaat_turi» — «Tashrif» (o'zi keldi) yoki «Telefon» (qo'ng'iroq qildi).
// Faqat serverda (eski tizim Q ga yozmaydi — bo'sh Q = «Tashrif»). Hisobotlar o'zgarmaydi: telefon murojaati ham o'sha maqsad (G) bo'yicha sanaladi.
// Bir odam bir kunda: bitta «Tashrif» + bitta «Telefon» yozilishi mumkin (har turdan bittadan).
const Q01b = 17, TURLAR = ['Tashrif', 'Telefon'];
const turiOf = v => s(v).trim() === 'Telefon' ? 'Telefon' : 'Tashrif';
let q01bTayyor = false;
async function ustunQTayyor() {   // 01b da Q ustuni (va sarlavhasi) bo'lmasa — qo'shiladi (bir marta)
  if (q01bTayyor) return;
  const m = await G.varaqlar(env.aksBazaId, env.googleKey);
  const v = m.varaqlar.find(x => x.title === T01b); if (!v) throw new Error('Varaq topilmadi: ' + T01b);
  const n = (v.gridProperties && v.gridProperties.columnCount) || 0;
  if (n < Q01b) await G.soralar(env.aksBazaId, [{ appendDimension: { sheetId: v.sheetId, dimension: 'COLUMNS', length: Q01b - n } }], env.googleKey);
  const b = await G.oraliqOqi(env.aksBazaId, T01b, 'Q1', env.googleKey);
  if (!s(b[0] && b[0][0]).trim()) await G.yoz(env.aksBazaId, [{ varaq: T01b, katak: 'Q1', qiymat: [['Murojaat_turi']] }], env.googleKey);
  q01bTayyor = true;
}

const s = v => String(v == null ? '' : v);
function aOxiri(rows) { let m = 0; rows.forEach(({ n, x }) => { if (x[0] !== null && x[0] !== undefined && x[0] !== '') m = n; }); return rows.filter(z => z.n <= m); }
const kor = (r, n) => { const o = []; for (let i = 0; i < n; i++) o.push(r[i] == null ? '' : String(r[i])); return o; };
function oraliq(rows, bosh, soni) { const M = {}; rows.forEach(z => { M[z.n] = z; }); const o = []; for (let n = bosh; n < bosh + soni; n++) o.push(M[n] || { n, x: [], r: [] }); return o; }
const dmy = iso => iso.split('-').reverse().join('.');
function hozirDmyHms() { const d = new Date(Date.now() + 5 * 3600 * 1000), p = n => String(n).padStart(2, '0');
  return p(d.getUTCDate()) + '.' + p(d.getUTCMonth() + 1) + '.' + d.getUTCFullYear() + ' ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + ':' + p(d.getUTCSeconds()); }
const num = x => { const n = Number(x); return isNaN(n) ? 0 : Math.round(n); };   // Kod.gs num_

// ------------------------------------------------------------------ Kod.gs: telefon va ism tekshiruvlari (o'zgarishsiz)
function telNorm(t) { let d = String(t || '').replace(/\D/g, ''); if (d.length === 12 && d.indexOf('998') === 0) d = d.slice(3); return d; }
function telFmt(d) { return d.length === 9 ? d.slice(0, 2) + ' ' + d.slice(2, 5) + ' ' + d.slice(5, 7) + ' ' + d.slice(7) : d; }
function telTekshir(d) {
  if (d.length !== 9) return 'Telefon raqami 9 xonali bo\'lishi kerak (masalan 99 594 44 74).';
  if (!/^(20|33|50|55|61|62|65|66|67|69|70|71|72|73|74|75|76|77|78|79|87|88|90|91|93|94|95|97|98|99)/.test(d)) return 'Telefon operator kodi noto\'g\'ri: ' + d.slice(0, 2);
  if (/^(\d)\1+$/.test(d.slice(2))) return 'Telefon raqami soxta ko\'rinadi.';
  return '';
}
// 22.12.2026: telefon klaviaturasi «O‘» ni U+2018 bilan yozadi — ro'yxatda yo'q edi va «O‘G'LI» o'tmasdi (direktor, 2 ta rasm).
// Barcha tutuq belgilari bitta oddiy «'» ga keltiriladi, ko'rinmas belgilar olib tashlanadi.
function belgiTog(v) { return String(v == null ? '' : v).replace(/[\u200B-\u200F\u2060\uFEFF]/g, '').replace(/[\u2018\u2019\u201A\u201B\u02B9-\u02BD\u02C8\u02CA\u02CB\u0060\u00B4\u2032\u2035\uFF07]/g, "'"); }
function ismTekshir(fish, toliq, lotin) {
  const t = belgiTog(fish || '').replace(/\s+/g, ' ').trim();
  const soz = t.split(' ');
  if (lotin && /[Ѐ-ӿ]/.test(t)) return 'F.I.Sh. ni PASPORTDAGIDEK LOTIN harflarida yozing (kirill harflari bor). Chet el pasporti bo\'lsa — direktor kiritadi.';
  if (soz.length < 2) return 'Familiya va ismni to\'liq yozing (kamida 2 so\'z).';
  if (toliq && soz.length < 3) return 'F.I.Sh. ni pasportdagidek TO\'LIQ yozing: familiya, ism va otasining ismi (kamida 3 so\'z). Hozir ' + soz.length + ' so\'z.';
  const unli = /[aeiouyаеёиоуыэюяўAEIOUYАЕЁИОУЫЭЮЯЎ]/;
  for (const w of soz) {
    const toza = belgiTog(w).replace(/['\-.]/g, '');
    if (!/^[A-Za-zА-Яа-яЁёЎўҚқҒғҲҳ]+$/.test(toza)) return 'Ismda faqat harflar bo\'lishi kerak: «' + w + '»';
    if (toza.length < 2) return 'Juda qisqa so\'z: «' + w + '» — to\'liq yozing.';
    if (toza.length >= 3 && !unli.test(toza)) return 'Tushunarsiz so\'z: «' + w + '» — haqiqiy ism yozing.';
    if (/(.)\1\1/.test(toza.toLowerCase())) return 'Tushunarsiz so\'z: «' + w + '»';
    if (SOXTA_ISMLAR.indexOf(toza.toLowerCase()) >= 0) return '«' + w + '» — haqiqiy ism emas.';
  }
  return '';
}
// xodimTellari_: 07_Xodimlar F ustuni (getValues) → telNorm_
async function xodimTellari() { return (await V.qatorlar(T07)).map(z => telNorm(z.x[5])).filter(Boolean); }

// ------------------------------------------------------------------ umumiy: qulf, yoqilganmi, eski tizim, jurnal qatori
async function qulfBilan(nom, ish) {
  const kalit = 'qulf:' + nom, belgi = crypto.randomBytes(8).toString('hex'), t0 = Date.now();
  while (!(await redis.set(kalit, belgi, 'PX', 30000, 'NX'))) { if (Date.now() - t0 > 20000) throw new S.Xato('Tizim band — birozdan keyin qayta urinib ko\'ring.'); await new Promise(r => setTimeout(r, 150)); }
  try { return await ish(); } finally { if ((await redis.get(kalit)) === belgi) await redis.del(kalit); }
}
async function yoqilgan(nom) { return BQ.yozuv(nom); }
async function eskiTizim(fn, u, args) { const r = await koprik.chaqir(fn, u.kod, args); await tetik.yangilaKut(20000); return r; }
const kut = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);

// Varaq holati — Google'dan YANGI: A ustunidagi oxirgi to'ldirilgan qator (ustunA_oxiri_), keyingi ID (max+1), kerak bo'lsa B:D ko'rinishi
async function jurnalHolat(varaq, bdKerak) {
  const [A, BD] = await Promise.all([G.ustunOqi(env.aksBazaId, varaq, 'A', env.googleKey), bdKerak ? G.oraliqOqi(env.aksBazaId, varaq, 'B2:D', env.googleKey) : null]);
  const last = A.length;
  const ids = last >= 2 ? A.slice(1, last).map(v => Number(v) || 0) : [0];
  let mx = -Infinity; for (const v of ids) if (v > mx) mx = v;
  return { last, id: mx + 1, BD: BD ? BD.slice(0, Math.max(0, last - 1)).map(r => [s(r[0]), s(r[1]), s(r[2])]) : null };
}
// Jurnal oxiriga qator: qiymatlar USER_ENTERED (Apps Script setValues bilan bir xil talqin), matn ustunlari «'» bilan (sana bo'lib qolmasin),
// keyin bitta so'rovda: matn / sana formatlari va formula ustunlari yuqoridagi qatordan. Qaytadi — haqiqiy qator raqami.
function matnBelgi(qator, F) { const q = qator.slice(); F.matn.forEach(u => { const v = s(q[u - 1]); q[u - 1] = v === '' ? '' : "'" + v; }); return q; }
async function jurnalQator(varaq, n, qator, F) {
  const q = matnBelgi(qator, F);
  let r;
  try { r = await G.qatorQoshR(env.aksBazaId, varaq, n, q, env.googleKey); }
  catch (e) { if (e instanceof G.RuxsatYoq) e.yozilmadi = true; throw e; }   // qator yozilmadi — chaqiruvchi eski tizimga o'tkazishi mumkin
  try { await jurnalFormat(varaq, r, F); }
  catch (e) {   // qator yozilgan — xato qaytarilmaydi (aks holda xodim qayta kiritib, ikki marta yozilib qolardi); format keyin tuzatiladi
    console.error(new Date().toISOString(), varaq, r, 'format/formula yozilmadi:', e.message);
    await redis.lpush('yozuv_ogoh', JSON.stringify({ vaqt: hozirDmyHms(), varaq, qator: r, xato: 'format/formula: ' + e.message.slice(0, 200) })).catch(() => {});
  }
  if (r !== n) console.error(new Date().toISOString(), varaq, ': kutilgan qator ' + n + ', yozildi ' + r + ' (shu orada boshqa yozuv qo\'shilgan)');
  return r;
}
async function jurnalFormat(varaq, r, F) {
  const g = await G.gid(env.aksBazaId, varaq, env.googleKey);
  const katak = (u, f) => ({ repeatCell: { range: { sheetId: g, startRowIndex: r - 1, endRowIndex: r, startColumnIndex: u - 1, endColumnIndex: u }, cell: { userEnteredFormat: { numberFormat: f } }, fields: 'userEnteredFormat.numberFormat' } });
  const req = F.matn.map(u => katak(u, { type: 'TEXT', pattern: '@' }))
    .concat(Object.keys(F.sana).map(u => katak(+u, { type: /H/.test(F.sana[u]) ? 'DATE_TIME' : 'DATE', pattern: F.sana[u] })));
  if (F.qosh) Object.keys(F.qosh).forEach(u => req.push({ updateCells: { range: { sheetId: g, startRowIndex: r - 1, endRowIndex: r, startColumnIndex: u - 1, endColumnIndex: +u },
    rows: [{ values: [{ userEnteredValue: { stringValue: s(F.qosh[u]) } }] }], fields: 'userEnteredValue' } }));
  if (r > 2 && F.formula) req.push({ copyPaste: { source: { sheetId: g, startRowIndex: r - 2, endRowIndex: r - 1, startColumnIndex: F.formula[0] - 1, endColumnIndex: F.formula[1] },
    destination: { sheetId: g, startRowIndex: r - 1, endRowIndex: r, startColumnIndex: F.formula[0] - 1, endColumnIndex: F.formula[1] }, pasteType: 'PASTE_FORMULA', pasteOrientation: 'NORMAL' } });
  await G.soralar(env.aksBazaId, req, env.googleKey);
}
// Yozuvdan keyin qator joyida turganini tekshirish (eski tizim shu qatorga ustidan yozib yubormaganmi)
function keyinTekshir(varaq, r, id, F, qiymat) {
  for (const ms of [10000, 60000]) {
    const t = setTimeout(async () => {
      try {
        const x = await G.qatorOqi(env.aksBazaId, varaq, r, 'L', env.googleKey);
        if (Number(x[0]) === id && s(x[F.belgi - 1]) === s(qiymat)) return;
        const xab = { vaqt: hozirDmyHms(), varaq, qator: r, id, kutilgan: s(qiymat), topildi: s(x[0]) + ' / ' + s(x[F.belgi - 1]) };
        console.error('YOZUV TO\'QNASHUVI:', JSON.stringify(xab));
        await redis.lpush('yozuv_ogoh', JSON.stringify(xab)); await redis.ltrim('yozuv_ogoh', 0, 49);
      } catch (e) { console.error('yozuv tekshiruvi (' + varaq + '):', e.message); }
    }, ms);
    if (t.unref) t.unref();
  }
}

// ================================================================== 🚶 TASHRIF
async function tashrifTekshir([kodSes, tel]) {
  const u = await S.ruxsat(kodSes, 'tashrif');
  const d = telNorm(tel);
  const xato = telTekshir(d);
  if (xato) return { xato };
  if ((await xodimTellari()).indexOf(d) >= 0) return { xato: 'Bu — xodimning telefon raqami. Mijoz sifatida yozib bo\'lmaydi.' };
  const f = telFmt(d);
  const [R1b, R2] = await Promise.all([V.qatorlar(T01b), V.qatorlar('02_Mijozlar')]);
  const bugun = dmy(V.bugun());
  let oldingi = null, soni = 0, bugunBor = '';
  const bugunTur = {};   // 📞 bugun shu turda yozilganmi: { Tashrif: 'F.I.Sh. — maqsad', Telefon: … }
  const L = aOxiri(R1b);
  if (L.length) for (const z of oraliq(L, 2, L[L.length - 1].n - 1)) {
    const r = kor(z.r, Q01b);
    if (r[3] !== f) continue;
    soni++;
    oldingi = { fish: r[2], manzil: r[4], kasb: r[5], sana: r[1] };
    if (r[1] === bugun) { bugunBor = r[2] + ' — ' + r[6]; bugunTur[turiOf(r[Q01b - 1])] = r[2] + ' — ' + r[6]; }
  }
  let mijoz = null;
  const M = aOxiri(R2);
  if (M.length) for (const z of oraliq(M, 2, M[M.length - 1].n - 1)) { const r = kor(z.r, 6); if (r[4] === f || r[5] === f) { mijoz = { id: r[0], fish: r[2] }; break; } }
  if (mijoz) {   // holati bo'yicha: faqat yashirin shartnomalari bor mijoz ko'rsatilmaydi (undiruvchi/yurist — shartnomasiz mijozni ham ko'rmaydi)
    const KR = require('../lib/korinish'), Y = await KR.yopiqlar(u), ch = Y.size && (await KR.korish(u)).cheklangan;
    if (Y.size) { const L = []; (await V.qatorlar(T03)).forEach(({ x }) => { if (String(x[4] == null ? '' : x[4]).trim() === String(mijoz.id).trim() && x[0]) L.push(String(x[0]).trim()); });
      (await V.qatorlar('04_Ijara_shartnomalar')).forEach(({ x }) => { if (String(x[5] == null ? '' : x[5]).trim() === String(mijoz.id).trim() && x[0]) L.push(String(x[0]).trim()); });
      if ((L.length || ch) && L.every(no => Y.has(no))) mijoz = null; }
  }
  return { tel: f, soni, oldingi, bugunBor, bugunTur, mijoz };
}

async function bugungiTashriflar([kodSes]) {
  const u = await S.ruxsat(kodSes, 'tashrif');
  const R = aOxiri(await V.qatorlar(T01b));
  if (!R.length) return { royxat: [] };
  const last = R[R.length - 1].n;
  if (last < 2) return { royxat: [] };
  const bugun = dmy(V.bugun());
  const from = Math.max(2, last - 300);
  const v = oraliq(R, from, last - from + 1).map(z => kor(z.r, Q01b));
  const royxat = v.filter(r => r[1] === bugun && (u.admin || r[8] === u.fish))
    .map(r => ({ fish: r[2], tel: r[3], maqsad: r[6], kim: r[8], vaqt: String(r[9]).slice(11, 16), turi: turiOf(r[Q01b - 1]) }));
  return { royxat: royxat.reverse() };
}

async function tashrifSaqlash(args) {
  const [kodSes, d0] = args; const d = d0 || {};
  const u = await S.ruxsat(kodSes, 'tashrif');
  const turi = turiOf(d.turi);
  const TEL_YOQ = 'Telefon murojaatini hozir yozib bo\'lmaydi (serverda yozish o\'chiq). Direktorga ayting.';
  if (!(await yoqilgan('tashrif'))) { if (turi === 'Telefon') throw new S.Xato(TEL_YOQ); return eskiTizim('tashrifSaqlash', u, [d0]); }
  const tel = telNorm(d.tel);
  let xato = telTekshir(tel); if (xato) throw new S.Xato(xato);
  if ((await xodimTellari()).indexOf(tel) >= 0) throw new S.Xato('Bu — xodimning telefon raqami.');
  const fish = String(d.fish || '').replace(/\s+/g, ' ').trim();
  xato = ismTekshir(fish); if (xato) throw new S.Xato(xato);
  const maqsad = String(d.maqsad || '');
  if (MAQSADLAR.indexOf(maqsad) < 0) throw new S.Xato(turi === 'Telefon' ? 'Qaysi masalada qo\'ng\'iroq qilganini tanlang.' : 'Tashrif maqsadini tanlang.');
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d.sana || ''));
  if (!m) throw new S.Xato('Sana noto\'g\'ri.');
  const bugunISO = V.bugun();
  if (d.sana > bugunISO) throw new S.Xato('Kelajak sanasi bo\'lmaydi.');
  const farq = (new Date(bugunISO) - new Date(d.sana)) / 86400000;
  if (farq > 1 && !u.admin) throw new S.Xato('Tashrif faqat bugun yoki kecha uchun kiritiladi.');
  const sanaStr = m[3] + '.' + m[2] + '.' + m[1];
  const telF = telFmt(tel);
  let yoq = false;
  try { await ustunQTayyor(); }
  catch (e) { if (e instanceof G.RuxsatYoq) { if (turi === 'Telefon') throw new S.Xato(TEL_YOQ); return eskiTizim('tashrifSaqlash', u, [d0]); } throw e; }
  const w = await qulfBilan('j:' + T01b, async () => {
    const [h, QQ] = await Promise.all([jurnalHolat(T01b, true), G.oraliqOqi(env.aksBazaId, T01b, 'Q2:Q', env.googleKey)]);
    if (h.last >= 2) { const i = h.BD.findIndex((r, j) => r[2] === telF && r[0] === sanaStr && turiOf(QQ[j] && QQ[j][0]) === turi);
      if (i >= 0) throw new S.Xato(turi === 'Telefon'
        ? 'Bu odamning (' + h.BD[i][1] + ') shu kungi telefon murojaati allaqachon yozilgan. Bir kunda bitta telefon murojaati yoziladi — boshqa maqsadini izohga yozing.'
        : 'Bu odam (' + h.BD[i][1] + ') shu kuni allaqachon yozilgan. Bir kunda bir odam bir marta yoziladi — boshqa maqsadini izohga yozing.'); }
    const qator = [h.id, sanaStr, fish, telF, String(d.manzil || '').trim(), String(d.kasb || '').trim(), maqsad, String(d.izoh || '').trim(), u.fish, hozirDmyHms()];
    try { return { r: await jurnalQator(T01b, h.last + 1, qator, Object.assign({}, F01b, { qosh: { [Q01b]: turi } })), id: h.id }; }
    catch (e) { if (e.yozilmadi) { yoq = true; return null; } throw e; }
  });
  if (yoq) { if (turi === 'Telefon') throw new S.Xato(TEL_YOQ); return eskiTizim('tashrifSaqlash', u, [d0]); }   // robotda yozish huquqi yo'q — hech narsa yozilmagan
  keyinTekshir(T01b, w.r, w.id, F01b, fish);
  await kut(tetik.varaqlarYangila([T01b]).catch(e => console.error('ko\'zgu (tashrif):', e.message)), 15000);
  return { ok: true, fish, tel: telF, maqsad, sana: sanaStr, turi };
}

// ================================================================== 💵 TO'LOV
// Yozuvdan keyingi qarz — 03 dagi formulalar qayta hisoblangan qiymat (Google'dan to'g'ridan-to'g'ri, shu shartnoma qatori)
async function qarzOl(no) {
  try {
    const z = (await V.qatorlar(T03)).find(q => s(q.x[0]) === no); if (!z) return null;
    const r = await G.qatorOqi(env.aksBazaId, T03, z.n, 'AF', env.googleKey);
    return s(r[0]) === no ? { qarz: num(r[30]), muddati: num(r[31]), asosiy: num(r[28]), qoshimcha: num(r[29]) } : null;
  } catch (e) { console.error('qarz (03):', e.message); return null; }
}

async function tolovSaqlash(args) {
  const [kodSes, d0] = args; const d = d0 || {};
  const u = await S.ruxsat(kodSes, 'tolov');
  if (!(await yoqilgan('tolov'))) return eskiTizim('tolovSaqlash', u, [d0]);
  const shartnomalar = require('./direktor').shartnomalar;
  const no = String(d.no || '').trim();
  const sn = (await shartnomalar([kodSes])).find(x => x.no === no);
  if (!sn) throw new S.Xato('Shartnoma topilmadi: ' + no);
  // 06.11.2026: bekor qilingan shartnomaga to'lov — xodim kirita olmaydi; direktor faqat tasdiq oynasida alohida belgilasa (adashib tanlashdan himoya)
  if (/bekor/i.test(sn.holati)) {
    const all = await shartnomalar([kodSes]);
    const faol = all.find(x => x.no !== no && !/bekor/i.test(x.holati) && x.fish === sn.fish && x.dokon === sn.dokon) || all.find(x => x.no !== no && !/bekor/i.test(x.holati) && x.fish === sn.fish);
    const f = faol ? ' Mijozning faol shartnomasi: ' + faol.no + '.' : '';
    if (!u.admin) throw new S.Xato('Bu shartnoma (' + no + ') bekor qilingan — to\'lov kiritilmaydi.' + f);
    if (d.bekorRozi !== true) throw new S.Xato(no + ' bekor qilingan.' + f + ' Bekor shartnomaga kiritish uchun tasdiq oynasida alohida belgilang.');
  }
  const summa = Math.round(Number(String(d.summa || '').replace(/[^\d]/g, '')));
  if (!summa || summa <= 0) throw new S.Xato('Summa noto\'g\'ri.');
  if (summa > 5000000000) throw new S.Xato('Summa juda katta — tekshiring.');
  const shakl = String(d.shakl || '');
  if (!SHAKLLAR.includes(shakl)) throw new S.Xato('To\'lov turini tanlang.');
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d.sana || ''));
  if (!m) throw new S.Xato('Sana noto\'g\'ri.');
  const sanaStr = m[3] + '.' + m[2] + '.' + m[1];
  const bugun = V.bugun();
  if (d.sana > bugun) throw new S.Xato('Kelajak sanasiga to\'lov kiritib bo\'lmaydi.');
  const kunFarq = (new Date(bugun) - new Date(d.sana)) / 86400000;
  if (kunFarq > 7 && !u.admin) throw new S.Xato('7 kundan eski to\'lovni faqat direktor kirita oladi.');
  // 13.11.2026: NAQD to'lovda hujjat raqami qabul qilinmaydi — kirim kassa orderi (KO-1) raqamini tizim o'zi beradi (api/ko1.js raqamBer).
  //   Avval bu katakka qo'lda «Naqt» va boshqa so'zlar yozilardi (142 naqd to'lovdan 79 tasida) — KO-1 raqami o'rniga o'sha so'z chiqib qolardi.
  const hujjat = shakl === 'Naqt' ? '' : String(d.hujjat || '').trim();
  const izoh = String(d.izoh || '').trim();
  const maqsad = String(d.maqsad || '').trim();
  if (shakl === 'Bank' && !hujjat) throw new S.Xato('Bank to\'lovi uchun to\'lov topshiriqnomasi raqami majburiy.');
  if (shakl === 'Barter' && izoh.length < 5) throw new S.Xato('Barter uchun nima olinganini izohda yozing.');
  let yoq = false;
  const w = await qulfBilan('j:' + T05, async () => {
    const h = await jurnalHolat(T05, !d.takrorTasdiq);
    if (h.last >= 2 && !d.takrorTasdiq) {   // takror himoyasi
      const bor = h.BD.some(r => r[1] === no && r[0] === sanaStr && Number(r[2].replace(/[^\d]/g, '')) === summa);
      if (bor) return { takror: true, xabar: 'Bu shartnomaga shu kuni aynan shu summa allaqachon kiritilgan. Rostdan ham ikkinchi to\'lovmi?' };
    }
    const qator = [h.id, sanaStr, no, summa, shakl, hujjat, maqsad, '', '', u.fish, hozirDmyHms(), izoh];
    try { return { r: await jurnalQator(T05, h.last + 1, qator, F05), id: h.id }; }
    catch (e) { if (e.yozilmadi) { yoq = true; return null; } throw e; }
  });
  if (yoq) return eskiTizim('tolovSaqlash', u, [d0]);   // robotda yozish huquqi yo'q — hech narsa yozilmagan
  if (w.takror) return w;
  keyinTekshir(T05, w.r, w.id, F05, no);
  const [, q] = await Promise.all([kut(tetik.varaqlarYangila([T05, T03]).catch(e => console.error('ko\'zgu (to\'lov):', e.message)), 15000), qarzOl(no)]);
  let yangi = q;
  if (!yangi) { const x = (await shartnomalar([kodSes])).find(z => z.no === no); yangi = x ? { qarz: x.qarz, muddati: x.muddati } : null; }
  // 10.11.2026 (direktor): mijozning o'ziga Telegram — to'lov qabul qilindi + qolgan qarzi (lib/mijoz_bot.js). Kutilmaydi: xabar ketmasa ham to'lov saqlangan.
  if (!/bekor/i.test(sn.holati)) require('../lib/mijoz_bot').tolovXabar({ no, summa, sana: sanaStr, shakl, yangi: q }).catch(e => console.error('mijoz bot (to\'lov):', e.message));
  return { ok: true, id: w.id, no, fish: sn.fish, summa, shakl, sana: sanaStr, qarz: yangi ? yangi.qarz : null, muddati: yangi ? yangi.muddati : null };
}

// ---------------------------------------------------------------- 🧾 tolovMaqsad (11.11.2026, direktor): «To'lov maqsadi» matni — shartnoma tanlanganda o'zi to'ladi
// «<F.I.Sh>нинг «Ангор Карвон Сарой» савдо мажмуасидан <блок> блок, <қават>-қават, <№>-рақамли дўконни сотиб олиш учун <давр> (<№>-сонли шартнома)»
// Davr — 03b jadvalidan: jami to'langan (03 AB) dan boshlab shu summa qaysi qatorlarni yopsa — o'sha oylar (eng eski to'lanmagan oydan).
// Boshlang'ich qatori (Tartib 0) → «бошланғич тўлов»; jadval tugagan → «қолган қарзни тўлаш»; asosiy qarz yopilib qo'shimcha maydon
// qarziga o'tsa → «дўконнинг қўшимча майдони (X м²) учун тўлов». Summa hali yozilmagan bo'lsa — birinchi to'lanmagan oy.
const OYLAR = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
function oyDavr(sanalar) {
  const o = iso => ({ y: iso.slice(0, 4), n: OYLAR[Number(iso.slice(5, 7)) - 1] || '' });
  const a = o(sanalar[0]), b = o(sanalar[sanalar.length - 1]);
  if (sanalar.length === 1 || (a.y === b.y && a.n === b.n)) return a.y + ' йил ' + a.n + ' ойи тўлови';
  if (a.y === b.y) return a.y + ' йил ' + a.n + '–' + b.n + ' ойлари тўлови';
  return a.y + ' йил ' + a.n + ' – ' + b.y + ' йил ' + b.n + ' ойлари тўлови';
}
function maqsadDavr(sh, jad, summa) {   // sh: {tolangan, asosiy, qoshimcha, qoshM, boshl}; jad: [{t, sana, summa, kum}] (tartiblangan)
  const Q = [];
  let qolgan = summa > 0 ? summa : 1;
  const asosiyQism = Math.min(qolgan, sh.asosiy);
  if (asosiyQism > 0) {
    const bosh = sh.tolangan, oxir = sh.tolangan + asosiyQism;
    const qatorlar = jad.filter(j => j.kum > bosh + 1000 && j.kum - j.summa < oxir);
    const oylar = qatorlar.filter(j => j.t > 0).map(j => j.sana);
    if (qatorlar.some(j => j.t === 0)) Q.push('бошланғич тўлов');
    if (oylar.length) Q.push(oyDavr(oylar));
    if (!qatorlar.length) Q.push(jad.length ? 'қолган қарзни тўлаш' : (sh.boshl > sh.tolangan ? 'бошланғич тўлов' : 'шартнома бўйича тўлов'));
    qolgan -= asosiyQism;
  }
  if (qolgan > 0 && sh.qoshimcha > 0) Q.push('қўшимча майдони' + (sh.qoshM > 0 ? ' (' + String(sh.qoshM).replace('.', ',') + ' м²)' : '') + ' учун тўлов');
  if (!Q.length) Q.push(sh.jami > 0 ? 'қолган қарзни тўлаш' : 'шартнома бўйича тўлов');
  return Q;
}
async function tolovMaqsad([kodSes, d]) {
  await S.ruxsat(kodSes, 'tolov');
  const no = String(d && d.no || '').trim();
  const summa = Math.round(Number(String(d && d.summa || '').replace(/[^\d]/g, ''))) || 0;
  const [S3, D1, J3] = await Promise.all([V.qatorlar(T03), V.qatorlar('01_Dokonlar'), V.qatorlar('03b_Tolov_jadvali')]);
  const r = S3.find(({ x }) => String(x[0] == null ? '' : x[0]).trim() === no);
  if (!r) throw new S.Xato('Shartnoma topilmadi: ' + no);
  const x = r.x, st = v => String(v == null ? '' : v).trim();
  const dokonId = st(x[5]), dk = D1.find(({ x: y }) => st(y[0]) === dokonId), b = dokonId.split('-');
  const raqam = v => { const n = Number(v); return isNaN(n) || v === '' ? st(v) : String(n); };
  const blok = dk ? st(dk.x[2]) : (b[0] || ''), qavat = dk ? raqam(dk.x[3]) : (b[1] || ''), nr = dk ? raqam(dk.x[4]) : (b.slice(2).join('-') || '');
  const sh = { tolangan: V.son(x[27]), asosiy: V.son(x[28]), qoshimcha: V.son(x[29]), jami: V.son(x[30]), qoshM: Number(x[23]) || 0, boshl: V.son(x[9]) };
  const jad = J3.filter(({ x: y }) => st(y[1]) === no).map(({ x: y }) => ({ t: Number(y[2]) || 0, sana: V.iso(y[3]) || '', summa: V.son(y[4]), kum: V.son(y[5]) }))
    .filter(j => j.sana).sort((a, c) => a.t - c.t || (a.sana < c.sana ? -1 : a.sana > c.sana ? 1 : 0));
  const Q = maqsadDavr(sh, jad, summa);
  const fish = require('../lib/ism').xatKirill(st(x[20]));
  const dokon = (blok ? blok + ' блок, ' : '') + (qavat ? qavat + '-қават, ' : '') + (nr ? nr + '-рақамли ' : '') + 'дўкон';
  const qosh = Q.filter(q => /қўшимча майдони/.test(q)), asos = Q.filter(q => !/қўшимча майдони/.test(q));
  const parts = [];
  if (asos.length) parts.push(dokon + 'ни сотиб олиш учун ' + asos.join(' ва '));
  if (qosh.length) parts.push((asos.length ? 'ва шу дўкон' : dokon) + 'нинг ' + qosh.join(' ва '));
  const matn = fish + 'нинг «Ангор Карвон Сарой» савдо мажмуасидан ' + parts.join(' ') + ' (' + no + '-сонли шартнома)';
  // 19.11.2026: JADVAL HOLATI va «BU TO'LOV NIMANI YOPADI» — to'lov saqlanishidan oldin xodim ko'radi (lib/jadval_holat)
  let jadval = null;
  try {
    const JH = require('../lib/jadval_holat'); const bugun = V.bugun();
    const [T5, B5] = await Promise.all([V.qatorlar(T05), V.qatorlar('05b_Bufer_tolovlar')]);
    const tl = T5.filter(({ x: y }) => y[0] !== '' && y[0] != null && st(y[2]) === no).map(({ x: y }) => ({ id: st(y[0]), sana: V.iso(y[1]) || '', summa: V.son(y[3]) }))
      .concat(B5.filter(({ x: y }) => y[0] !== '' && y[0] != null && st(y[2]) === no && st(y[6]) === 'Буферда').map(({ x: y }) => ({ id: 'b' + st(y[0]), sana: V.iso(y[1]) || bugun, summa: V.son(y[3]), bufer: true })));
    const P = { qatorlar: jad.map(j => ({ tartib: j.t, sana: j.sana, summa: j.summa })), tolovlar: tl, bugun, qiymat: V.son(x[22]), umumiy: V.son(x[25]) || V.son(x[22]) };
    const h = JH.jadvalHolat(P); const dmy = v => v ? String(v).split('-').reverse().join('.') : '';
    jadval = { keyingi: h.keyingi ? { nom: h.keyingi.nom, sana: dmy(h.keyingi.sana), summa: h.keyingi.summa, kechikkan: h.keyingi.kechikkan } : null, muddatiOtgan: h.muddatiOtgan, kechikkanKun: h.kechikkanKun, progress: h.progress, soni: h.soni,
      oldindan: summa > 0 ? (o => ({ yopdi: o.yopdi, ortiqcha: o.ortiqcha, muddatiOtganKeyin: o.keyin.muddatiOtgan, keyingiKeyin: o.keyin.keyingi ? { nom: o.keyin.keyingi.nom, sana: dmy(o.keyin.keyingi.sana), summa: o.keyin.keyingi.summa } : null, progressKeyin: o.keyin.progress }))(JH.tolovOldindan(P, summa, V.iso(d && d.sana) || bugun)) : null };
  } catch (e) { jadval = { xato: String(e && e.message || e).slice(0, 120) }; }
  return { matn, davr: Q, jadval };
}

module.exports = { tashrifTekshir, bugungiTashriflar, tashrifSaqlash, tolovSaqlash, tolovMaqsad };
module.exports._ichki = { maqsadDavr, oyDavr, jurnalHolat, jurnalQator, jurnalFormat, matnBelgi, hozirDmyHms, F05, F01b, T05, T01b, telNorm, telFmt, telTekshir, ismTekshir, belgiTog, Q01b, turiOf, ustunQTayyor };
