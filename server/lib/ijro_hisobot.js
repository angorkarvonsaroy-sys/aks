// AKS TIZIM — 👔 IJRO INTIZOMI KUNLIK HISOBOTI (30.11.2026 DIREKTOR QARORI). lib/vaqt.js chaqiradi.
//   xodimgaKunlik   (17:00) — HAR xodimga o'zining kun yakuni: bajarilmagan ishlarining HAMMASI (qisqartirilmaydi, «va yana N ta» yo'q),
//                             mijoz ismi bilan, nega muhimligi, zinapoyadagi haqiqiy o'rni va keyingi pog'onada nima bo'lishi.
//                             Hammasini bajargan bo'lsa — motivatsiya bloki (ijro %, toza kunlar, xodimlar orasidagi o'rni, yil oxiri taqdiri).
//                             Xabar HAR KUNI ketadi — bajarilmagan ish bo'lmasa ham («kelmay qolish» bo'lmaydi).
//   direktorgaKunlik (17:15) — direktorga BITTA ro'yxat: topshiriq + undiruvchilarning kunlik rejasi birga, eng yomoni birinchi.
//                             Hisobot tilida («yetkazilmagan»), buyruq tilida emas. Har kuni ketadi.
// Eski tartib (shu qaror bilan olib tashlandi): top_kechikdi (har 30 daqiqada muddati o'tgan topshiriq xabari),
//   qadam_kechki (18:00 direktorga undiruv natijasi), top_kechki (20:10 direktorga topshiriq yakuni).
//   ijro_kechki (yozuv: 06r kunlik ijro, 06q qoidabuzarlik, zinapoya) 18:15 dan 16:55 ga ko'chdi — bu hisobotlar undan keyin ishlaydi.
// Ball va pog'ona — 06q_Qoidabuzarlik dan (yagona manba, api/ijro_yoz.js ijroOySon/ijroPog). Bajarilmagan ish — tirik manbadan
//   (10_Topshiriqlar, 06e_Xatlar, qdHisob), chunki 06q ga bitta ish bir marta yoziladi, kun sayin takrorlanmaydi.
'use strict';
const V = require('./varaq');
const J = require('./jurnallar');
const U = require('./undiruv_yordam');
const X = require('./xat_yordam');
const TS = require('./tasdiq');
const tetik = require('./kozgu_tetik');
const { xodimTeng } = require('./xodim');
const { qisqaIsm } = require('./ism');
const koprik = require('../api/koprik');

const TG_MAX = 3900;
const IJRO_BOSH = '2026-10-14', IJRO_BOSH_XODIM = '2026-10-19';
const KUN_NOM = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'];
const ZINA = [1, 3, 5];   // api/qadam.js IJRO_ZINA — pog'onalar (1 ball ogohlantirish · 3 ball yozma tushuntirish · 5 ball intizomiy jazo)

const s = v => String(v == null ? '' : v);
const esc = v => s(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const dmy = iso => iso ? s(iso).slice(0, 10).split('-').reverse().join('.') : '';
const hafta = iso => new Date(iso + 'T12:00:00Z').getUTCDay();
const kunFarq = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000);
const kut = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
// uzun ro'yxat (32 ta mijoz) bitta qatorda o'qilmaydi — n tadan bo'lib yangi qatorga (hammasi chiqadi, qisqartirilmaydi)
const bolib = (A, n) => { const R = []; for (let i = 0; i < A.length; i += n) R.push(A.slice(i, i + n).join(', ')); return R.join('\n      '); };
// oy boshidan bugungacha ish kunlari (yakshanba hisobga olinmaydi) — toza kunlar hamma xodimga shu bir xil o'lchovda sanaladi
function ishKunlari(bugun) { const oy = bugun.slice(0, 7); let k = 0;
  for (let d = 1; d <= Number(bugun.slice(8, 10)); d++) { const iso = oy + '-' + String(d).padStart(2, '0'); if (hafta(iso) !== 0) k++; } return k; }
const Q = () => require('../api/qadam')._ichki;
const IY = () => require('../api/ijro_yoz')._ichki;
const ijroIso = v => typeof v === 'number' ? V.iso(v) : X.xatIso(s(v).slice(0, 10));

