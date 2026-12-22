// AKS TIZIM — 🔍 UMUMIY QIDIRUV (22.12.2026, direktor so'rovi: «Har qanday ism, familiya, raqamni topadigan joy bo'lish kerak»).
// Bitta katak — hamma yozilgan joy: 🔒 bronlar (01d), 🚶 Ташрифлар (01b), 📄 takliflar (01f), 👤 mijozlar bazasi (02, 03, 04).
// Sabab: bron qilgan, lekin hali shartnomasi yo'q odam «Mijozlar» da yo'q edi, Ташрифлар ro'yxati esa faqat tanlangan kunni ko'rsatadi.
// Solishtirish qoidalari — lib/odam_mos.js (so'z tartibi, -ov/-ova, kirill/lotin, telefon formati). Faqat o'qiydi, hech narsa yozmaydi.
//
// RUXSAT — bugungi ekranlardagi bilan bir xil, bu yerda hech kimga yangi narsa ochilmaydi:
//   Ташрифлар — «tashrif» yoki «shartnoma» huquqi (tashrif izohi — faqat «tashrif»); takliflar — «tashrif»;
//   bron: ismi — do'kon kartasini ocha oladigan xodim, telefoni — sotuv.js bronTelBormi; mijozlar — mijozQidir qoidasi (mijoz.js).
'use strict';
const S = require('./sessiya');
const V = require('../lib/varaq');
const M = require('../lib/odam_mos');
const MJ = require('./mijoz')._ichki;
const ST = require('./sotuv')._ichki;

const ENG_KOP = 20;          // ekranga chiqadigan odamlar soni
const TAXMIN_KOP = 5;        // aynan mos kelganlar bor bo'lsa — harf farqi bilan topilganlardan ko'pi bilan shuncha
const s = v => (v == null ? '' : String(v));
const toza = v => s(v).replace(/\s+/g, ' ').trim();
const isoOl = v => { const m = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(s(v).trim()); return m ? m[3] + '-' + m[2] + '-' + m[1] : ''; };
// «Telefon» ustuni: odatdagi 9 xonali raqam(lar); topilmasa (chet el raqami va h.k.) — yozilgan raqamning o'zi
const telUstun = v => { const L = M.raqamlar(v); if (L.length) return L; const d = s(v).replace(/\D/g, ''); return d.length >= 6 ? [d] : []; };
const birga = (...L) => [...new Set([].concat(...L))];

// yozilgan matn → yozuvga ball beradigan funksiya: (ism, telefonlar, do'kon) => 0..10
function baholovchi(q) {
  const raqam = q.replace(/\D/g, ''), dokonQ = M.lat(q).replace(/\s/g, '');
  if (M.telmi(q)) return (ism, tellar) => M.telMos(tellar, raqam) ? 10 : 0;
  const dokonmi = /\d/.test(q) && /^[a-z]+\d*-\d/.test(dokonQ);
  // ism va raqam birga («Aliyev 9012»): raqamli bo'laklar telefonga, qolgani ismga
  const Q = M.sozlar(q), ismQ = Q.filter(z => !/^\d+$/.test(z.w)), qism = Q.filter(z => /^\d+$/.test(z.w)).map(z => z.w).join('');
  return (ism, tellar, dokon) => {
    if (dokonmi) return dokon && M.lat(dokon).replace(/\s/g, '') === dokonQ ? 10 : 0;
    const b = M.ismMos(ismQ, M.sozlar(ism));
    if (!b || !qism) return b;
    return qism.length >= 3 && M.telMos(tellar, qism) ? b : 0;
  };
}

