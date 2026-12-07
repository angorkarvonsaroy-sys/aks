// AKS TIZIM — 🔁 IJARANI BOSHQA DO'KONGA KO'CHIRISH (05.12.2026, direktor qarori): shartnoma buzilmaydi — raqami, muddati, bepul davri va
// ijara haqi o'zgarmaydi, faqat do'kon almashadi. Qo'shimcha kelishuv + ikki dalolatnoma (lib/kochir_hujjat.js) avtomatik chiqadi.
//   ijaraKochirKor(kod, no, yangiDokon)                  — tekshiruv va ko'rib chiqish: shartnoma, eski/yangi do'kon, ogohlantirishlar. Yozmaydi.
//   ijaraKochir(kod, {no, yangi, sana, sabab, format})   — 04 E (Dokon_ID) yangi do'kon, 04 W izohga belgi, 06j_Tahrir_jurnali, direktorga Telegram,
//                                                          PDF (+docx) qaytaradi va /opt/aks/hujjat/kochir/ ga yozadi. 01 V/W, 04 AI — formulalar, o'zi yangilanadi.
// Ruxsat: admin yoki «ijara_kelishuv» (kelishuv bilan bekor qilish bilan bir xil). Shartlar: 04 Aktiv, MChJ nomidan, imzolangan skan bor,
// ochiq bekor so'rovi yo'q (kbTekshir); yangi do'kon 01 da bor, SOTILMAGAN va IJARADA EMAS (faqat shu ikkisi to'siq — direktor 05.12); taqiq/rais/qurilish — ogohlantirish.
'use strict';
const fs = require('fs');
const path = require('path');
const S = require('./sessiya');
const G = require('../lib/google');
const V = require('../lib/varaq');
const env = require('../lib/env');
const KBH = require('../lib/kb_hujjat');
const KH = require('../lib/kochir_hujjat');
const JF = require('../lib/juft');
const TG = require('../lib/telegram');
const tetik = require('../lib/kozgu_tetik');
const TY = require('./tahrir_yoz')._ichki;

