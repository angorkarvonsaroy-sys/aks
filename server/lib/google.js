// AKS TIZIM — Google Sheets bilan ishlash (robot hisob). Tashqi kutubxonasiz: Node crypto + fetch.
// O'qish — «spreadsheets.readonly» ruxsati bilan (ko'zgu). Yozish — «spreadsheets» ruxsati bilan (faqat serverga ko'chirilgan amallar;
// robotga jadvalda «Редактор» huquqi berilgan bo'lishi kerak, aks holda yozuv 403 bilan qaytadi va amal eski tizimga o'tadi).
'use strict';
// 02.12.2026: Google so'rovlariga MUDDAT. Node fetch da standart muddat YO'Q — Google javob bermasa so'rov cheksiz osilib
// qolardi: ilovada tugma aylanaverardi, xato ham chiqmasdi (27/380 PDF). Endi muddat o'tsa aniq xato beriladi.
const GOOGLE_MUDDAT_MS = Number(process.env.AKS_GOOGLE_MUDDAT_MS || 45000);
async function fetchM(url, opt, nima) {
  try { return await fetch(url, Object.assign({ signal: AbortSignal.timeout(GOOGLE_MUDDAT_MS) }, opt || {})); }
  catch (e) {
    if (e && (e.name === 'TimeoutError' || e.name === 'AbortError'))
      throw new Error('Google javob bermadi (' + (nima || 'so\'rov') + ', ' + Math.round(GOOGLE_MUDDAT_MS / 1000) + ' soniya). Qayta urinib ko\'ring.');
    throw e;
  }
}
const crypto = require('crypto');
const fs = require('fs');

const SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly';
const SCOPE_YOZ = 'https://www.googleapis.com/auth/spreadsheets';
const SCOPE_DRIVE = 'https://www.googleapis.com/auth/drive.readonly';   // skanlarni o'qish (papka robotga «Читатель» qilib berilgan)
const keshlar = {};   // ruxsat → { token, tugaydi }

function b64(o) { return Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url'); }

async function token(kalitFayl, scope = SCOPE) {
  const hozir = Math.floor(Date.now() / 1000);
  const kesh = keshlar[scope] || {};
  if (kesh.token && kesh.tugaydi - 120 > hozir) return kesh.token;
  const k = JSON.parse(fs.readFileSync(kalitFayl, 'utf8'));
  const bosh = b64({ alg: 'RS256', typ: 'JWT' }) + '.' +
    b64({ iss: k.client_email, scope, aud: 'https://oauth2.googleapis.com/token', iat: hozir, exp: hozir + 3600 });
  const imzo = crypto.createSign('RSA-SHA256').update(bosh).sign(k.private_key).toString('base64url');
  const r = await fetchM('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: bosh + '.' + imzo }),
  }, 'token');
  const j = await r.json();
  if (!j.access_token) throw new Error('Google token olinmadi: ' + JSON.stringify(j));
  keshlar[scope] = { token: j.access_token, tugaydi: hozir + (j.expires_in || 3600) };
  return j.access_token;
}

async function ol(url, kalitFayl, urinish = 0) {
  const t = await token(kalitFayl);
  const r = await fetchM(url, { headers: { Authorization: 'Bearer ' + t } }, 'o\'qish');
  if ((r.status === 429 || r.status >= 500) && urinish < 3) {
    await new Promise(res => setTimeout(res, 5000 * (urinish + 1)));
    return ol(url, kalitFayl, urinish + 1);
  }
  const j = await r.json();
  if (j.error) throw new Error(`Google xato ${j.error.code}: ${j.error.message}`);
  return j;
}