// Telegram (ko'prik) — uzun xabar bo'laklab yuboriladi (4096 chegarasi)
function yuboruvchi(kod, opt, jurnal) {
  const xabarlar = [], jim = opt.quruq || opt.tgYoq;
  const bol = m => { if (m.length <= TG_MAX) return [m]; const B = []; let b = '';
    m.split('\n').forEach(q => { if (b && (b + '\n' + q).length > TG_MAX) { B.push(b); b = q; } else b = b ? b + '\n' + q : q; }); if (b) B.push(b); return B; };
  return { xabarlar,
    chat: async (id, kimga, m) => { if (jim) { xabarlar.push({ kimga, matn: m }); return 1; } const B = bol(m);
      for (const b of B) { try { await koprik.chaqir('koprikTgChat', kod, [id, b]); } catch (e) { console.error(jurnal + ' (' + kimga + '):', e.message); return 0; } } return B.length; },
    direktor: async m => { if (jim) { xabarlar.push({ kimga: 'direktor', matn: m }); return 1; } const B = bol(m);
      for (const b of B) await koprik.chaqir('koprikTgYubor', kod, [b]); return B.length; } };
}

// ------------------------------------------------------------------ nega muhim (xodimga tushuntirish — hammasi haqiqiy oqibat)
const NEGA = {
  reja: 'Bugun ishlanmagan mijoz ertaga navbatga qo\'shilib ketadi — qarz esa o\'sha turgan joyida qolmaydi, o\'sib boradi.',
  nazorat: 'Va\'da bergan yoki to\'lov kuni kelgan mijozga qo\'ng\'iroq qilinmasa, u kunni o\'tkazib yuboradi — keyin boshidan ishlash kerak bo\'ladi.',
  otkaz: 'O\'tkazilgan mijoz hisobdan chiqmaydi: ertaga ham, indinga ham navbatda turadi, faqat kuni yo\'qoladi.',
  xat: 'Xat yetkazilmasa, qarzni sud orqali undirish uchun dalil to\'planmaydi — ish shu joyda to\'xtab turadi.',
  top: 'Bu topshiriq bajarilmasa, undan keyingi ishlar ham kutib turadi.',
  boshqa: 'Bu ish bugun hisobga olindi — sababini ilovada yozmasangiz, oy yakunida ball sifatida qoladi.' };

// ------------------------------------------------------------------ zinapoya matni (xodimga — o'z o'rni va keyingi pog'ona)
function zinaMatn(ball) {
  const Z = ZINA;
  if (ball < Z[0]) return '';
  if (ball < Z[1]) return '🟡 <b>Bu oy sizda ' + ball + ' ball.</b> Birinchi pog\'ona — ogohlantirish. Yana <b>' + (Z[1] - ball) + ' ball</b> qo\'shilsa ikkinchi pog\'onaga o\'tasiz: har bir qoidabuzarlik uchun yozma tushuntirish talab qilinadi va direktorga xabar boradi.';
  if (ball < Z[2]) return '🟠 <b>Bu oy sizda ' + ball + ' ball — ikkinchi pog\'ona.</b> Har biriga ilovada yozma tushuntirish yozishingiz shart. Yana <b>' + (Z[2] - ball) + ' ball</b> qo\'shilsa uchinchi pog\'ona bo\'ladi: masala intizomiy jazo uchun direktorga chiqadi — Mehnat kodeksi 181-moddasiga ko\'ra hayfsan yoki o\'rtacha oylik ish haqingizning 30% igacha jarima qo\'llanilishi mumkin.';
  return '🔴 <b>Bu oy sizda ' + ball + ' ball — uchinchi pog\'ona.</b> Masala intizomiy jazo uchun direktorga yuborildi: Mehnat kodeksi 181-moddasi — hayfsan yoki o\'rtacha oylik ish haqining 30% igacha jarima. Tushuntirishlaringizni bugun yozing, direktor qaror qabul qilishdan oldin o\'qiydi.';
}

