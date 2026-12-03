// AKS TIZIM — 📄 ШАРТНОМА НАМУНАСИ (direktor qarori 30.11.2026).
// Mijoz «oldi-sotdi shartnomangizdan namuna bering» desa, sotuvchi do'kon kartasidan bir tugma bilan chiqaradi.
// Matn — HAQIQIY shartnomaning o'zi: lib/sotuv_hujjat.js sotuvHujjat(), o'sha Google Doc shabloni bilan
// (tayyor / qurilayotgan — do'konning qurilish holatiga qarab TIZIM tanlaydi; 100% naqd tanlansa to'liq to'lov shabloni).
// Do'kon ma'lumoti va pul raqamlari HAQIQIY (maydon, 1 m² narx, umumiy qiymat, boshlang'ich, oylik, to'lov jadvali);
// xaridorning shaxsiy maydonlari bo'sh chiziq, shartnoma raqami va sanasi yo'q.
// Har betda «НАМУНА» suv belgisi, tepada ogohlantirish, oxirida e'tiroz varag'i (lib/sotuv_hujjat.js namunaYasa).
// BAZAGA HECH NARSA YOZILMAYDI — 03 ga ham, reyestrga ham. Faqat Redis jurnaliga: kim, qachon, qaysi do'konga chiqardi.
'use strict';
const S = require('./sessiya');
const V = require('../lib/varaq');
const NR = require('../lib/narx');
const SH = require('../lib/sotuv_hujjat');
const IJ = require('../lib/ijara_hujjat');
const { redis } = require('../lib/db');

const s = v => String(v == null ? '' : v);
const DK_V = '01_Dokonlar';
const CHIZIQ = '______________________';
const HUQ = ['shartnoma', 'sotuvchi', 'sotuv_boshliq', 'tashrif', 'xarita'];   // sotuv bilan ishlaydigan har kim
async function sotuvchi(kodSes) {
  const u = await S.ruxsat(kodSes);
  if (!u.admin && !HUQ.some(h => u.huquq.includes(h))) throw new S.Xato('Shartnoma namunasi — sotuv bo\'limi uchun.');
  return u;
}
const TARIF = { naqd: '100% нақд', '120': '120 млн бошланғич', '60': '60 млн бошланғич', '0': 'бошланғичсиз', matn: 'фақат матн' };
const pul = n => Math.round(Number(n) || 0).toLocaleString('ru-RU').replace(/[  ,]/g, ' ');
const dmy = d => String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear();

// Juft do'konning maydoni — ikkalasining yig'indisi (hojatxona: 18,2 + 18,2 = 36,4 m²). Narx (1 m²) o'zgarmaydi.
async function juftMaydon(x) {
  const JF = require('../lib/juft'), ik = JF.ikkinchi(s(x[0]).trim());
  let m = Number(x[5]) || 0;
  if (ik) { const z = (await V.qatorlar(DK_V)).filter(V.dokonMi).find(q => s(q.x[0]).trim().toUpperCase() === ik.toUpperCase());
    if (z) m = Math.round((m + (Number(z.x[5]) || 0)) * 100) / 100; }
  return m;
}
async function dokonTop(id) {
  // 03.12.2026: juft do'kon (hojatxona) \u2014 ikkinchisi so'ralsa asosiysi beriladi, namuna ham bitta bo'ladi
  const t = s(require('../lib/juft').asosiy(s(id).trim())).trim().toUpperCase();
  const z = (await V.qatorlar(DK_V)).filter(V.dokonMi).find(q => s(q.x[0]).trim().toUpperCase() === t);
  if (!z) throw new S.Xato('Do\'kon topilmadi: ' + s(id));
  return z;
}

// To'lov jadvali: boshlang'ichdan keyingi oydan boshlab 36 oy, oxirgi oyda qoldiq yopiladi
function jadvalYasa(qoldiq, oy) {
  if (qoldiq <= 0 || oy <= 0) return [];
  const bir = Math.floor(qoldiq / oy / 1000) * 1000, L = [], b = new Date();
  for (let i = 1; i <= oy; i++) {
    const d = new Date(Date.UTC(b.getFullYear(), b.getMonth() + i, Math.min(b.getDate(), 28)));
    L.push({ sana: dmy(d), summa: i === oy ? qoldiq - bir * (oy - 1) : bir });
  }
  return L;
}