// Jadvaldagi varaqlar ro'yxati
async function varaqlar(sheetId, kalitFayl) {
  const j = await ol(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}` +
    '?fields=properties.title,sheets.properties(sheetId,title,gridProperties(rowCount,columnCount))', kalitFayl);
  return { nom: j.properties.title, varaqlar: j.sheets.map(s => s.properties) };
}

// Hamma varaqni o'qish. Har varaq uchun ikki ko'rinish: xom (raqam — raqam, sana — seriya raqami; getValues o'rni)
// va ko'rinish (katakda ko'ringan matn: «12.05.2026», «1 234 567»; getDisplayValues o'rni). Eski kod ikkalasini ham ishlatadi.
async function qiymatlar(sheetId, nomlar, kalitFayl) {
  const xom = await qiymatlarBir(sheetId, nomlar, kalitFayl, 'UNFORMATTED_VALUE');
  const korinish = await qiymatlarBir(sheetId, nomlar, kalitFayl, 'FORMATTED_VALUE');
  return { xom, korinish };
}
async function qiymatlarBir(sheetId, nomlar, kalitFayl, render) {
  const natija = {};
  const BOLAK = 25; // URL juda uzun bo'lmasligi uchun bo'lib-bo'lib
  for (let i = 0; i < nomlar.length; i += BOLAK) {
    const qism = nomlar.slice(i, i + BOLAK);
    const p = new URLSearchParams({ valueRenderOption: render, dateTimeRenderOption: 'SERIAL_NUMBER', majorDimension: 'ROWS' });
    for (const n of qism) p.append('ranges', `'${n.replace(/'/g, "''")}'`);
    const j = await ol(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values:batchGet?${p}`, kalitFayl);
    (j.valueRanges || []).forEach((vr, idx) => { natija[qism[idx]] = vr.values || []; });
  }
  return natija;
}

// ------------------------------------------------------------------ YOZISH
class RuxsatYoq extends Error {}   // robotda «Редактор» huquqi yo'q — chaqiruvchi eski tizimga o'tadi

async function yuborYoz(url, metod, tana, kalitFayl, urinish = 0) {
  const t = await token(kalitFayl, SCOPE_YOZ);
  const r = await fetchM(url, { method: metod, headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify(tana) }, 'yozish');
  if ((r.status === 429 || r.status >= 500) && urinish < 2) { await new Promise(res => setTimeout(res, 1500 * (urinish + 1))); return yuborYoz(url, metod, tana, kalitFayl, urinish + 1); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 403 || (j.error && j.error.status === 'PERMISSION_DENIED')) throw new RuxsatYoq('Robotda jadvalga yozish huquqi yo\'q');
  if (j.error) throw new Error(`Google yozuv xato ${j.error.code}: ${j.error.message}`);
  return j;
}
const q = n => `'${String(n).replace(/'/g, "''")}'`;

// ---- 3-bosqich: IKKI TOMONLAMA YOZISH (02.11.2026, lib/ikki_yozuv.js). Bayroq (Redis ikki_yozuv_yondi) o'chiq bo'lsa — hech narsa o'zgarmaydi:
// so'rov ham, javob ham bugungidek. Yoqilgan bo'lsa — so'rovga «javobda yozilgan qiymatni qaytar» qo'shiladi va Google'ga yozuv MUVAFFAQIYATLI
// bo'lgandan keyin o'sha o'zgarish «baza» jadvallariga ham qo'llanadi. U yerdagi xato bu yerga qaytmaydi (xodimning ishi to'xtamaydi).
const ikkiM = () => require('./ikki_yozuv');
async function ikkiK(sheetId) { try { return await ikkiM().kompaniya(sheetId); } catch (e) { return null; } }
async function ikkiQ(k, sheetId, kalitFayl, amallar) { if (!k) return; try { await ikkiM().qolla(k, sheetId, kalitFayl, amallar); } catch (e) { console.error(new Date().toISOString(), 'ikki yozuv:', e.message); } }
const ikkiTana = (k, tana) => k ? Object.assign(tana, ikkiM().ECHO) : tana;
const ikkiUrl = k => k ? ikkiM().ECHO_URL : '';