// ------------------------------------------------------------------ yig'ish: har xodim uchun bajarilmagan ish + ball + ijro
async function yig(kod, opt = {}) {
  const iy = IY(), q = Q(), bugun = V.bugun(), oy = bugun.slice(0, 7);
  if (!opt.quruq) await kut(tetik.varaqlarYangila(['06_Undiruv_jurnali', '06n_Qadam_kun', '10_Topshiriqlar', '06e_Xatlar']).catch(() => {}), 30000);
  const XD = await iy.qdXodimlar();
  const [Lq, KL, Xj, T, Sl] = await Promise.all([
    iy.ijroQatorYangi(iy.IJRO_VARAQ, iy.IJRO_S), iy.ijroQatorYangi('06r_Ijro_kun', q.IJRO_KS),
    J.xatJurnal(), J.topRows(), U.undShartnomalar()]);
  const S = {}; Sl.forEach(x => { S[x.no] = x; });
  const mijoz = no => { const z = S[s(no)]; return z && z.fish ? qisqaIsm(z.fish) : ''; };
  const XO = XD.filter(x => x.huquq.length && x.huquq.indexOf('admin') < 0);
  const UU = XO.filter(x => x.undiruvchi);
  const H = UU.length ? await q.qdHisob(kod, UU.map(x => x.fish), bugun, XD) : {};
  const hozir = TS.topHozirIso();
  const QM = q.QD_MAQSAD;

  const R = [];
  for (const x of XO) {
    const f = x.fish, ish = [];
    // --- undiruvchi: kunlik reja, nazorat, o'tkazilgan
    const h = x.undiruvchi ? H[f] : null;
    let foizBugun = null;
    if (h) {
      const sn = h.son, rj = sn.reja != null ? sn.reja : QM;
      if (sn.bajarildi < rj) ish.push({ tur: 'reja', bosh: 'Kunlik reja', matn: rj + ' mijozdan ' + sn.bajarildi + ' tasi to\'liq ishlangan — <b>' + (rj - sn.bajarildi) + ' mijoz</b> qoldi' + (sn.otkazildi ? ' (' + sn.otkazildi + ' tasi «bugun qila olmayman» deb o\'tkazilgan)' : ''), son: rj - sn.bajarildi });
      if (h.nazorat && h.nazorat.qilinmadi) ish.push({ tur: 'nazorat', bosh: 'Nazorat qo\'ng\'irog\'i', matn: h.nazorat.qilinmadi + ' mijozga qo\'ng\'iroq / SMS qilinmagan:\n      ' + bolib(h.nazorat.qilinmaganlar.map(z => esc(z.no) + (mijoz(z.no) ? ' ' + esc(mijoz(z.no)) : '')), 4), son: h.nazorat.qilinmadi });
      if (h.otkaz.length > 3) ish.push({ tur: 'otkaz', bosh: 'O\'tkazib yuborilgan mijozlar', matn: h.otkaz.length + ' ta:\n      ' + bolib(h.otkaz.map(o => esc(o.no) + (mijoz(o.no) ? ' ' + esc(mijoz(o.no)) : '') + ' — «' + esc(o.sabab) + '»'), 1), son: h.otkaz.length });
    }
    // --- yetkazilmagan xatlar (muhlati o'tganlar)
    const XL = [];
    for (const h2 of Xj.filter(z => z.holati === 'Tayyorlandi' && S[z.no] && xodimTeng(S[z.no].undiruvchi, f) && X.xatIso(z.sana) <= bugun && X.xatIso(z.sana) >= IJRO_BOSH)) {
      const rad = /^Rad\|(\d{2})\.(\d{2})\.(\d{4})/.exec(s(h2.tek));
      const bosh = rad ? rad[3] + '-' + rad[2] + '-' + rad[1] : X.xatIso(h2.sana);
      const ik = q.xatIshKun(bosh, bugun); if (ik < 1) continue;
      XL.push({ no: h2.no, raqam: h2.raqam, nom: q.qdXatNom(h2), ik, muhlat: q.xatMuhlat(bosh) });
    }
    if (XL.length) { XL.sort((a, b) => b.ik - a.ik);
      ish.push({ tur: 'xat', bosh: 'Yetkazilmagan xatlar', son: XL.length,
        qator: XL.map(z => esc(z.raqam) + ' — ' + esc(z.nom) + ' · ' + esc(z.no) + (mijoz(z.no) ? ' ' + esc(mijoz(z.no)) : '') + ' · muhlati ' + dmy(z.muhlat) + ' edi, ' + z.ik + ' ish kuni o\'tdi') }); }
    // --- muddati o'tgan topshiriqlar (HAMMASI, qisqartirilmaydi)
    const bosh0 = x.undiruvchi ? IJRO_BOSH : IJRO_BOSH_XODIM;
    const TL = T.filter(t => xodimTeng(t.kimga, f) && t.holati === 'Jarayonda' && TS.topIso(t.muddat) && TS.topIso(t.muddat) < hozir && TS.topIso(t.muddat) >= bosh0)
      .map(t => ({ t, kun: Math.max(0, kunFarq(TS.topIso(t.muddat).slice(0, 10), bugun)) })).sort((a, b) => b.kun - a.kun);
    // bir xil sarlavhali topshiriqlar GURUHLANADI: sarlavha bir marta, mijozlar ro'yxati to'liq (hech biri qisqartirilmaydi) —
    // aks holda «Shartnoma skanini yuklang» 14 marta takrorlanib, hisobot 18 ming belgiga chiqadi va o'qilmaydi
    if (TL.length) { const Gt = {}; TL.forEach(z => { const k = s(z.t.sarlavha) || '—'; (Gt[k] = Gt[k] || []).push(z); });
      const nom = Object.keys(Gt).sort((a, b) => Gt[b].length - Gt[a].length || Gt[b][0].kun - Gt[a][0].kun);
      const kim = z => (z.t.no ? esc(z.t.no) + (mijoz(z.t.no) ? ' ' + esc(mijoz(z.t.no)) : '') : '');
      ish.push({ tur: 'top', bosh: 'Muddati o\'tgan topshiriqlar', son: TL.length,
        qator: nom.map(k => { const A = Gt[k];
          if (A.length === 1) return '«' + esc(k) + '»' + (kim(A[0]) ? ' · ' + kim(A[0]) : '') + ' · muddat ' + esc(s(A[0].t.muddat).slice(0, 10)) + (A[0].kun ? ', ' + A[0].kun + ' kun o\'tdi' : ', bugun o\'tdi');
          return '«' + esc(k) + '» — <b>' + A.length + ' ta</b>, eng eskisi ' + A[0].kun + ' kun:\n      ' + bolib(A.map(z => kim(z) + ' (' + (z.kun ? z.kun + ' kun' : 'bugun') + ')'), 3); }) }); }
    // --- bugun 06q ga tushgan, yuqorida ko'rinmagan qoidabuzarliklar (yurist bosqichi, tasodifiy tekshiruv va h.k.)
    const bq = Lq.filter(r => xodimTeng(r.Xodim, f) && ijroIso(r.Sana) === bugun && r.Holati !== 'Uzrli');
    const BQ2 = bq.filter(r => ['reja', 'nazorat', 'otkaz', 'xat', 'xat3', 'top'].indexOf(s(r.Tur)) < 0);
    if (BQ2.length) ish.push({ tur: 'boshqa', bosh: 'Bugun hisobga olingan boshqa qoidabuzarliklar', son: BQ2.length,
      qator: BQ2.map(r => esc(s(r.Nomi)) + (r.Shartnoma ? ' · ' + esc(s(r.Shartnoma)) + (r.Mijoz ? ' ' + esc(qisqaIsm(s(r.Mijoz))) : '') : '') + (r.Tafsilot ? ' — ' + esc(s(r.Tafsilot)) : '')) });
    // --- ball, ijro, toza kunlar
    const Sn = iy.ijroOySon(Lq, f, oy);
    const K = KL.filter(r => xodimTeng(r.Xodim, f) && ijroIso(r.Sana).slice(0, 7) === oy)
      .map(r => ({ sana: ijroIso(r.Sana), rT: r.Reja_talab, rB: r.Reja_bajardi, nT: r.Nazorat_talab, nB: r.Nazorat_bajardi, xT: r.Xat_talab, xB: r.Xat_ozkunida, tT: r.Top_talab, tB: r.Top_vaqtida, foiz: r.Foiz }));
    const bugK = K.find(z => z.sana === bugun);
    foizBugun = bugK && bugK.foiz !== '' && bugK.foiz != null ? Number(bugK.foiz) : null;
    const foizOy = K.length ? q.ijroFoiz(q.ijroYig(K), Sn.soxta) : null;
    const qbKun = new Set(Lq.filter(r => xodimTeng(r.Xodim, f) && ijroIso(r.Sana).slice(0, 7) === oy && r.Holati !== 'Uzrli').map(r => ijroIso(r.Sana)));
    const ishKun = ishKunlari(bugun);
    const ballBugun = bq.reduce((a, r) => a + (Number(r.Ball) || 1), 0);
    R.push({ fish: f, ism: x.ism, tg: x.tg, undiruvchi: x.undiruvchi, yurist: x.huquq.indexOf('yurist') >= 0,
      ish, ishSoni: ish.reduce((a, z) => a + (z.son || 1), 0), ball: Sn.ball, ballBugun, soni: Sn.soni, tushuntirishsiz: Sn.tushuntirishsiz,
      pog: q.ijroPog(Sn.ball), foizBugun, foizOy, kunlar: K.length, ishKun, qbKun: qbKun.size, tozaKun: Math.max(0, ishKun - qbKun.size) });
  }
  // --- o'rin: ball kam → toza kun ko'p → oylik ijro yuqori
  const O = R.slice().sort((a, b) => a.ball - b.ball || b.tozaKun - a.tozaKun || (b.foizOy || 0) - (a.foizOy || 0));
  O.forEach((z, i) => { z.orin = i + 1; z.oldi = i ? O[i - 1] : null; });
  return { bugun, hk: hafta(bugun), oy, XD, R, O, QM };
}