async function odamQidir([kodSes, q0]) {
  const u = await S.ruxsat(kodSes);
  const bor = h => !!(u.admin || (u.huquq || []).includes(h));
  const kor = { tashrif: bor('tashrif') || bor('shartnoma'), taklif: bor('tashrif'), bron: ST.dokonKartaBormi(u), mijoz: MJ.mjBor(u) };
  if (!kor.tashrif && !kor.bron && !kor.mijoz) throw new S.Xato('Qidiruvga ruxsatingiz yo\'q.');
  const q = toza(q0).slice(0, 80);
  if (q.replace(/[^\p{L}\d]/gu, '').length < 2) return { q, royxat: [], jami: 0 };
  const ball = baholovchi(q), T = [];   // topilgan yozuvlar: { ball, fish, tellar, joy, sana }

  if (kor.bron) (await ST.bronRoyxat(V.bugun())).forEach(b => {
    const telBor = ST.bronTelBormi(u, b), tellar = telBor ? birga(telUstun(b.tel), M.raqamlar(b.izoh)) : [];
    const n = ball(b.fish, tellar, b.dokon); if (!n) return;
    const ochiq = b.holati === 'Faol' || b.holati === 'Muddati o\'tdi';
    T.push({ ball: n, fish: toza(b.fish), tellar, sana: b.sana, telYopiq: !telBor && !!(toza(b.tel) || M.raqamlar(b.izoh).length),
      joy: { tur: 'bron', dokon: b.dokon, sana: b.sana, tugash: b.tugash, holati: b.holati, ochiq, kim: b.kim } });
  });

  if (kor.tashrif) (await V.qatorlar('01b_Tashrif_jurnali')).forEach(({ r }) => {
    if (!s(r[0]).trim()) return;
    const tellar = birga(telUstun(r[3]), kor.taklif ? M.raqamlar(r[7]) : []);
    const n = ball(r[2], tellar); if (!n) return;
    const sana = isoOl(r[1]);
    T.push({ ball: n, fish: toza(r[2]), tellar, sana,
      joy: { tur: 'tashrif', sana, soni: 1, telefonda: s(r[16]).trim() === 'Telefon', maqsad: toza(r[6]).replace(' масаласида', ''), kim: toza(r[8]) } });
  });

  if (kor.taklif) (await ST.taklifRoyxat()).forEach(t => {
    const tellar = birga(telUstun(t.tel), M.raqamlar(t.izoh)), n = ball(t.fish, tellar); if (!n) return;
    T.push({ ball: n, fish: toza(t.fish), tellar, sana: t.sana, joy: { tur: 'taklif', sana: t.sana, dokon: t.dokon, kim: t.kim } });
  });

  if (kor.mijoz) {
    const aynan = MJ.mijozMos(q);   // ID, pasport, shartnoma raqami, do'kon — «Mijozlar» bo'limidagi qidiruv nimani topsa, bu ham topadi
    (await MJ.koringanMijozlar(u)).forEach(z => {
      const tellar = birga(telUstun(z.r[4]), telUstun(z.r[5]));
      const n = Math.max(ball(z.r[2], tellar), aynan(z) ? 7 : 0); if (!n) return;
      T.push({ ball: n, fish: toza(z.r[2]), tellar, sana: '',
        joy: { tur: 'mijoz', id: z.id, shartnomalar: z.sh.map(MJ.shNomi), dokonlar: birga(z.sh.map(x => toza(x.dokon)).filter(Boolean)) } });
    });
  }

  const O = odamlar(T);
  const aniq = O.filter(o => o.ball > M.TAXMIN), taxmin = O.filter(o => o.ball <= M.TAXMIN);
  const R = aniq.concat(aniq.length ? taxmin.slice(0, TAXMIN_KOP) : taxmin);
  return { q, jami: R.length, royxat: R.slice(0, ENG_KOP).map(o => ({ fish: o.fish, tellar: o.tellar, telYopiq: o.telYopiq && !o.tellar.length, taxmin: o.ball <= M.TAXMIN, joylar: o.joylar })) };
}

// Bitta odamning yozuvlarini birlashtirish: telefoni bir xil VA ismi mos (bitta telefondan foydalanadigan qarindoshlar qo'shilib ketmaydi)
const TARTIB = { mijoz: 0, bron: 1, tashrif: 2, taklif: 3 };
function odamlar(T) {
  const O = [];
  T.sort((a, b) => TARTIB[a.joy.tur] - TARTIB[b.joy.tur] || (a.sana < b.sana ? 1 : a.sana > b.sana ? -1 : 0)).forEach(t => {
    const C = M.sozlar(t.fish);
    let o = O.find(x => x.tellar.some(n => t.tellar.includes(n)) && (M.ismMos(C, x.C) || M.ismMos(x.C, C)));
    if (!o) { o = { fish: t.fish, C, tellar: [], joylar: [], ball: 0, sana: '', telYopiq: false }; O.push(o); }
    o.tellar = birga(o.tellar, t.tellar); o.ball = Math.max(o.ball, t.ball); o.telYopiq = o.telYopiq || !!t.telYopiq;
    if (t.sana > o.sana) o.sana = t.sana;
    // bir necha tashrif — bitta satr: eng oxirgisi va soni
    const oldingi = t.joy.tur === 'tashrif' && o.joylar.find(j => j.tur === 'tashrif');
    if (oldingi) oldingi.soni++; else o.joylar.push(t.joy);
  });
  return O.sort((a, b) => b.ball - a.ball || (b.sana > a.sana ? 1 : b.sana < a.sana ? -1 : 0));
}

module.exports = { odamQidir, _ichki: { odamlar, baholovchi } };