// 💼 sotuvchi: namuna uchun do'kon va tariflar
async function namunaKorish(args) {
  const [kodSes, id] = args;
  const u = await sotuvchi(kodSes);
  const z = await dokonTop(id), x = z.x;
  const maydon = await juftMaydon(x), baza = Number(x[6]) || 0;
  const h = NR.hisobla(baza, maydon), qur = /Якунланмаган|Қурилаётган|Yakunlanmagan/i.test(s(x[7]));
  const T = [
    { kod: 'naqd', nom: TARIF.naqd, m2: h.naqd.m2, jami: h.naqd.jami, boshlangich: 0, oylik: 0 },
    { kod: '120', nom: TARIF['120'], m2: h['120'].m2, jami: h['120'].jami, boshlangich: 120000000, oylik: h['120'].oylik },
    { kod: '60', nom: TARIF['60'], m2: h['60'].m2, jami: h['60'].jami, boshlangich: 60000000, oylik: h['60'].oylik },
    { kod: '0', nom: TARIF['0'], m2: h.yoq.m2, jami: h.yoq.jami, boshlangich: 0, oylik: h.yoq.oylik },
    { kod: 'matn', nom: TARIF.matn, m2: 0, jami: 0, boshlangich: 0, oylik: 0 }
  ];
  return { ok: true, id: s(x[0]).trim(), blok: s(x[2]).trim(), qavat: s(x[3]).trim().replace(/\.0+$/, ''), no: s(x[4]).trim(),
    maydon, baza, qurilish: s(x[7]).trim(), qur, izoh: s(x[14]).trim(), tasdiq: h.tasdiq, oy: NR.NARX.oy, tariflar: T, xodim: u.fish };
}

// 💼 sotuvchi: namuna PDF (base64). Bazaga yozmaydi.
async function namunaPdf(args) {
  const [kodSes, id, tarif0] = args;
  const u = await sotuvchi(kodSes);
  const tarif = TARIF[s(tarif0)] ? s(tarif0) : '0';
  const z = await dokonTop(id), x = z.x;
  const maydon = await juftMaydon(x), baza = Number(x[6]) || 0;
  if (!maydon || !baza) throw new S.Xato('Do\'konning maydoni yoki narxi yo\'q (' + s(x[0]) + ') — namuna chiqarib bo\'lmaydi.');
  const h = NR.hisobla(baza, maydon), oy = NR.NARX.oy;
  const qur = /Якунланмаган|Қурилаётган|Yakunlanmagan/i.test(s(x[7]));
  const K = tarif === 'naqd' ? h.naqd : tarif === '120' ? h['120'] : tarif === '60' ? h['60'] : h.yoq;
  const matnOnly = tarif === 'matn';
  const tur = (qur ? 'Қурилаётган дўкон (' : 'Тайёр дўкон (') + (tarif === 'naqd' ? '100% тўлов шартномаси)' : 'Муддатли тўлов шартномаси)');

  // 03 qatori (40 ustun) — faqat hujjat uchun, bazaga yozilmaydi
  const r = new Array(40).fill('');
  const q = matnOnly ? 0 : Math.round(K.jami);
  // 01.12.2026: 100% naqdda butun summa bir yo'la to'lanadi — boshlang'ich = jami (avval 0 edi: shartnomada «0 % — 0 сўм» chiqardi)
  const bo = matnOnly ? 0 : (tarif === 'naqd' ? q : Math.round(K.boshlangich));
  r[0] = ''; r[2] = ''; r[3] = tur; r[4] = ''; r[5] = s(x[0]).trim();
  r[6] = String(maydon).replace('.', ','); r[7] = matnOnly ? '' : String(Math.round(K.m2));
  r[9] = matnOnly ? '' : String(bo); r[10] = '5'; r[11] = (matnOnly || tarif === 'naqd') ? '' : String(oy);
  r[12] = matnOnly ? '' : '10'; r[22] = matnOnly ? '' : String(q);
  // 02 mijoz qatori (25 ustun) — xaridor joylari bo'sh chiziq
  const mr = new Array(25).fill('');
  mr[2] = CHIZIQ; mr[4] = ''; mr[6] = '__ _______'; mr[7] = ''; mr[8] = '____________';
  mr[9] = '__.__.____'; mr[10] = '__.__.____'; mr[11] = '______________';
  mr[13] = ''; mr[14] = '____________'; mr[15] = '____________'; mr[16] = '____________'; mr[17] = '____'; mr[18] = '';
  const jad = (matnOnly || tarif === 'naqd') ? [] : jadvalYasa(q - bo, oy);
  const izoh = matnOnly ? 'Пул рақамлари мижоз шартни танлагач тўлдирилади.'
    : 'Нархлар ' + dmy(new Date()) + ' ҳолатига; таклиф эмас, имзолангунга қадар ўзгариши мумкин.';
  const nom = 'Namuna_' + s(x[0]).trim() + '_' + tarif;
  const d = await SH.sotuvHujjat(r, mr, jad, { nom, namuna: { izoh } });

  try {
    await redis.lpush('namuna_jurnal', JSON.stringify({ v: new Date().toISOString(), kim: u.fish, dokon: s(x[0]).trim(), tarif, bet: d.bet }));
    await redis.ltrim('namuna_jurnal', 0, 999);
  } catch (e) { console.error('namuna jurnal:', e.message); }

  return { ok: true, nom: nom + '.pdf', bet: d.bet, tur, tarif, tarifNom: TARIF[tarif],
    dokon: s(x[0]).trim(), maydon, m2: matnOnly ? 0 : Math.round(K.m2), jami: q, boshlangich: bo,
    oylik: matnOnly ? 0 : Math.round(K.oylik), oy: (matnOnly || tarif === 'naqd') ? 0 : oy,
    b64: d.pdf.toString('base64') };
}

