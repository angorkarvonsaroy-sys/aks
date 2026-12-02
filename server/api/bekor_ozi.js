// AKS TIZIM — ✕ XODIM O'ZI BEKOR QILADI (01.12.2026 DIREKTOR QARORI)
//   tolovBekorOzi     — to'lovni KIRITGAN xodim O'SHA KUNI o'zi bekor qiladi. Qator o'chirilmaydi: summa 0 ga tushadi va izohga
//                       «BEKOR QILINDI: kim, qachon, sabab» yoziladi — KO-1 raqami joyida qoladi, tarix yo'qolmaydi.
//                       Kiritgan kuni o'tib ketgan bo'lsa — faqat direktor.
//   shartnomaBekorOzi — shartnomani TUZGAN xodim (03 AQ «Sotuvchi») o'zi bekor qiladi, sababini yozib. O'sha kuni ham, keyin ham.
//                       SHART: shartnoma bo'yicha birorta TO'LOV bo'lmasligi kerak. To'lov bo'lsa — shartnomaviy munosabat
//                       boshlangan, uni FAQAT DIREKTOR bekor qiladi (eski yo'l: «✂ Bekor qilishga kiritish», api/bekor_yoz.js).
// Ikkala amalda ham tarixga yoziladi: kim kiritdi/tuzdi, kim bekor qildi, qachon, nega — 06j_Tahrir_jurnali va (shartnomada)
//   06h_Bekor_sorovlari. Direktorga darhol Telegram xabari boradi.
'use strict';
const S = require('./sessiya');
const V = require('../lib/varaq');
const G = require('../lib/google');
const env = require('../lib/env');
const koprik = require('./koprik');
const tetik = require('../lib/kozgu_tetik');
const QY = require('./qadam_yoz')._ichki;
const BY = require('./bekor_yoz')._ichki;
const KS = require('./kassa')._ichki;
const { xodimTeng } = require('../lib/xodim');