// ================================================================== 17:00 — xodimning o'ziga
async function xodimgaKunlik(kod, opt = {}) {
  const D = await yig(kod, opt);
  const Y = yuboruvchi(kod, opt, 'ijroXodim');
  let yuborildi = 0, toza = 0, kamchi = 0;
  const sarlavha = '— ' + dmy(D.bugun) + ', ' + KUN_NOM[D.hk] + ', ish kuni yakuni';
  for (const z of D.R) {
    const M = [];
    if (z.ish.length) {
      kamchi++;
      M.push('🔔 <b>Bugungi ish yakuni</b> ' + sarlavha);
      M.push('');
      M.push('Bugun <b>' + z.ishSoni + ' ta ish</b> bajarilmagan holda qoldi. Har biri bo\'yicha:');
      let n = 0;
      for (const w of z.ish) {
        if (w.qator) for (const q2 of w.qator) { n++; M.push(''); M.push('<b>' + n + '. ' + w.bosh + '</b> — ' + q2); M.push('   <i>' + NEGA[w.tur] + '</i>'); }
        else { n++; M.push(''); M.push('<b>' + n + '. ' + w.bosh + '</b> — ' + w.matn); M.push('   <i>' + NEGA[w.tur] + '</i>'); }
      }
      M.push('');
      M.push('Bu ro\'yxat bugun soat 17:15 da direktorga ham boradi — hisobotda sizning ismingiz bilan turadi.');
      const zm = zinaMatn(z.ball); if (zm) { M.push(''); M.push(zm); }
      if (z.tushuntirishsiz) M.push('Hali ' + z.tushuntirishsiz + ' tasiga sababini yozmagansiz: ilovada «📒 Ijro intizomi» — sabab uzrli bo\'lsa ball hisobdan chiqadi.');
      M.push('');
      M.push('Xodimlar orasida hozir <b>' + z.orin + '-o\'rinda</b> turasiz (' + D.R.length + ' xodim ichida).');
    } else {
      toza++;
      M.push('🟢 <b>Bugungi ish yakuni</b> ' + sarlavha);
      M.push('');
      M.push('<b>Bugun bajarilmagan ish yo\'q.</b> Muddati o\'tgan topshiriq ham, yetkazilmagan xat ham yo\'q.' + (z.foizBugun != null ? ' Bugungi ijro — <b>' + z.foizBugun + '%</b>.' : ''));
      M.push('');
      M.push('Bu oy: <b>' + z.tozaKun + ' kun</b> bitta ham qoidabuzarliksiz (' + z.ishKun + ' ish kunidan)' + (z.foizOy != null ? ' · oylik ijro <b>' + z.foizOy + '%</b>' : '') + ' · <b>' + z.ball + ' ball</b>.');
      M.push('Xodimlar orasida: <b>' + z.orin + '-o\'rin</b> (' + D.R.length + ' xodim ichida).'
        + (z.oldi ? ' Oldingizda — ' + esc(qisqaIsm(z.oldi.fish)) + ': ' + z.oldi.ball + ' ball, ' + z.oldi.tozaKun + ' toza kun.' : ' Hozir birinchi o\'rindasiz — ushlab turing.'));
      M.push('');
      M.push('Yil oxirida ijro intizomi bo\'yicha eng yaxshi natija ko\'rsatgan xodimlar taqdirlanadi. Hisob oy sayin emas, yil bo\'yi yuritiladi.');
    }
    if (!z.tg) continue;
    const n = await Y.chat(z.tg, z.fish, M.join('\n')); if (n) yuborildi++;
  }
  if (opt.quruq) return { quruq: true, xodim: D.R.length, toza, kamchi, xabarlar: Y.xabarlar };
  return { xodim: D.R.length, yuborildi, toza, kamchi };
}

