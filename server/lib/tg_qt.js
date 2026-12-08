// AKS TIZIM — 🔁 SHARTNOMANI QAYTA TUZISHNI BOTDAN TASDIQLASH (direktor qarori 08.12.2026).
// Ilgari xodim 4 ta imzolangan skanni yuklaganda direktorga faqat matnli xabar kelardi: «AKS → Bosh sahifa yoki Mijoz kartasi → Qayta tuzish» —
// ya'ni qaror uchun ilovaga kirish shart edi. Endi xabar «✅ Tasdiqlash» / «✖ Qaytarish» tugmalari bilan keladi (lib/tg_kb.js bilan bir xil usul):
// direktor botning o'zidan qaror qiladi. Qaror — ilovadagi amalning AYNAN o'zi (api/qayta.js qaytaTasdiq / qaytaQaytar, direktor nomidan
// qisqa sessiya): tekshiruvlar, 03/03b/05 yozuvlari, eski shartnomani bekor qilish va xodimga xabar o'zgarmaydi.
// Qaror ilovada chiqsa ham xabar yangilanadi va tugmalar o'chadi (api/qayta.js natijaFon chaqiradi).
// Tugma kodlari: qt|F|<id> (4 ta skanni chatga yuborish), qt|A|<id> (tasdiq), qt|R|<id> (sabablar), qt|S|<id>|<n> (tayyor sabab), qt|W|<id> (yozaman), qt|B|<id> (orqaga).
'use strict';
const { redis } = require('./db');
const TT = require('./tg_tasdiq');

const s = v => String(v == null ? '' : v);
const SABAB = ['Imzo yo\'q yoki mos emas', 'Skan to\'liq emas — varaq yetishmaydi', 'O\'qib bo\'lmaydi — xira', 'Hujjatda xato bor', 'Shartlar noto\'g\'ri — qaytadan hisoblang'];
const SKAN = [['ariza', '📄 Ариза'], ['kelishuv', '🤝 Ўзаро келишув'], ['solishtirma', '📊 Солиштирма'], ['shartnoma', '📝 Янги шартнома']];
const klav = id => ({ inline_keyboard: [[{ text: '📎 Ҳужжатларни кўриш', callback_data: 'qt|F|' + id }],
  [{ text: '✅ Tasdiqlash', callback_data: 'qt|A|' + id }, { text: '✖ Qaytarish', callback_data: 'qt|R|' + id }]] });
const klavSabab = id => ({ inline_keyboard: SABAB.map((z, i) => [{ text: '✖ ' + z, callback_data: 'qt|S|' + id + '|' + i }])
  .concat([[{ text: '✍ Boshqa — yozaman', callback_data: 'qt|W|' + id }], [{ text: '↩ Orqaga', callback_data: 'qt|B|' + id }]]) });

// xabar matni — api/qayta.js qaytaTekshiruvga va botdagi /qt buyrug'i uchun bitta joyda
function xabarMatn(x) {
  return '🔁 <b>Qayta tuzish tekshiruvda</b> (№' + s(x.id) + ')\n' + s(x.eski) + ' → <b>' + s(x.yangi) + '</b> · ' + s(x.fish) + ' · ' + s(x.dokon)
    + '\nQiymat: ' + s(x.qiymat) + ' · to\'langan: ' + s(x.tolangan) + ' · qolgan: ' + s(x.qolgan)
    + '\n' + s(x.oy) + ' oy, har oyning ' + s(x.kun) + '-kuni · ijrochi: ' + s(x.ijrochi)
    + '\nAKS → 🏠 Bosh sahifa yoki 👤 Mijoz kartasi → 🔁 Qayta tuzish';
}
// botdagi /qt buyrug'i: tasdiq kutayotgan loyihalarni tugmalari bilan qayta yuboradi
async function royxat(u) {
  const R = (await require('../api/qayta')._ichki.qtRows()) || [];
  return R.filter(z => s(z.holati) === 'Tekshiruvda');
}
// loyiha qatori (06k) — ko'zgudan
async function sorov(id) {
  try { const R = await require('../api/qayta')._ichki.qtRows(); return (R || []).find(z => s(z.id) === s(id)) || null; } catch (e) { return null; }
}
// qaror — ilovadagi amalning o'zi (direktor nomidan qisqa sessiya)
async function bajar(u, id, ha, izoh) {
  const S = require('../api/sessiya'), tok = await S.sessiyaOch(u.kod), Q = require('../api/qayta');
  try { return ha ? await Q.qaytaTasdiq([u.kod + '|' + tok, id]) : await Q.qaytaQaytar([u.kod + '|' + tok, id, izoh || '']); }
  finally { try { await redis.del('ses:' + tok); } catch (e) { } }
}
// xabarni tugmalar bilan yuborish (api/qayta.js qaytaTekshiruvga chaqiradi); muvaffaqiyatsiz bo'lsa — eski yo'l (koprikTgYubor)
async function yubor(kod, id, matn) {
  let C = [];
  try { C = (await TT.adminChatlar()) || []; } catch (e) { }
  if (!C.length) { try { await require('../api/koprik').chaqir('koprikTgYubor', kod, [s(matn)]); } catch (e) { } return ''; }
  const ctx = TT.haqiqiy(), R = [];
  for (const chat of C) {
    try { const r = await TT.faylYubor(ctx, chat, [], s(matn), klav(id), 'Qayta tuzish'); if (r && r.ref) R.push(r.ref); }
    catch (e) { console.error('qt tg ' + chat + ':', e.message); }
  }
  if (!R.length) { try { await require('../api/koprik').chaqir('koprikTgYubor', kod, [s(matn)]); } catch (e) { } return ''; }
  const ref = R.join(' ');
  try { await redis.set('qt_matn:' + id, s(matn), 'EX', 30 * 86400); await redis.set('qt_tgx:' + id, ref, 'EX', 30 * 86400); } catch (e) { }
  return ref;
}
const yuborFon = (kod, id, matn) => { yubor(kod, id, matn).catch(e => console.error('qt tg yubor:', e.message)); };

