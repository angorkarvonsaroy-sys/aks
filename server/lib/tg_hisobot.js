// AKS TIZIM — 📊 KECHKI HISOBOTNI GURUHGA YUBORISHDAN OLDIN DIREKTOR TASDIG'I (direktor qarori 09.12.2026).
// Ilgari 20:00 da hisobot to'g'ridan-to'g'ri «SAVDO-TUSHUM ANGOR» guruhiga ketardi. Direktor: «Hisobotni yubormay turaylik, o'zim aytaman —
// keyin yuboramiz». Shuning uchun endi ikki holat bor (Redis kaliti hisobot:avto):
//   PAUZA (hozirgi holat, kalit yo'q yoki '0') — 20:00 da hisobot GURUHGA KETMAYDI, direktorga «📤 Гуруҳга юбориш» / «✖ Юборилмасин»
//                                                tugmalari bilan keladi. Guruh faqat direktor tugmani bosganda ko'radi.
//   AVTO ('1')                                  — eski tartib: 20:00 da o'zi guruhga ketadi.
// Buyruqlar (faqat direktor): /pauza — pauzaga qo'yish · /avto — avtomatik yuborishni qayta yoqish · /hisobot — hozirgi hisobotni ko'rish (pauzada).
// Raqamlar o'zgarmaydi: matn lib/kunlik_xabar.js dagi aynan o'sha hisobot (kunlik / haftalik / oylik). Sanasi ham o'zgarmaydi — qaysi kun
// hisoboti bo'lsa, o'sha kunning sarlavhasi bilan boradi.
// Tugma kodlari: hs|G|<kalit> (guruhga yuborish), hs|X|<kalit> (yuborilmasin).
'use strict';
const { redis } = require('./db');
const TT = require('./tg_tasdiq');

const s = v => String(v == null ? '' : v);
const KALIT = 'hisobot:avto';
const klav = k => ({ inline_keyboard: [[{ text: '📤 Гуруҳга юбориш', callback_data: 'hs|G|' + k }, { text: '✖ Юборилмасин', callback_data: 'hs|X|' + k }]] });

// avtomatik yuborish yoqilganmi (kalit yo'q bo'lsa — PAUZA: 09.12.2026 qarori)
async function avtoYoqilgan() { try { return (await redis.get(KALIT)) === '1'; } catch (e) { return false; } }
async function avtoQoy(ha) { try { if (ha) await redis.set(KALIT, '1'); else await redis.set(KALIT, '0'); return true; } catch (e) { return false; } }

// hisobotni guruhga emas, direktorga tugmalari bilan yuborish. M — [{ nom, matn }]
async function oldinKorsat(kod, bugun, M) {
  let C = [];
  try { C = (await TT.adminChatlar()) || []; } catch (e) { }
  if (!C.length) return { yuborilmadi: 'pauza — Telegramli direktor yo\'q, hisobot saqlanmadi' };
  const ctx = TT.haqiqiy(), yub = [];
  for (let i = 0; i < M.length; i++) {
    const z = M[i], k = s(bugun) + '-' + i, R = [];
    try { await redis.set('hs_matn:' + k, s(z.matn), 'EX', 7 * 86400); } catch (e) { }
    const bosh = '⏸ <b>Гуруҳга юборилмади — тасдиғингиз кутилмоқда</b>\n<i>' + TT.esc(z.nom) + '</i>\n\n';
    for (const chat of C) {
      try { const r = await TT.faylYubor(ctx, chat, [], bosh + s(z.matn), klav(k), 'Hisobot'); if (r && r.ref) R.push(r.ref); }
      catch (e) { console.error('hs tg ' + chat + ':', e.message); }
    }
    if (R.length) { try { await redis.set('hs_tgx:' + k, R.join(' '), 'EX', 7 * 86400); } catch (e) { } yub.push(z.nom); }
  }
  if (!yub.length) return { yuborilmadi: 'pauza — direktorga yuborib bo\'lmadi' };
  return { yuborilmadi: 'pauza (hisobot:avto) — guruhga ketmadi; direktor tasdig\'iga yuborildi: ' + yub.join(', ') };
}

// ---------------------------------------------------------------- tugmalar (lib/tg_kirish.js chaqiradi)
async function tugma(ctx, cb, d, h) {
  const amal = d[1], k = d[2], chat = cb.message && cb.message.chat ? s(cb.message.chat.id) : '', msg = cb.message ? cb.message.message_id : 0, tur = 'hs|' + amal;
  const u = await TT.tgXodim(cb.from && cb.from.id);
  if (!u || !u.admin) { await h.javobla(ctx, cb, 'Bu tugma faqat direktor uchun.'); return { tur, nima: k, natija: 'direktor emas' }; }
  let matn = '';
  try { matn = (await redis.get('hs_matn:' + k)) || ''; } catch (e) { }
  if (!matn) { await h.javobla(ctx, cb, 'Hisobot matni saqlanmagan — /hisobot deb yozing.'); await h.klavQoy(ctx, chat, msg); return { tur, kim: u.fish, nima: k, natija: 'matn yo\'q' }; }
  if (amal === 'X') {
    if (ctx.quruq) { ctx.log.push({ yozuv: 'HISOBOT ✖ ' + k }); return { tur, kim: u.fish, nima: k, natija: '(quruq)' }; }
    await h.klavQoy(ctx, chat, msg); await h.javobla(ctx, cb, '✖ Юборилмайди');
    try { await redis.del('hs_matn:' + k, 'hs_tgx:' + k); } catch (e) { }
    await h.yubor(ctx, chat, '✖ Бу ҳисобот гуруҳга юборилмайди.');
    return { tur, kim: u.fish, nima: k, natija: '✖ bekor' };
  }
  if (amal === 'G') {
    if (ctx.quruq) { ctx.log.push({ yozuv: 'HISOBOT 📤 guruhga ' + k }); return { tur, kim: u.fish, nima: k, natija: '(quruq)' }; }
    await h.javobla(ctx, cb, '📤 Юборилмоқда…');
    try { await require('../api/koprik').chaqir('koprikTgGuruh', u.kod, [matn]); }
    catch (e) { await h.yubor(ctx, chat, '⚠ Гуруҳга юборилмади: ' + TT.esc(e.message)); return { tur, kim: u.fish, nima: k, natija: '⚠ ' + e.message }; }
    await h.klavQoy(ctx, chat, msg);
    try { await redis.del('hs_matn:' + k, 'hs_tgx:' + k); } catch (e) { }
    await h.yubor(ctx, chat, '✅ Ҳисобот гуруҳга юборилди.');
    return { tur, kim: u.fish, nima: k, natija: '📤 guruhga yuborildi' };
  }
  return { tur, kim: u.fish, nima: k, natija: 'noma\'lum amal' };
}

module.exports = { avtoYoqilgan, avtoQoy, oldinKorsat, tugma, klav, KALIT };