const T05 = '05_Tolovlar', T05b = '05b_Bufer_tolovlar', T03 = '03_Sotuv_shartnomalar';
const BEK = '06h_Bekor_sorovlari', JUR = '06j_Tahrir_jurnali';
const AQ_SOTUVCHI = 43;   // 03 AQ — shartnomani kim sotgan (19.11.2026)
const s = v => String(v == null ? '' : v);
const son = v => Number(s(v).replace(/[^\d.-]/g, '')) || 0;
const kut = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
const esc = v => s(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const tgFon = (kod, matn) => { koprik.chaqir('koprikTgYubor', kod, [matn]).catch(e => console.error('bekor_ozi tg:', e.message)); };
const yangila = nomlar => kut(tetik.varaqlarYangila(nomlar).catch(e => console.error('ko\'zgu (bekor_ozi):', e.message)), 15000);
// «dd.MM.yyyy HH:mm:ss» yoki «dd.MM.yyyy» dan ISO sana
const dmyIso = v => { const m = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(s(v).trim()); return m ? m[3] + '-' + m[2] + '-' + m[1] : ''; };

// 06j_Tahrir_jurnali ga bitta qator: [vaqt, №, turi, mijoz_id, nima, eski, yangi, kim, usul]
async function jurnalga(qator) {
  try {
    const A = await G.ustunOqi(env.aksBazaId, JUR, 'A', env.googleKey);
    await G.yoz(env.aksBazaId, [{ varaq: JUR, katak: 'A' + (A.length + 1) + ':I' + (A.length + 1), qiymat: [qator] }], env.googleKey);
  } catch (e) { console.error('bekor_ozi jurnal:', e.message); }
}

// ===================================================================== 💵 TO'LOVNI BEKOR QILISH
async function tolovBekorOzi(args) {
  const [kodSes, id0, sabab0] = args;
  const u = await S.ruxsat(kodSes, 'tolov');
  const id = s(id0).trim();
  const sabab = s(sabab0).replace(/\s+/g, ' ').trim();
  if (!id) throw new S.Xato('To\'lov tanlanmadi.');
  if (sabab.length < 5) throw new S.Xato('Nega bekor qilayotganingizni yozing (kamida 5 belgi) — bu tarixda qoladi.');
  const r = await QY.qulf('j:' + T05, async () => {
    const R = await G.oraliqOqi(env.aksBazaId, T05, 'A2:L', env.googleKey);
    const i = R.findIndex(x => s(x[0]).trim() === id);
    if (i < 0) throw new S.Xato('To\'lov topilmadi (ID ' + id + ').');
    const x = R[i], qator = i + 2;
    const summa = son(x[3]), no = s(x[2]).trim(), kiritgan = s(x[9]).trim(), izoh = s(x[11]);
    if (!summa) throw new S.Xato('Bu to\'lov allaqachon bekor qilingan.');
    if (!u.admin) {
      if (!xodimTeng(kiritgan, u.fish)) throw new S.Xato('Bu to\'lovni ' + (kiritgan || 'boshqa xodim') + ' kiritgan — uni faqat o\'sha xodim yoki direktor bekor qiladi.');
      const kun = dmyIso(x[10]) || dmyIso(x[1]);
      if (kun !== V.bugun()) throw new S.Xato('To\'lovni faqat KIRITILGAN KUNI o\'zingiz bekor qila olasiz (bu to\'lov ' + (kun ? kun.split('-').reverse().join('.') : 'boshqa kuni') + ' kiritilgan). Endi uni direktor bekor qiladi.');
    }
    const vaqt = KS.hozirDmyHms();
    const yangiIzoh = (izoh ? izoh + ' | ' : '') + 'BEKOR QILINDI: ' + u.fish + ', ' + vaqt + ', sabab: ' + sabab;
    await G.yoz(env.aksBazaId, [
      { varaq: T05, katak: 'D' + qator, qiymat: [[0]] },
      { varaq: T05, katak: 'L' + qator, qiymat: [[yangiIzoh]] }], env.googleKey);
    return { qator, no, summa, kiritgan, order: s(x[5]).trim(), sana: s(x[1]).trim(), mijoz: '', vaqt };
  });
  await jurnalga([r.vaqt, r.no, 'Sotuv', '', 'To\'lov bekor qilindi' + (r.order ? ' (' + r.order + ')' : ''), r.summa, 0, u.fish, 'sabab: ' + sabab]);
  await yangila([T05, T03]);
  tgFon(u.kod, '💵 <b>To\'lov bekor qilindi</b>\nShartnoma: <b>' + esc(r.no) + '</b>\nSumma: <b>' + r.summa.toLocaleString('ru-RU').replace(/ /g, ' ') + '</b> so\'m · ' + esc(r.sana)
    + (r.order ? '\nOrder: ' + esc(r.order) : '')
    + '\nKiritgan: ' + esc(r.kiritgan) + '\nBekor qilgan: <b>' + esc(u.fish) + '</b>\nSabab: ' + esc(sabab));
  return { ok: true, no: r.no, summa: r.summa, xabar: r.no + ' bo\'yicha ' + r.summa.toLocaleString('ru-RU').replace(/ /g, ' ') + ' so\'mlik to\'lov bekor qilindi. Qarz qayta hisoblandi, tarixga yozildi.' };
}

// ===================================================================== 📄 SHARTNOMANI BEKOR QILISH (to'lovsiz)
async function shartnomaBekorOzi(args) {
  const [kodSes, no0, sabab0] = args;
  const u = await S.ruxsat(kodSes, 'shartnoma');
  const no = s(no0).trim();
  const sabab = s(sabab0).replace(/\s+/g, ' ').trim();
  if (!no) throw new S.Xato('Shartnoma tanlanmadi.');
  if (sabab.length < 10) throw new S.Xato('Sababini to\'liq yozing (kamida 10 belgi) — bu tarixda qoladi va direktorga boradi.');
  if (/^IJ-/.test(no)) throw new S.Xato('Bu yo\'l sotuv shartnomasi uchun. Ijara shartnomasini bekor qilish alohida tartibda.');
  const r = await QY.qulf('bekor', async () => {
    const x = await BY.bekorShartnoma(no);
    if (!x) throw new S.Xato('Shartnoma topilmadi: ' + no);
    if (x.tur !== 'sotuv') throw new S.Xato('Bu yo\'l faqat sotuv shartnomasi uchun.');
    if (!/aktiv/i.test(x.holati)) throw new S.Xato(no + ' holati «' + (x.holati || 'bo\'sh') + '» — faqat «Aktiv» shartnoma shu yo\'l bilan bekor qilinadi.');
    // TO'LOV BORMI — direktor qarorining asosiy sharti
    const [R5, R5b] = await Promise.all([V.qatorlar(T05), V.qatorlar(T05b).catch(() => [])]);
    const t5 = R5.filter(z => s(z.x[2]).trim() === no && son(z.x[3]) > 0);
    const t5b = (R5b || []).filter(z => s(z.x[2]).trim() === no && son(z.x[3]) > 0);
    if (t5.length || t5b.length) {
      const jami = t5.concat(t5b).reduce((a, z) => a + son(z.x[3]), 0);
      throw new S.Xato(no + ' bo\'yicha to\'lov bor (' + t5.concat(t5b).length + ' ta, jami ' + jami.toLocaleString('ru-RU').replace(/ /g, ' ') + ' so\'m) — shartnomaviy munosabat boshlangan. Buni faqat direktor bekor qiladi: «✂ Bekor qilishga kiritish» orqali so\'rov yuboring.');
    }
    // KIM TUZGAN — 03 AQ «Sotuvchi» (bo'lmasa AP «Kiritdi»)
    const AQ = (await G.oraliqOqi(env.aksBazaId, T03, 'AO' + x.qator + ':AQ' + x.qator, env.googleKey))[0] || [];
    const sotuvchi = s(AQ[2]).trim() || s(AQ[1]).trim();
    if (!u.admin && !xodimTeng(sotuvchi, u.fish))
      throw new S.Xato(no + ' shartnomasini ' + (sotuvchi || 'boshqa xodim') + ' tuzgan — uni faqat o\'sha xodim yoki direktor bekor qiladi.');
    // 06h ga yozuv — tarix shu yerda ko'rinadi
    const bugunIso = V.bugun(), yil = bugunIso.slice(0, 4), vaqt = KS.hozirDmyHms();
    const BJ = await BY.bekorJurnalYangi();
    const raqam = BY.bekorKeyingi(BJ, 'raqam', 'BQ', yil);
    const A = await G.ustunOqi(env.aksBazaId, BEK, 'A', env.googleKey);
    const last = A.length;
    const id = Math.max.apply(null, last >= 2 ? A.slice(1, last).map(v => Number(v) || 0) : [0]) + 1;
    await BY.qatorYoz(BEK, last + 1, [id, no, 'Sotuv', x.fishK, x.dokon, sabab,
      'Xodim bekor qildi (to\'lovsiz)', raqam, bugunIso.split('-').reverse().join('.'), x.shablon, x.jami, 0, 0, 0,
      '', '', '', '', '', '', '', '', '', '', u.fish, vaqt, '', '', '', '', '']);
    const z = { id, no, qator: last + 1, izoh: 'To\'lovsiz shartnoma — xodim o\'zi bekor qildi (01.12.2026 qarori)' };
    // 02.12.2026: tasdiq bajarilmasa 06h qatori «Xodim bekor qildi» holatida osilib qolardi — har urinishda yangi BQ raqami
    // yonardi va shartnoma Aktiv qolaverardi. Endi xato bo'lsa qator «Bajarilmadi (xato)» deb belgilanadi.
    let t;
    try {
      t = await BY.tasdiqQollash(u, z, sabab, vaqt);
    } catch (e) {
      const xm = s(e && e.message ? e.message : e).slice(0, 300);
      await G.yoz(env.aksBazaId, [
        { varaq: BEK, katak: 'G' + z.qator, qiymat: [['Bajarilmadi (xato)']] },
        { varaq: BEK, katak: 'AD' + z.qator, qiymat: [[z.izoh + ' | XATO: ' + xm + ' (' + u.fish + ', ' + vaqt + ')']] }
      ], env.googleKey).catch(e2 => console.error('bekor_ozi xato belgisi:', e2.message));
      throw e;
    }
    return { x, sotuvchi, raqam, vaqt, natija: t.natija, ogoh: t.ogoh || [] };
  });
  await jurnalga([r.vaqt, no, 'Sotuv', s(r.x.mid), 'Holati', 'Aktiv', 'Bekor qilindi', u.fish, 'to\'lovsiz, sabab: ' + sabab]);
  await yangila(BY.BEKOR_VARAQLAR);
  tgFon(u.kod, '📄 <b>Shartnoma bekor qilindi</b> (to\'lovsiz)\nShartnoma: <b>' + esc(no) + '</b> — ' + esc(r.x.fish)
    + '\nDo\'kon: <b>' + esc(r.x.dokon) + '</b> · qiymati ' + (r.x.qiymat || 0).toLocaleString('ru-RU').replace(/ /g, ' ') + ' so\'m'
    + '\nTuzgan: ' + esc(r.sotuvchi || '—') + '\nBekor qilgan: <b>' + esc(u.fish) + '</b>'
    + '\nSabab: ' + esc(sabab)
    + '\n\nBu shartnoma bo\'yicha to\'lov bo\'lmagan, shuning uchun xodim o\'zi bekor qildi (01.12.2026 qaroringiz). Do\'kon bo\'shatildi.'
    + (r.ogoh.length ? '\n\n⚠ ' + esc(r.ogoh.join(' ')) : ''));
  return { ok: true, no, raqam: r.raqam, xabar: r.natija };
}

module.exports = { tolovBekorOzi, shartnomaBekorOzi };
module.exports._ichki = { dmyIso, jurnalga };