// ================================================================== 17:15 — direktorga bitta ro'yxat
async function direktorgaKunlik(kod, opt = {}) {
  const D = await yig(kod, opt);
  const BEL = z => z.ish.length ? (z.pog >= 2 || z.ballBugun >= 3 ? '🔴' : '🟡') : (z.ball ? '🟡' : '🟢');   // bugun toza, lekin oyda balli bo'lsa — yashil emas
  const L = D.R.slice().sort((a, b) => b.ballBugun - a.ballBugun || b.ball - a.ball || b.ishSoni - a.ishSoni || a.fish.localeCompare(b.fish));
  const jamiIsh = D.R.reduce((a, z) => a + z.ishSoni, 0), jamiBall = D.R.reduce((a, z) => a + z.ballBugun, 0);
  const kamchi = D.R.filter(z => z.ish.length).length;
  const M = ['👔 <b>Ijro intizomi — ' + dmy(D.bugun) + ', ' + KUN_NOM[D.hk] + '</b>',
    'Xodim ' + D.R.length + ' ta · bajarilmagan ish <b>' + jamiIsh + '</b> ta · bugun yangi ball <b>' + jamiBall + '</b> · hammasini bajargan ' + (D.R.length - kamchi) + ' xodim', '',
    '<b>Bir qarashda:</b>', L.map(z => BEL(z) + ' ' + esc(qisqaIsm(z.fish)) + ' — ' + (z.ish.length ? z.ishSoni + ' ta ish' : 'toza') + (z.ball ? ', ' + z.ball + ' ball' : '')).join(' · '), '',
    '<b>Batafsil:</b>', ''];
  let n = 0;
  for (const z of L) {
    n++;
    const bosh = BEL(z) + ' <b>' + n + '. ' + esc(z.fish) + '</b> — ' + (z.undiruvchi ? 'undiruvchi' : z.yurist ? 'yurist' : 'xodim')
      + ' · bu oy ' + z.ball + ' ball' + (z.pog ? ' (' + z.pog + '-pog\'ona)' : '') + (z.foizBugun != null ? ' · bugungi ijro ' + z.foizBugun + '%' : '');
    M.push(bosh);
    if (!z.ish.length) { M.push('   Bajarilmagan ish yo\'q. Bu oy ' + z.tozaKun + ' / ' + z.ishKun + ' kun toza.'); M.push(''); continue; }
    for (const w of z.ish) {
      if (w.qator) { M.push('   <b>' + w.bosh + ' — ' + w.son + ' ta:</b>'); w.qator.forEach(q2 => M.push('      • ' + q2)); }
      else M.push('   <b>' + w.bosh + ':</b> ' + w.matn + (/[.»]$/.test(w.matn) ? '' : '.'));
    }
    if (z.tushuntirishsiz) M.push('   Sababi yozilmagan: ' + z.tushuntirishsiz + ' ta.');
    M.push('');
  }
  M.push('Har xodimga o\'z ro\'yxati soat 17:00 da yuborildi — bajarilmagani, nega muhimligi va pog\'onasi bilan.');
  const t = M.join('\n').replace(/\n+$/, '');
  const Y = yuboruvchi(kod, opt, 'ijroDirektor');
  const b = await Y.direktor(t);
  if (opt.quruq) return { quruq: true, xodim: D.R.length, kamchi, jamiIsh, jamiBall, belgi: t.length, xabarlar: Y.xabarlar };
  return { xodim: D.R.length, kamchi, jamiIsh, jamiBall, belgi: t.length, bolak: b };
}

module.exports = { xodimgaKunlik, direktorgaKunlik, yig, zinaMatn, NEGA };