// qaror chiqqach (ilovadan yoki botdan): xabar yangilanadi, tugmalar o'chadi
async function natija(id, natijaMatn) {
  let ref = '', cap = '';
  try { ref = (await redis.get('qt_tgx:' + id)) || ''; cap = (await redis.get('qt_matn:' + id)) || ''; } catch (e) { }
  if (!ref) return;
  cap = cap.replace(/\nAKS →[^\n]*$/, '');
  try { await require('../api/tasdiq_qaror')._ichki.tasdiqYangila(TT.haqiqiy(), ref, natijaMatn, cap); } catch (e) { console.error('qt natija tg:', e.message); }
  try { await redis.del('qt_tgx:' + id); } catch (e) { }
}
const natijaFon = (id, m) => { natija(id, m).catch(() => {}); };

// ---------------------------------------------------------------- tugmalar (lib/tg_kirish.js chaqiradi)
async function tugma(ctx, cb, d, h) {
  const amal = d[1], id = d[2], chat = cb.message && cb.message.chat ? s(cb.message.chat.id) : '', msg = cb.message ? cb.message.message_id : 0, tur = 'qt|' + amal;
  const u = await TT.tgXodim(cb.from && cb.from.id);
  if (!u || !u.admin) { await h.javobla(ctx, cb, 'Bu tugma faqat direktor uchun.'); return { tur, nima: id, natija: 'direktor emas' }; }
  try {
    const sr = await sorov(id);
    if (!sr) { await h.javobla(ctx, cb, 'Loyiha topilmadi.'); await h.klavQoy(ctx, chat, msg); return { tur, kim: u.fish, nima: id, natija: 'topilmadi' }; }
    if (sr.holati !== 'Tekshiruvda') { await h.javobla(ctx, cb, 'Allaqachon ko\'rib chiqilgan: ' + sr.holati); await h.klavQoy(ctx, chat, msg); return { tur, kim: u.fish, nima: id, natija: 'allaqachon: ' + sr.holati }; }
    // 📎 4 ta imzolangan skanni shu chatga yuborish — direktor tasdiqlashdan oldin botdan ko'radi (tugmalar joyida qoladi)
    if (amal === 'F') {
      const F = SKAN.map(([k, nom]) => ({ k, nom, f: s((sr.skan || {})[k]) })).filter(z => z.f);
      if (!F.length) { await h.javobla(ctx, cb, 'Skanlar topilmadi.'); return { tur, kim: u.fish, nima: id, natija: 'skan yo\'q' }; }
      if (ctx.quruq) { ctx.log.push({ yozuv: 'QAYTA TUZISH 📎 ' + id + ' — ' + F.length + ' ta skan' }); return { tur, kim: u.fish, nima: id, natija: '(quruq) ' + F.length }; }
      await h.javobla(ctx, cb, '📎 Юборилмоқда…');
      let n = 0;
      for (const z of F) { try { const r = await TT.faylYubor(ctx, chat, [{ f: z.f }], z.nom + ' · ' + TT.esc(s(sr.eski)) + ' → ' + TT.esc(s(sr.yangi)), null, z.nom); if (r && r.ref) n++; } catch (e) { console.error('qt skan:', e.message); } }
      if (!n) await h.yubor(ctx, chat, '⚠ Скан файллари серверда топилмади — иловадан кўринг.');
      return { tur, kim: u.fish, nima: id, natija: '📎 ' + n + '/' + F.length };
    }
    if (amal === 'R') { await h.klavQoy(ctx, chat, msg, klavSabab(id)); await h.javobla(ctx, cb, 'Sababni tanlang'); return { tur, kim: u.fish, nima: id, natija: 'sabab tugmalari' }; }
    if (amal === 'B') { await h.klavQoy(ctx, chat, msg, klav(id)); await h.javobla(ctx, cb, ''); return { tur, kim: u.fish, nima: id, natija: 'orqaga' }; }
    if (amal === 'W') {
      if (!ctx.quruq) await redis.set('tg_tsw:' + chat, JSON.stringify({ qt: id }), 'EX', 1800); else ctx.log.push({ yozuv: 'tg_tsw:' + chat + ' ← qt ' + id });
      await h.javobla(ctx, cb, 'Sababini yozing');
      await h.yubor(ctx, chat, '✍ <b>' + TT.esc(s(sr.eski)) + ' → ' + TT.esc(s(sr.yangi)) + '</b> — qaytarish sababini yozing (shu xabarga javob qilib):', { force_reply: true });
      return { tur, kim: u.fish, nima: id, natija: 'sabab so\'raldi' };
    }
    if (amal === 'A') {
      if (ctx.quruq) { ctx.log.push({ yozuv: 'QAYTA TUZISH ✅ ' + id + ' (' + s(sr.eski) + ' → ' + s(sr.yangi) + ') — ' + u.fish }); return { tur, kim: u.fish, nima: id, natija: '(quruq)' }; }
      const r = await bajar(u, id, true, '');
      await h.javobla(ctx, cb, '✅ Tasdiqlandi');
      return { tur, kim: u.fish, nima: id, natija: '✅ ' + s((r || {}).yangi || '').slice(0, 60) };
    }
    if (amal === 'S') {
      const sab = SABAB[Number(d[3])]; if (!sab) { await h.javobla(ctx, cb, 'Sabab topilmadi'); return { tur, kim: u.fish, nima: id, natija: 'sabab topilmadi' }; }
      if (ctx.quruq) { ctx.log.push({ yozuv: 'QAYTA TUZISH ✖ ' + id + ' «' + sab + '» — ' + u.fish }); return { tur, kim: u.fish, nima: id, natija: '(quruq)' }; }
      await bajar(u, id, false, sab); await h.javobla(ctx, cb, '✖ Qaytarildi');
      return { tur, kim: u.fish, nima: id, natija: '✖ ' + sab };
    }
    return { tur, kim: u.fish, nima: id, natija: 'noma\'lum amal' };
  } catch (e) { await h.javobla(ctx, cb, '⚠ ' + e.message); await h.yubor(ctx, chat, '⚠ ' + TT.esc(e.message)).catch(() => {}); return { tur, kim: u.fish, nima: id, natija: '⚠ ' + e.message }; }
}
// «✍ Boshqa — yozaman» dan keyin yozilgan sabab
async function radMatn(ctx, m, chat, matn0, id, h) {
  let kim = '';
  try {
    const u = await TT.tgXodim(m.from && m.from.id); if (!u || !u.admin) throw new Error('Qayta tuzishni faqat direktor tasdiqlaydi.'); kim = u.fish;
    if (s(matn0).trim().length < 3) throw new Error('Sababini to\'liqroq yozing — xodimga boradi.');
    if (ctx.quruq) { ctx.log.push({ yozuv: 'QAYTA TUZISH ✖ ' + id + ' «' + matn0 + '»' }); return { tur: 'qt sabab', kim, nima: id, natija: '(quruq)' }; }
    await bajar(u, id, false, matn0);
    await h.yubor(ctx, chat, '✖ Qaytarildi: «' + TT.esc(matn0) + '». Xodim tuzatib, qaytadan yuboradi.');
    return { tur: 'qt sabab', kim, nima: id, natija: 'qaytarildi: ' + s(matn0).slice(0, 80) };
  } catch (e) { await h.yubor(ctx, chat, '⚠ ' + TT.esc(e.message)).catch(() => {}); return { tur: 'qt sabab', kim, nima: id, natija: '⚠ ' + e.message }; }
}

module.exports = { yubor, yuborFon, natija, natijaFon, bajar, tugma, radMatn, klav, klavSabab, sorov, xabarMatn, royxat, SABAB, SKAN };