// Bitta qatorni YANGI o'qish (ko'zgu emas, to'g'ridan-to'g'ri Google) — yozishdan oldin tekshirish uchun. Xom (UNFORMATTED) qiymatlar.
async function qatorOqi(sheetId, varaq, qatorNo, oxirgiUstun, kalitFayl) {
  const p = new URLSearchParams({ valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'SERIAL_NUMBER', majorDimension: 'ROWS' });
  const j = await ol(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${encodeURIComponent(q(varaq) + '!A' + qatorNo + ':' + oxirgiUstun + qatorNo)}?${p}`, kalitFayl);
  return (j.values && j.values[0]) || [];
}
// Bitta ustunning hamma qiymatlari (Google'dan YANGI, xom): ['A2'..] — 2-qatordan boshlab; bo'sh kataklar '' bo'lib qaytadi
async function ustunOqi(sheetId, varaq, ustun, kalitFayl) {
  const p = new URLSearchParams({ majorDimension: 'COLUMNS', valueRenderOption: 'UNFORMATTED_VALUE' });
  const j = await ol(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${encodeURIComponent(q(varaq) + '!' + ustun + ':' + ustun)}?${p}`, kalitFayl);
  return ((j.values && j.values[0]) || []).map(v => v == null ? '' : v);
}
// ---- «27/8» HIMOYASI (23.10.2026, eski tizimdan kelgan xato tuzatildi): USER_ENTERED da «27/1» … «27/12» kabi shartnoma raqami SANAGA aylanib ketardi
// (27.08.2026) — 05 I, 06q H, 06 C da shunday qatorlar topildi. Sanaga aylanadigan «son/son» matnlar (kun ≤ 31 va oy ≤ 12) USER_ENTERED so'rovda bo'sh
// qoldiriladi va keyin o'sha kataklarga RAW (talqinsiz, matn bo'lib) yoziladi. «27/368» kabilar sanaga aylanmaydi — tegilmaydi.
function sanaBolar(v) { if (typeof v !== 'string') return false; const m = /^\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*$/.exec(v); if (!m) return false;
  const a = +m[1], b = +m[2]; return a >= 1 && b >= 1 && ((a <= 31 && b <= 12) || (a <= 12 && b <= 31)); }