// 📄 IJARA SHARTNOMASI NAMUNASI (direktor qarori 02.12.2026) — mijoz «ижара шартномангиздан намуна беринг» desa.
// Matn — HAQIQIY ijara shartnomasining o'zi (lib/ijara_hujjat.js, o'sha Google Doc shabloni: do'kon sotilgan bo'lsa
// egasi shabloni, sotilmagan bo'lsa MChJ shabloni). Do'kon ma'lumoti va 4-bo'lim narxlari HAQIQIY; ijarachining
// shaxsiy maydonlari bo'sh chiziq, shartnoma raqami va sanalari yo'q. Standart shart — 6 oy bepul foydalanish.
// BAZAGA HECH NARSA YOZILMAYDI. Faqat Redis jurnaliga: kim, qachon, qaysi do'konga chiqardi.
const IJ_BEPUL_OY = 6;
async function ijaraNamunaPdf(args) {
  const [kodSes, id] = args;
  const u = await sotuvchi(kodSes);
  const z = await dokonTop(id), x = z.x;
  const maydon = await juftMaydon(x), baza = Number(x[6]) || 0;
  if (!maydon || !baza) throw new S.Xato('Do\'konning maydoni yoki narxi yo\'q (' + s(x[0]) + ') — namuna chiqarib bo\'lmaydi.');
  // 04_Ijara_shartnomalar qatori (37 ustun) — faqat hujjat uchun, bazaga yozilmaydi
  const r = new Array(37).fill('');
  r[4] = s(x[0]).trim();            // Dokon_ID
  r[12] = String(IJ_BEPUL_OY);      // bepul oy — standart shart
  r[14] = '';                       // oylik ijara haqi yo'q (bepul davr shartnomasi)
  r[15] = '1';                      // to'lov kuni
  // 02_Mijozlar qatori (25 ustun) — ijarachi joylari bo'sh chiziq (sotuv namunasidagidek)
  const mr = new Array(25).fill('');
  mr[2] = CHIZIQ; mr[6] = '__ _______'; mr[8] = '____________';
  mr[9] = '__.__.____'; mr[10] = '__.__.____'; mr[11] = '______________';
  mr[14] = '____________'; mr[15] = '____________'; mr[16] = '____________'; mr[17] = '____';
  const izoh = '4-бӣлимдаги нархлар ' + dmy(new Date()) + ' ҳолатига; таклиф эмас, имзолангунга қадар ўзгариши мумкин.';
  const nom = 'Namuna_ijara_' + s(x[0]).trim();
  const d = await IJ.ijaraHujjat(r, mr, x, { nom, namuna: { izoh } });
  try {
    await redis.lpush('namuna_jurnal', JSON.stringify({ v: new Date().toISOString(), kim: u.fish, dokon: s(x[0]).trim(), tarif: 'ijara', bet: d.bet }));
    await redis.ltrim('namuna_jurnal', 0, 999);
  } catch (e) { console.error('namuna jurnal (ijara):', e.message); }
  return { ok: true, nom: nom + '.pdf', bet: d.bet, dokon: s(x[0]).trim(), maydon, baza,
    sotilgan: d.sotilgan, bepulOy: IJ_BEPUL_OY, bosh: d.bosh, qolgan: d.qolgan, b64: d.pdf.toString('base64') };
}

module.exports = { namunaKorish, namunaPdf, ijaraNamunaPdf };
module.exports._ichki = { jadvalYasa, TARIF, IJ_BEPUL_OY };