const s = v => String(v == null ? '' : v);
const T = v => s(v).trim();
const xato = m => new S.Xato(m);
const T04 = '04_Ijara_shartnomalar', T01 = '01_Dokonlar';
const PAPKA = path.join(env.hujjatPapka || '/opt/aks/hujjat', 'kochir');
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const kut = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
const yangila = nomlar => kut(tetik.varaqlarYangila(nomlar).catch(e => console.error('ko\'zgu (kochir):', e.message)), 15000);
function hozir() { const d = new Date(Date.now() + 5 * 3600 * 1000), p = n => String(n).padStart(2, '0');
  return { dmyHm: p(d.getUTCDate()) + '.' + p(d.getUTCMonth() + 1) + '.' + d.getUTCFullYear() + ' ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()), iso: d.toISOString().slice(0, 10) }; }

async function ruxsat(kodSes) {
  const u = await S.foydalanuvchi(kodSes); if (!u) throw xato('Sessiya tugagan — parolingizni qayta kiriting.');
  if (!KBH.kbHuquq(u)) throw xato('Ijarani boshqa do\'konga ko\'chirishga ruxsatingiz yo\'q (huquq: «' + KBH.KB_HUQUQ + '»). Direktorga murojaat qiling.');
  return u;
}
function dokonNorm(v) { return T(v).toUpperCase().replace(/\s+/g, '').replace(/[–—]/g, '-'); }

// yangi do'kon — 01_Dokonlar dan: { id, blok, qavat, nomer, maydon, ogoh[], tosiq }  (tosiq — ko'chirib bo'lmaydi, sababi)
async function yangiDokon(id0, eskiId) {
  let id = dokonNorm(id0);
  if (!id) throw xato('Yangi do\'kon raqamini yozing (masalan, A1-1-5).');
  if (JF.juftmi(id)) id = JF.asosiy(id);
  if (id === dokonNorm(eskiId)) throw xato('Yangi do\'kon eskisi bilan bir xil: ' + id);
  const R = (await V.qatorlar(T01)).filter(V.dokonMi);
  const z = R.find(q => dokonNorm(q.x[0]) === id);
  if (!z) throw xato('Do\'kon ' + id + ' 01_Dokonlar da topilmadi — raqamni tekshiring.');
  const r = z.x, Y = { id: T(r[0]), blok: T(r[2]), qavat: T(r[3]), nomer: T(r[4]), maydon: Number(r[5]) || 0, ogoh: [], tosiq: '' };
  if (JF.juftmi(Y.id)) { const ik = R.find(q => dokonNorm(q.x[0]) === JF.ikkinchi(Y.id)); if (ik) Y.maydon += Number(ik.x[5]) || 0; Y.nomer = Y.nomer + ' ва ' + JF.ikkinchi(Y.id).split('-').pop(); Y.ogoh.push('Juft do\'kon: ' + JF.nomi(Y.id) + ' — ikkalasi birga ko\'chadi, maydon yig\'indisi ' + Y.maydon + ' m².'); }
  const egasi = T(r[18]), sotuvNo = T(r[17]), ijaraNo = T(r[21]), ijarachi = T(r[22]), taqiq = T(r[8]), rais = T(r[11]), qur = T(r[7]);
  if (ijaraNo) Y.tosiq = 'Do\'kon ' + Y.id + ' allaqachon ijarada: ' + ijaraNo + (ijarachi ? ' (' + ijarachi + ')' : '') + '.';
  else if (egasi && egasi !== 'SOTILMAGAN') Y.tosiq = 'Do\'kon ' + Y.id + ' sotilgan (egasi: ' + egasi + (sotuvNo ? ', ' + sotuvNo : '') + ') — MChJ nomidan tuzilgan ijarani sotilgan do\'konga ko\'chirib bo\'lmaydi (egasidan ishonchnoma kerak).';
  else if (sotuvNo) Y.tosiq = 'Do\'kon ' + Y.id + ' bo\'yicha sotuv shartnomasi bor: ' + sotuvNo + '.';
  // 05.12.2026 direktor: to'siq FAQAT sotilgan yoki ijaradagi do'kon; taqiq, rais, qurilish — ogohlantirish bilan o'tadi
  if (taqiq) Y.ogoh.push('Do\'kon ' + Y.id + ' taqiqda (' + taqiq + ') — ko\'chirishga ruxsat berildi, lekin e\'tiborga oling.');
  if (rais) Y.ogoh.push('Do\'kon ' + Y.id + ' raisga ajratilgan («' + rais + '») — direktor bilan kelishing.');
  if (qur && !/tayyor|bitgan|топшир|tugagan/i.test(qur)) Y.ogoh.push('Qurilish holati: «' + qur + '».');
  if (!Y.maydon) Y.ogoh.push('01 da maydon yo\'q — hujjatda 0 chiqadi.');
  return Y;
}

async function tekshir(no0, yangi0) {
  const no = T(no0).toUpperCase();
  if (!/^IJ-27\/\d+$/.test(no)) throw xato('Bu yo\'l faqat ijara shartnomasi (IJ-27/…) uchun: ' + no);
  let x; try { x = await KBH.kbTekshir(no, null, null, { skansiz: true }); } catch (e) { if (e instanceof KBH.Xato) throw xato(e.message); throw e; }
  try { if (!(await require('../lib/jurnallar').hujjatJurnal()).some(h => h.no === no && h.turi === 'SHARTNOMA' && h.holati === 'Faol')) x.ogoh.unshift('Shartnomaning imzolangan skani yuklanmagan — qo\'shimcha kelishuv bilan birga asosiy shartnoma skanini ham yuklang.'); } catch (e) { }
  const Y = await yangiDokon(yangi0, x.dokon);
  return { x, Y };
}

async function ijaraKochirKor(args) {
  const [kodSes, no0, yangi0] = args;
  await ruxsat(kodSes);
  const { x, Y } = await tekshir(no0, yangi0);
  return { ok: true, no: x.no, fish: x.fishK, eski: { id: x.dokon, maydon: x.maydon, blok: (x.dk || {}).blok, qavat: (x.dk || {}).qavat, nomer: (x.dk || {}).nomer },
    yangi: { id: Y.id, maydon: Y.maydon, blok: Y.blok, qavat: Y.qavat, nomer: Y.nomer }, oylik: x.oylik, bepulGacha: x.bepulGacha, shSana: x.sana,
    tosiq: Y.tosiq, ogoh: [].concat(Y.ogoh, x.ogoh || []), bugun: hozir().iso };
}

async function ijaraKochir(args) {
  const [kodSes, d0] = args; const d = d0 || {};
  const u = await ruxsat(kodSes);
  const sana = s(d.sana); if (!/^\d{4}-\d{2}-\d{2}$/.test(sana)) throw xato('Ko\'chirish (dalolatnoma) sanasini tanlang.');
  const h = hozir(); if (sana > h.iso) throw xato('Sana kelajakda bo\'lishi mumkin emas.');
  const sabab = KBH.kbS(d.sabab).slice(0, 300);
  const { x, Y } = await tekshir(d.no, d.yangi);
  if (Y.tosiq) throw xato(Y.tosiq);
  if (sana < (x.sana || '')) throw xato('Sana shartnoma sanasidan (' + KBH.kbDmy(x.sana) + ') oldin bo\'lishi mumkin emas.');
  const xodim = u.admin ? '' : await KBH.kbXodimIsm(u.fish);
  const f = await KH.kochirHujjat(x, Y, { sana, sabab: sabab ? KBH.kbLotin(sabab).replace(/[.;,\s]+$/, '') : '', xodim });
  const nom = 'Kochirish_' + x.no.replace(/\//g, '-') + '_' + KBH.kbFam(x.fish) + '_' + x.dokon + '_' + Y.id;
  // --- yozuv: 04 E (Dokon_ID), 04 W izoh (oldingi izohga qo'shib)
  let izoh = '';
  try { const r = await G.qatorOqi(env.aksBazaId, T04, x.qator, 'W', env.googleKey); izoh = T(r[22]); } catch (e) { }
  const belgi = 'Ko\'chirildi ' + KBH.kbDmy(sana) + ': ' + x.dokon + ' → ' + Y.id + (sabab ? ' (' + sabab + ')' : '') + ' — ' + u.fish;
  try {
    await G.yoz(env.aksBazaId, [{ varaq: T04, katak: 'E' + x.qator, qiymat: [[Y.id]] }, { varaq: T04, katak: 'W' + x.qator, qiymat: [[izoh ? izoh + ' | ' + belgi : belgi]] }], env.googleKey);
  } catch (e) { if (e instanceof G.RuxsatYoq) throw xato('Bazaga yozib bo\'lmadi (robot ruxsati) — direktorga ayting.'); throw e; }
  try { await TY.jurnalYoz(TY.JUR_V, [[h.dmyHm, x.no, 'Ijara', x.mid, 'Dokon_ID', x.dokon, Y.id, u.fish, 'Boshqa do\'konga ko\'chirish' + (sabab ? ': ' + sabab : '') + ' (qo\'shimcha kelishuv ' + KBH.kbDmy(sana) + ')']]); }
  catch (e) { console.error('ijaraKochir jurnal:', e.message); }
  try { fs.mkdirSync(path.join(PAPKA, sana.slice(0, 4)), { recursive: true }); fs.writeFileSync(path.join(PAPKA, sana.slice(0, 4), nom + '.pdf'), f.pdf); fs.writeFileSync(path.join(PAPKA, sana.slice(0, 4), nom + '.docx'), f.docx); }
  catch (e) { console.error('ijaraKochir (disk):', e.message); }
  await yangila([T04, T01]);
  TG.direktor('🔁 Ijara boshqa do\'konga ko\'chirildi\n' + x.no + ' · ' + x.fishK + '\n' + x.dokon + ' → ' + Y.id + ' (' + Y.maydon + ' m²)\nSana: ' + KBH.kbDmy(sana) + (sabab ? '\nSabab: ' + sabab : '')
    + '\nKim: ' + u.fish + '\nShartnoma raqami, muddati, bepul davri va ijara haqi o\'zgarmadi. Qo\'shimcha kelishuv + 2 dalolatnoma tayyorlandi — imzolatib, skanini shartnoma hujjatlariga yuklang.').catch(e => console.error('ijaraKochir TG:', e.message));
  const fl = d.format === 'doc' ? { b64: f.docx.toString('base64'), nom: nom + '.docx', mime: DOCX } : { b64: f.pdf.toString('base64'), nom: nom + '.pdf', mime: 'application/pdf' };
  return { ok: true, no: x.no, eski: x.dokon, yangi: Y.id, b64: fl.b64, nom: fl.nom, mime: fl.mime, bet: f.bet, ogoh: [].concat(Y.ogoh, x.ogoh || []),
    natija: x.no + ': ' + x.dokon + ' → ' + Y.id + '. Qo\'shimcha kelishuv va 2 ta dalolatnoma tayyor — chop eting, ijarachi va direktor imzolasin, skanini shartnoma hujjatlariga yuklang.' };
}

// 07.12.2026 (direktor): ko'chirish hujjatini KEYIN ham yuklab olish — 04 W izohdagi oxirgi «Ko'chirildi …» yozuvidan qayta yasaladi
// (ma'lumotning hammasi bazada: eski va yangi do'kon, sana; shartnoma shartlari o'zgarmagan). Yangi raqam berilmaydi, bazaga hech narsa yozilmaydi.
const KOCH_RX = /Ko'chirildi\s+(\d{2})\.(\d{2})\.(\d{4}):\s*([A-Za-z0-9-]+)\s*(?:→|->)\s*([A-Za-z0-9-]+)/g;
async function ijaraKochirPdf(args) {
  const [kodSes, no0, format] = args;
  await ruxsat(kodSes);
  const no = T(no0).toUpperCase();
  if (!/^IJ-27\/\d+$/.test(no)) throw xato('Bu yo\'l faqat ijara shartnomasi (IJ-27/…) uchun: ' + no);
  let x; try { x = await KBH.kbTekshir(no, null, null, { skansiz: true }); } catch (e) { if (e instanceof KBH.Xato) throw xato(e.message); throw e; }
  let izoh = ''; try { const r = await G.qatorOqi(env.aksBazaId, T04, x.qator, 'W', env.googleKey); izoh = T(r[22]); } catch (e) { }
  let m, oxirgi = null; KOCH_RX.lastIndex = 0; while ((m = KOCH_RX.exec(izoh))) oxirgi = m;
  if (!oxirgi) throw xato(no + ' bo\'yicha do\'kon ko\'chirilgani haqida yozuv yo\'q — bu shartnomada ko\'chirish bo\'lmagan.');
  const sana = oxirgi[3] + '-' + oxirgi[2] + '-' + oxirgi[1], eskiId = dokonNorm(oxirgi[4]), yangiId = dokonNorm(oxirgi[5]);
  const R = (await V.qatorlar(T01)).filter(V.dokonMi);
  const top = id => { const z = R.find(q => dokonNorm(q.x[0]) === id); return z ? z.x : null; };
  const e = top(eskiId), y = top(yangiId);
  if (!e || !y) throw xato('Do\'kon 01_Dokonlar da topilmadi: ' + (!e ? eskiId : yangiId));
  const mayd = r0 => { let v = Number(r0[5]) || 0; const id = T(r0[0]); if (JF.juftmi(id)) { const ik = top(JF.ikkinchi(id)); if (ik) v += Number(ik.x ? ik.x[5] : ik[5]) || 0; } return v; };
  x.dokon = T(e[0]); x.maydon = mayd(e); x.dk = { blok: T(e[2]), qavat: T(e[3]), nomer: T(e[4]), maydon: x.maydon };
  const Y = { id: T(y[0]), blok: T(y[2]), qavat: T(y[3]), nomer: T(y[4]), maydon: mayd(y) };
  const f = await KH.kochirHujjat(x, Y, { sana, sabab: '', xodim: '' });
  const nom = 'Kochirish_' + no.replace(/\//g, '-') + '_' + KBH.kbFam(x.fish) + '_' + x.dokon + '_' + Y.id;
  const fl = format === 'doc' ? { b64: f.docx.toString('base64'), nom: nom + '.docx', mime: DOCX } : { b64: f.pdf.toString('base64'), nom: nom + '.pdf', mime: 'application/pdf' };
  return { ok: true, no, eski: x.dokon, yangi: Y.id, sana, b64: fl.b64, nom: fl.nom, mime: fl.mime, bet: f.bet,
    natija: no + ': ' + x.dokon + ' → ' + Y.id + ' (' + KBH.kbDmy(sana) + ') — qo\'shimcha kelishuv va 2 ta dalolatnoma qayta tayyorlandi.' };
}

module.exports = { ijaraKochirKor, ijaraKochir, ijaraKochirPdf };