const harfU = n => { let r = ''; while (n > 0) { const m = (n - 1) % 26; r = String.fromCharCode(65 + m) + r; n = Math.floor((n - 1) / 26); } return r; };
const ustunN = h => h.split('').reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0);
// qatorlar (2 o'lchamli) → { q: nusxa (sanaBolar → ''), fix: [[qatorIndeks, ustunIndeks, qiymat]] }
function ajrat(qatorlar) { const fix = []; const qq = (qatorlar || []).map((r, i) => Array.isArray(r) ? r.map((v, j) => { if (sanaBolar(v)) { fix.push([i, j, String(v).trim()]); return ''; } return v; }) : r); return { q: qq, fix }; }
async function xomYoz(sheetId, kataklar, kalitFayl) {   // [{ varaq, qator, ustun (1 dan), qiymat }] — RAW
  if (!kataklar.length) return;
  const ik = await ikkiK(sheetId);
  const j = await yuborYoz(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values:batchUpdate`, 'POST',
    ikkiTana(ik, { valueInputOption: 'RAW', data: kataklar.map(k => ({ range: q(k.varaq) + '!' + harfU(k.ustun) + k.qator, majorDimension: 'ROWS', values: [[k.qiymat]] })) }), kalitFayl);
  await ikkiQ(ik, sheetId, kalitFayl, [{ tur: 'qiymat', javob: j, yozuvlar: kataklar.map(k => ({ varaq: k.varaq, katak: harfU(k.ustun) + k.qator, qiymat: [[k.qiymat]] })) }]);
  return j;
}
// append javobidan haqiqiy birinchi qator (updates.updatedRange «'06d'!A812:O812»); topilmasa — n (kutilgan). 02.11: qatorQosh chaqiruvchilari uchun eksport qilindi.
const qatorRaqam = (j, n) => { const m = /!\$?[A-Z]+\$?(\d+)/.exec((j && j.updates && j.updates.updatedRange) || ''); return m ? Number(m[1]) : n; };

// Kataklarga yozish — USER_ENTERED: Apps Script setValue(matn) bilan bir xil talqin (sana «2026-10-17» → sana, «27/315» matn ustunida — matn).
// data: [{ varaq, katak: 'F12' yoki 'F12:H12', qiymat: [[…]] }]
async function yoz(sheetId, data, kalitFayl) {
  const X = [];
  const D = data.map(d => { const a = ajrat(d.qiymat); if (a.fix.length) { const m = /^([A-Z]+)(\d+)/.exec(d.katak); if (m) a.fix.forEach(([i, j, v]) => X.push({ varaq: d.varaq, qator: +m[2] + i, ustun: ustunN(m[1]) + j, qiymat: v })); else return d; }
    return Object.assign({}, d, { qiymat: a.q }); });
  const ik = await ikkiK(sheetId);
  const r = await yuborYoz(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values:batchUpdate`, 'POST',
    ikkiTana(ik, { valueInputOption: 'USER_ENTERED', data: D.map(d => ({ range: q(d.varaq) + '!' + d.katak, majorDimension: 'ROWS', values: d.qiymat })) }), kalitFayl);
  await ikkiQ(ik, sheetId, kalitFayl, [{ tur: 'qiymat', javob: r, yozuvlar: D }]);
  if (X.length) await xomYoz(sheetId, X, kalitFayl);
  return r;
}
// Jurnal varag'i oxiriga qator qo'shish (Apps Script appendRow o'rni): A ustunidagi oxirgi to'ldirilgan qatordan keyingi qatorga.
async function qatorQosh(sheetId, varaq, qator, kalitFayl) {
  const p = new URLSearchParams({ majorDimension: 'COLUMNS', valueRenderOption: 'UNFORMATTED_VALUE' });
  const j = await ol(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${encodeURIComponent(q(varaq) + '!A:A')}?${p}`, kalitFayl);
  const n = ((j.values && j.values[0]) || []).length + 1;
  const a = ajrat([qator]);
  const ik = await ikkiK(sheetId);
  const j2 = await yuborYoz(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${encodeURIComponent(q(varaq) + '!A' + n)}:append?valueInputOption=USER_ENTERED&insertDataOption=OVERWRITE` + ikkiUrl(ik), 'POST',
    { majorDimension: 'ROWS', values: a.q }, kalitFayl);
  await ikkiQ(ik, sheetId, kalitFayl, [{ tur: 'qosh', varaq, qatorlar: a.q, javob: j2 }]);
  if (a.fix.length) { const r = qatorRaqam(j2, n); await xomYoz(sheetId, a.fix.map(([i, c, v]) => ({ varaq, qator: r + i, ustun: c + 1, qiymat: v })), kalitFayl); }
  return j2;
}
// Kataklarga sana formati (setNumberFormat('dd.MM.yyyy') o'rni). kataklar: [{ varaq, qator (1 dan), ustun (1 dan) }]
const gidKesh = {};
// 22.11.2026 (Zaynab: «Ташриф натижаси» da «Google yozuv xato 400: Invalid requests[0].updateCells: No grid with id: 0»):
//   gidKesh jarayonda BIR MARTA tuzilardi. Ishga tushgandan keyin yaratilgan varaq (01c_Tashrif_natija — sotuv bo'limi uni o'zi yaratadi)
//   keshda bo'lmaydi → sheetId undefined → JSON dan tushib qoladi → Google uni 0 deb oladi va «No grid with id: 0» xatosini beradi.
//   Endi: nom topilmasa kesh yangilanadi, baribir topilmasa — sheetId siz so'rov YUBORILMAYDI, tushunarli xato chiqadi.
async function gidYangila(sheetId, kalitFayl) {
  const m = await varaqlar(sheetId, kalitFayl); gidKesh[sheetId] = {};
  m.varaqlar.forEach(v => { gidKesh[sheetId][v.title] = v.sheetId; }); return gidKesh[sheetId];
}
async function gidlar(sheetId, nomlar, kalitFayl) {
  let M = gidKesh[sheetId] || await gidYangila(sheetId, kalitFayl);
  if (nomlar.some(x => M[x] === undefined)) M = await gidYangila(sheetId, kalitFayl);
  const yoq = [...new Set(nomlar.filter(x => M[x] === undefined))];
  if (yoq.length) throw new Error('Varaq topilmadi: ' + yoq.join(', '));
  return M;
}
async function sanaFormat(sheetId, kataklar, kalitFayl, naqsh = 'dd.MM.yyyy') {
  if (!kataklar.length) return;
  const GID = await gidlar(sheetId, kataklar.map(c => c.varaq), kalitFayl);
  const requests = kataklar.map(c => ({ repeatCell: { range: { sheetId: GID[c.varaq], startRowIndex: c.qator - 1, endRowIndex: c.qator, startColumnIndex: c.ustun - 1, endColumnIndex: c.ustun },
    cell: { userEnteredFormat: { numberFormat: { type: 'DATE', pattern: naqsh } } }, fields: 'userEnteredFormat.numberFormat' } }));
  return yuborYoz(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}:batchUpdate`, 'POST', { requests }, kalitFayl);
}

// Sana yozish (Apps Script: setValue(new Date(...)) + setNumberFormat('dd.MM.yyyy') o'rni): katakka SANA qiymati (seriya raqami) va format,
// katak formati matn («@») bo'lsa ham sana bo'lib yoziladi. kataklar: [{ varaq, qator, ustun, iso: 'yyyy-MM-dd', naqsh }]
// naqsh 'auto' — setValue(new Date()) formatsiz: DATE turi, naqshsiz (Google o'zi joy tiliga ko'ra ko'rsatadi — 06p Javob_vaqt «20.10.2026»)
async function sanaYoz(sheetId, kataklar, kalitFayl, naqsh = 'dd.MM.yyyy') {
  if (!kataklar.length) return;
  const GID = await gidlar(sheetId, kataklar.map(c => c.varaq), kalitFayl);
  // iso: 'yyyy-MM-dd' yoki 'yyyy-MM-dd HH:mm:ss' (Toshkent vaqti) → seriya raqami (kasr — soat); c.naqsh — katakning o'z formati
  const seriya = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(String(iso)); if (!m) return 0;
    return (Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 86400000 + ((+m[4] || 0) * 3600 + (+m[5] || 0) * 60 + (+m[6] || 0)) / 86400; };
  const requests = kataklar.map(c => ({ updateCells: { range: { sheetId: GID[c.varaq], startRowIndex: c.qator - 1, endRowIndex: c.qator, startColumnIndex: c.ustun - 1, endColumnIndex: c.ustun },
    rows: [{ values: [{ userEnteredValue: { numberValue: seriya(c.iso) }, userEnteredFormat: { numberFormat: c.naqsh === 'auto' ? { type: 'DATE' } : { type: c.naqsh && /H/.test(c.naqsh) ? 'DATE_TIME' : 'DATE', pattern: c.naqsh || naqsh } } }] }],
    fields: 'userEnteredValue,userEnteredFormat.numberFormat' } }));
  const ik = await ikkiK(sheetId);
  const j = await yuborYoz(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}:batchUpdate`, 'POST', { requests }, kalitFayl);
  await ikkiQ(ik, sheetId, kalitFayl, [{ tur: 'sana', kataklar: kataklar.map(c => ({ varaq: c.varaq, qator: c.qator, ustun: c.ustun, xom: seriya(c.iso) })) }]);
  return j;
}

// Oraliqni YANGI o'qish (ko'zgu emas): a1 — «B2:D500»; render — 'FORMATTED_VALUE' (getDisplayValues) yoki 'UNFORMATTED_VALUE' (getValues)
async function oraliqOqi(sheetId, varaq, a1, kalitFayl, render = 'FORMATTED_VALUE') {
  const p = new URLSearchParams({ valueRenderOption: render, dateTimeRenderOption: 'SERIAL_NUMBER', majorDimension: 'ROWS' });
  const j = await ol(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${encodeURIComponent(q(varaq) + '!' + a1)}?${p}`, kalitFayl);
  return j.values || [];
}
// Varaq nomi → ichki raqami (sheetId / gid)
async function gid(sheetId, varaq, kalitFayl, yangila) {
  if (yangila) await gidYangila(sheetId, kalitFayl);
  return (await gidlar(sheetId, [varaq], kalitFayl))[varaq];
}
// spreadsheets:batchUpdate — bir nechta so'rov bitta urinishda (format, formula nusxasi, varaq nusxasi …); hammasi yoki hech biri
async function soralar(sheetId, requests, kalitFayl) {
  if (!requests.length) return {};
  // 22.11.2026: varaq qo'shilsa/o'chirilsa gid keshi darhol eskiradi — aks holda keyingi sanaYoz «No grid with id: 0» beradi
  if (requests.some(r => r && (r.addSheet || r.deleteSheet || r.duplicateSheet || (r.updateSheetProperties && r.updateSheetProperties.properties && r.updateSheetProperties.properties.title !== undefined)))) gidTozala(sheetId);
  const ik = await ikkiK(sheetId);
  const j = await yuborYoz(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}:batchUpdate`, 'POST', { requests }, kalitFayl);
  await ikkiQ(ik, sheetId, kalitFayl, [{ tur: 'soralar', requests }]);
  return j;
}
const gidTozala = sheetId => { delete gidKesh[sheetId]; };   // varaq qo'shilgan/o'chirilgandan keyin
// Ichki raqam (gid) → varaq nomi (ikki tomonlama yozish: soralar so'rovlari varaqni gid bilan ko'rsatadi)
async function varaqNomi(sheetId, g, kalitFayl) {
  const top = () => { const M = gidKesh[sheetId] || {}; return Object.keys(M).find(t => M[t] === g); };
  let n = top();
  if (n === undefined) { const m = await varaqlar(sheetId, kalitFayl); gidKesh[sheetId] = {}; m.varaqlar.forEach(v => { gidKesh[sheetId][v.title] = v.sheetId; }); n = top(); }
  return n === undefined ? '#' + g : n;
}
// Jurnal oxiriga qator (appendRow o'rni) — n: kutilgan qator (A ustunidagi oxirgi to'ldirilgandan keyingi). Google qo'shishni o'zi navbatga qo'yadi:
// shu orada boshqa yozuv n-qatorni egallagan bo'lsa — yangi qator undan keyingisiga tushadi (ustma-ust yozilmaydi). Haqiqiy qator raqami qaytadi.
async function qatorQoshR(sheetId, varaq, n, qator, kalitFayl) {
  const a = ajrat([qator]);
  const ik = await ikkiK(sheetId);
  const j = await yuborYoz(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${encodeURIComponent(q(varaq) + '!A' + n)}:append?valueInputOption=USER_ENTERED&insertDataOption=OVERWRITE` + ikkiUrl(ik), 'POST',
    { majorDimension: 'ROWS', values: a.q }, kalitFayl);
  await ikkiQ(ik, sheetId, kalitFayl, [{ tur: 'qosh', varaq, qatorlar: a.q, javob: j }]);
  const r = qatorRaqam(j, n);
  if (a.fix.length) await xomYoz(sheetId, a.fix.map(([i, c, v]) => ({ varaq, qator: r + i, ustun: c + 1, qiymat: v })), kalitFayl);
  return r;
}
// Bir nechta qatorni oxiriga (setValues(l+1, …) o'rni) — qatorQoshR kabi, lekin qatorlar ro'yxati; birinchi qatorning haqiqiy raqami qaytadi.
async function qatorlarQoshR(sheetId, varaq, n, qatorlar, kalitFayl) {
  const a = ajrat(qatorlar);
  const ik = await ikkiK(sheetId);
  const j = await yuborYoz(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${encodeURIComponent(q(varaq) + '!A' + n)}:append?valueInputOption=USER_ENTERED&insertDataOption=OVERWRITE` + ikkiUrl(ik), 'POST',
    { majorDimension: 'ROWS', values: a.q }, kalitFayl);
  await ikkiQ(ik, sheetId, kalitFayl, [{ tur: 'qosh', varaq, qatorlar: a.q, javob: j }]);
  const r = qatorRaqam(j, n);
  if (a.fix.length) await xomYoz(sheetId, a.fix.map(([i, c, v]) => ({ varaq, qator: r + i, ustun: c + 1, qiymat: v })), kalitFayl);
  return r;
}
// Kataklar haqida to'liq ma'lumot (qiymat turi, format, formula) — yozuvni eski tizim yozganiga solishtirish uchun
async function kataklarOqi(sheetId, varaq, a1, kalitFayl) {
  const p = new URLSearchParams({ ranges: q(varaq) + '!' + a1, fields: 'sheets.data.rowData.values(userEnteredValue,effectiveValue,formattedValue,userEnteredFormat.numberFormat)' });
  const j = await ol(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}?${p}`, kalitFayl);
  const d = (((j.sheets || [])[0] || {}).data || [])[0] || {};
  return (d.rowData || []).map(r => r.values || []);
}

// ------------------------------------------------------------------ DRIVE (faqat o'qish): fayl nomi + tanasi (Buffer)
// Disk keshi: <hujjatPapka>/.drive/<id>.bin (+ .json: modifiedTime, nom, mime). Har safar faqat metama'lumot so'raladi (tez);
// fayl o'zgarmagan bo'lsa — diskdan, o'zgargan bo'lsa — qayta yuklanadi. Kesh yozilmasa ham (ruxsat) — oddiy yuklab berish.
const path = require('path');
const DRIVE_KESH_MAX = 30 * 1048576;
function keshYol(id) { const env = require('./env'); return path.join(env.hujjatPapka, '.drive', String(id).replace(/[^A-Za-z0-9_-]/g, '_')); }
async function driveFayl(faylId, kalitFayl) {
  const t = await token(kalitFayl, SCOPE_DRIVE);
  const id0 = String(faylId || '').trim(), id = encodeURIComponent(id0);
  const ky = keshYol(id0);
  let k = null; try { k = JSON.parse(fs.readFileSync(ky + '.json', 'utf8')); if (!fs.existsSync(ky + '.bin')) k = null; } catch (e) { k = null; }
  const metaP = fetch(`https://www.googleapis.com/drive/v3/files/${id}?fields=name,size,mimeType,modifiedTime&supportsAllDrives=true`, { headers: { Authorization: 'Bearer ' + t } });
  const media = () => fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media&supportsAllDrives=true`, { headers: { Authorization: 'Bearer ' + t } });
  let mediaP = k ? null : media();                    // keshda yo'q — tanasini darhol (parallel) so'raymiz
  if (mediaP) mediaP.catch(() => {});                  // meta xato bersa — kutilmagan rad etish jarayonni yiqitmasin
  const m = await metaP;
  const meta = await m.json().catch(() => ({}));
  if (m.status === 403 || m.status === 404) { throw new RuxsatYoq('Robot bu faylni ko\'ra olmaydi (' + m.status + '): ' + ((meta.error && meta.error.message) || '').slice(0, 160)); }
  if (meta.error) throw new Error('Drive xato ' + meta.error.code + ': ' + meta.error.message);
  if (k && k.mt === meta.modifiedTime) {
    try { return { nom: meta.name, mime: meta.mimeType, bytes: fs.readFileSync(ky + '.bin') }; } catch (e) { }
  }
  if (!mediaP) mediaP = media();
  const r = await mediaP;
  if (!r.ok) throw new Error('Drive fayl yuklanmadi: ' + r.status);
  const bytes = Buffer.from(await r.arrayBuffer());
  if (bytes.length <= DRIVE_KESH_MAX) {
    try { fs.mkdirSync(path.dirname(ky), { recursive: true }); fs.writeFileSync(ky + '.bin', bytes); fs.writeFileSync(ky + '.json', JSON.stringify({ mt: meta.modifiedTime, nom: meta.name, mime: meta.mimeType })); } catch (e) { }
  }
  return { nom: meta.name, mime: meta.mimeType, bytes };
}

// Google hujjatini (Doc) boshqa formatga eksport qilish — eski tizimdagi UrlFetch «export?format=docx» bilan bir xil natija (Google'ning o'z eksportchisi).
// Robotda faylni ko'rish huquqi («Читатель») yetarli. Google hujjati bo'lmasa (oddiy .docx / .pdf) — 403 → RuxsatYoq emas, oddiy xato.
async function driveEksport(faylId, mime, kalitFayl) {
  const t = await token(kalitFayl, SCOPE_DRIVE);
  const r = await fetchM(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(String(faylId || '').trim())}/export?mimeType=${encodeURIComponent(mime)}`, { headers: { Authorization: 'Bearer ' + t } }, 'Drive eksport');
  if (r.status === 404) throw new RuxsatYoq('Robot bu faylni ko\'ra olmaydi (404)');
  if (!r.ok) throw new Error('Drive eksport ' + r.status + ': ' + (await r.text().catch(() => '')).slice(0, 160));
  return Buffer.from(await r.arrayBuffer());
}

module.exports = { fetchM, sanaBolar, ajrat, qatorRaqam, xomYoz, varaqNomi, driveEksport, token, ol, varaqlar, qiymatlar, qiymatlarBir, qatorOqi, ustunOqi, oraliqOqi, yoz, qatorQosh, qatorQoshR, qatorlarQoshR, sanaFormat, sanaYoz, gid, gidTozala, soralar, kataklarOqi, driveFayl, RuxsatYoq, harfU, ustunN, SCOPE_DRIVE };
