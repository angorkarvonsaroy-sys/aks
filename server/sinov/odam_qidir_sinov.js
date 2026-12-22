// AKS TIZIM — sinov: 🔍 umumiy qidiruv (api/odam_qidir.js, lib/odam_mos.js) va bron telefoni (api/sotuv.js).
// Tarmoqsiz, bazasiz. Hamma ism va raqam TO'QIMA. Haqiqiy modullar yuklanadi, faqat baza, Redis va sessiya soxta.
// Ishga tushirish: node sinov/odam_qidir_sinov.js
'use strict';
const Module = require('module');
const asl = Module._load;
const soxta = () => new Proxy(function () {}, { get: (t, k) => k === 'then' ? undefined : soxta(), apply: () => soxta(), construct: () => soxta() });
const redis = { get: async k => k === 'korinish_yondi' ? '1' : null, set: async () => 'OK' };   // ko'rinish qoidalari YOQILGAN — jonli tizimdagidek
let VAR = {}, U = null;
Module._load = function (nom) {
  if (/(^|\/)db$/.test(nom)) return { redis, pool: soxta(), q: async () => ({ rows: [] }) };
  if (/(^|\/)varaq$/.test(nom)) { const Q = asl.call(this, require.resolve('../lib/qiymat'), module);
    return Object.assign({}, Q, { bugun: () => '2026-12-22', dokonMi: z => z && z.n >= 2 && String((z.x || [])[0] || '').trim() !== '',
      qatorlar: async v => (VAR[v] || []).map((x, i) => ({ n: i + 2, x, r: x.map(c => c == null ? '' : String(c)) })) }); }
  try { return asl.apply(this, arguments); } catch (e) { if (e.code === 'MODULE_NOT_FOUND' && !/^[./]/.test(nom)) return soxta(); throw e; }
};
const S = require('../api/sessiya');
S.ruxsat = async (k, kerak) => { if (!U) throw new S.Xato('Sessiya tugagan'); if (kerak && !(U.admin || U.huquq.includes(kerak))) throw new S.Xato('Bu bo\'limga ruxsatingiz yo\'q.'); return U; };
const xodim = (huquq, fish = 'Sinov Xodim') => ({ fish, huquq: huquq.split(','), admin: huquq === 'admin' });

const M = require('../lib/odam_mos');
const { odamQidir } = require('../api/odam_qidir');
const { sotuvKarta } = require('../api/sotuv');
const { mijozQidir } = require('../api/mijoz');
const { bronIsmTaklif } = require('../api/bron_ism');

let xato = 0, jami = 0;
const tek = (nom, shart) => { jami++; if (!shart) xato++; console.log('  ' + (shart ? '✅' : '❌') + ' ' + nom); };
const qator = (n, o) => { const a = Array(n).fill(''); Object.keys(o).forEach(k => { a[k] = o[k]; }); return a; };

// ---------------------------------------------------------------- to'qima ma'lumot
const SOT = 'Дўкон сотиб олиш масаласида';
VAR = {
  '01b_Tashrif_jurnali': [
    qator(17, { 0: 'T1', 1: '19.12.2026', 2: 'Lola Xoshimqulov', 3: '901112233', 6: SOT, 7: 'eri: 97 765 43 21', 8: 'Sotuvchi Bir' }),
    qator(17, { 0: 'T2', 1: '03.10.2026', 2: 'Lola Xoshimqulov', 3: '90 111 22 33', 6: SOT, 8: 'Sotuvchi Bir', 16: 'Telefon' }),
    qator(17, { 0: 'T3', 1: '02.12.2026', 2: 'Норбоев Санжар', 3: '+998 93-222-33-44', 6: SOT, 8: 'Sotuvchi Ikki' }),
    qator(17, { 0: 'T4', 1: '05.12.2026', 2: 'Abdurahmon Eshmatov', 3: '945556677', 6: SOT, 8: 'Sotuvchi Ikki' }),
  ],
  '01d_Bronlar': [
    ['BR-2026/0001', 'F-9-1', 'HOSHIMQULOVA LOLA', '998901112233', '2026-12-19', '2026-12-22', 'Faol', 0, '', '2-raqami 88 123-45-67, narxi 200 000 000', 'Sotuvchi Bir', '', ''],
    ['BR-2026/0002', 'F-9-2', 'Toshmatov Bekzod', '', '2026-11-01', '2026-11-04', 'Faol', 0, '', 'tel 33 444 55 66', 'Sotuvchi Ikki', '', ''],
    ['BR-2026/0003', 'F-9-3', 'Qodirova Zuhra', '99 888 77 66', '2026-10-01', '2026-10-04', 'Bekor', 0, '', '', 'Sotuvchi Bir', '', 'fikridan qaytdi'],
  ],
  '01f_Takliflar': [['TK-1', '2026-12-10', 'F-9-5', 'Raximov Otabek', '915554433', 20, 0, 0, 0, '', 'Sotuvchi Bir', '']],
  '02_Mijozlar': [
    qator(25, { 0: '501', 2: 'Норбоев Санжар Алиевич', 4: '93 222 33 44', 5: '94 000 11 22', 6: 'AB 1234567' }),
    qator(25, { 0: '502', 2: 'KARIMOVA DILDORA', 4: '97 333 22 11' }),
    qator(25, { 0: '503', 2: 'Yashirinov Passiv', 4: '97 999 88 77' }),
    qator(25, { 0: '504', 2: 'Shartnomasiz Mijoz', 4: '91 100 20 30' }),
  ],
  '03_Sotuv_shartnomalar': [
    qator(33, { 0: '27/901', 4: '501', 5: 'A-9-1', 13: 'Aktiv', 17: 'Undiruvchi Bir' }),
    qator(33, { 0: '27/902', 4: '502', 5: 'A-9-2', 13: 'Aktiv', 17: 'Undiruvchi Ikki' }),
    qator(33, { 0: '27/903', 4: '503', 5: 'A-9-3', 13: 'Passiv', 17: 'Undiruvchi Ikki' }),
  ],
  '01_Dokonlar': ['F-9-1', 'F-9-2'].map((id, i) => qator(30, { 0: id, 2: 'F', 3: 9, 4: i + 1, 5: 30, 6: 10530000, 7: 'Тугалланган' })),
};
const top = async (q, u) => { U = u; return (await odamQidir(['K', q])).royxat; };
const joy = (o, tur) => (o ? o.joylar : []).find(j => j.tur === tur);
const matn = R => JSON.stringify(R);
const DIR = xodim('admin', 'Direktor');

(async () => {
  console.log('1) Ism solishtirish');
  const mos = (a, b) => M.ismMos(M.sozlar(a), M.sozlar(b));
  tek('teskari tartib va -ova/-ov: «Hoshimqulova Lola» = «Lola Xoshimqulov»', mos('Hoshimqulova Lola', 'Lola Xoshimqulov') > M.TAXMIN);
  tek('kirill = lotin: «Ҳошимқулова» = «HOSHIMQULOVA»', mos('Ҳошимқулова Лола', 'HOSHIMQULOVA LOLA') > M.TAXMIN);
  tek('faqat ism, faqat familiya, chala yozilgan so\'z', mos('lola', 'HOSHIMQULOVA LOLA') > 5 && mos('hoshim', 'HOSHIMQULOVA LOLA') > 5);
  tek('otasining ismi ortiqcha yozilsa ham topadi', mos('Hoshimqulova Lola Akramovna', 'Lola Hoshimqulova') > 0);
  tek('bitta-ikkita harf farqi — taxminiy', mos('Hoshimkulova', 'Hoshimqulova') > 5 && mos('Hashimqulova', 'Hoshimqulova') > 0 && mos('Hashimqulova', 'Hoshimqulova') <= M.TAXMIN);
  tek('qo\'shib yozilgan ism: «Abdu Rahmon» = «Abdurahmon»', mos('Abdu Rahmon', 'Abdurahmon Eshmatov') > 0);
  tek('boshqa odam mos kelmaydi', !mos('Karimova Lola', 'Hoshimqulova Lola') && !mos('Zafar', 'Jafar') && !mos('Olim', 'Salim'));
  console.log('2) Telefon ajratish');
  const teng = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  tek('har xil yozilishi bitta raqam', ['998901112233', '+998 90 111 22 33', '90-111-22-33', '(90) 111 22 33', '901112233'].every(t => teng(M.raqamlar(t), ['901112233'])));
  tek('izohdan raqam olinadi, pul summasi va sana olinmaydi', teng(M.raqamlar('2-raqami 88 123-45-67, narxi 200 000 000, 100000000, 20.12.2026'), ['881234567']));

  console.log('3) Direktor: hamma joydan');
  let R = await top('Hoshimqulova Lola', DIR);
  tek('bitta odam, ikki joy (bron va Ташриф) birlashdi', R.length === 1 && joy(R[0], 'bron') && joy(R[0], 'tashrif'));
  tek('bron: do\'kon, muddat, holat', joy(R[0], 'bron').dokon === 'F-9-1' && joy(R[0], 'bron').tugash === '2026-12-22' && joy(R[0], 'bron').holati === 'Faol');
  tek('Ташриф: eng oxirgi sana va soni', joy(R[0], 'tashrif').sana === '2026-12-19' && joy(R[0], 'tashrif').soni === 2);
  tek('telefonlar: asosiy, bron izohidagi va Ташриф izohidagi', teng(R[0].tellar.slice().sort(), ['881234567', '901112233', '977654321']));
  for (const q of ['Lola Hoshimqulova', 'ҲОШИМҚУЛОВА', 'xoshimkulov', 'лола хошимқулова', 'hoshimq', 'Hoshimqulova Lola Akramovna', '90 111 22 33', '+998901112233', '1122', '99890111', '88 123 45', 'f-9-1', 'Lola 2233'])
    tek('«' + q + '» → topildi', (await top(q, DIR)).some(o => o.fish === 'HOSHIMQULOVA LOLA'));
  R = await top('Hashimqulova', DIR); tek('harf farqi bilan — topildi va «taxminiy» belgisi bor', R.length === 1 && R[0].taxmin === true);
  R = await top('Toshmatov', DIR); tek('muddati o\'tgan bron, raqami faqat izohda', R.length === 1 && teng(R[0].tellar, ['334445566']) && joy(R[0], 'bron').holati === 'Muddati o\'tdi');
  R = await top('334445566', DIR); tek('izohdagi raqam bo\'yicha ham topadi', R.length === 1 && R[0].fish === 'Toshmatov Bekzod');
  R = await top('Qodirova', DIR); tek('bekor qilingan bron — holati bilan', R.length === 1 && joy(R[0], 'bron').holati === 'Bekor' && joy(R[0], 'bron').ochiq === false);
  R = await top('Sanjar Norboyev', DIR); tek('mijoz va Ташриф birlashdi, ID va shartnoma bilan', R.length === 1 && joy(R[0], 'mijoz').id === '501' && joy(R[0], 'mijoz').shartnomalar[0] === '27/901' && joy(R[0], 'tashrif'));
  tek('mijozning ikkinchi telefoni bo\'yicha', (await top('940001122', DIR))[0].fish.startsWith('Норбоев'));
  tek('shartnoma raqami, do\'kon, pasport, ID — avvalgidek', (await top('27/902', DIR)).length === 1 && (await top('A-9-2', DIR)).length === 1 && (await top('AB1234567', DIR)).length === 1 && (await top('502', DIR)).length === 1);
  tek('taklif (PDF) berilgan odam', !!joy((await top('Otabek Rahimov', DIR))[0], 'taklif'));
  tek('topilmasa — bo\'sh; 1 harf — qidirilmaydi', (await top('Zzzzzz', DIR)).length === 0 && (await top('H', DIR)).length === 0);
  U = DIR; for (const q of ['', null, undefined, '***', '((', '\\', '%', '+998', '-', 'a'.repeat(5000)]) await odamQidir(['K', q]);
  tek('g\'alati yozuvlarda xato chiqmaydi', true);

  console.log('4) Ruxsatlar');
  R = await top('Hoshimqulova', xodim('tashrif', 'Sotuvchi Bir')); tek('bronni o\'zi qo\'ygan sotuvchi: telefoni ko\'rinadi', R.length === 1 && R[0].tellar.includes('881234567'));
  R = await top('Toshmatov', xodim('tashrif', 'Sotuvchi Bir')); tek('BOSHQA sotuvchining broni: ismi bor, telefoni yo\'q, belgisi bor', R.length === 1 && !R[0].tellar.length && R[0].telYopiq === true && joy(R[0], 'bron').kim === 'Sotuvchi Ikki' && !/3344|4455/.test(matn(R)));
  R = await top('334445566', xodim('tashrif', 'Sotuvchi Bir')); tek('yopiq raqam bo\'yicha qidirib ham bilib bo\'lmaydi', R.length === 0);
  R = await top('Norboyev', xodim('tashrif', 'Sotuvchi Bir')); tek('faqat «tashrif»: mijozlar bazasi chiqmaydi', R.length === 1 && !joy(R[0], 'mijoz') && !/27\/901|1234567|940001122/.test(matn(R)));
  R = await top('Karimova', xodim('tashrif')); tek('faqat «tashrif»: bazadagi mijoz topilmaydi', R.length === 0);
  R = await top('Hoshimqulova', xodim('xarita')); tek('faqat «xarita»: bron ismi bor, raqam va Ташриф yo\'q', R.length === 1 && !R[0].tellar.length && R[0].telYopiq && !joy(R[0], 'tashrif') && !/1112233|1234567/.test(matn(R)));
  R = await top('Hoshimqulova', xodim('xarita_moliya')); tek('«xarita_moliya»: bron raqami bor (xaritadagidek)', R[0].tellar.includes('901112233') && !joy(R[0], 'tashrif'));
  R = await top('Hoshimqulova', xodim('shartnoma')); tek('«shartnoma»: bron va Ташриф, lekin Ташриф izohidagi raqamsiz', joy(R[0], 'bron') && joy(R[0], 'tashrif') && !R[0].tellar.includes('977654321'));
  R = await top('Raximov', xodim('shartnoma')); tek('«shartnoma»: takliflar chiqmaydi', R.length === 0);
  R = await top('Yashirinov', xodim('shartnoma')); tek('Passiv shartnomali mijoz oddiy xodimga ko\'rinmaydi', R.length === 0);
  tek('Passiv shartnomali mijoz direktorga ko\'rinadi', (await top('Yashirinov', DIR)).length === 1);
  const UB = xodim('undiruv', 'Undiruvchi Bir');
  R = await top('Norboyev', UB); tek('undiruvchi: o\'z mijozini ko\'radi, bron va Ташрифsiz', R.length === 1 && R[0].joylar.length === 1 && joy(R[0], 'mijoz'));
  tek('undiruvchi: boshqaning mijozi, shartnomasiz mijoz, bron — yo\'q', !(await top('Karimova', UB)).length && !(await top('Shartnomasiz', UB)).length && !(await top('Hoshimqulova', UB)).length && !(await top('901112233', UB)).length && !(await top('97 333', UB)).length);
  for (const h of ['taminot', 'devon']) { let e = null; try { await top('Lola', xodim(h)); } catch (x) { e = x; } tek('«' + h + '»: qidiruvga ruxsat yo\'q', e instanceof S.Xato); }
  { let e = null; try { await top('Lola', null); } catch (x) { e = x; } tek('sessiyasiz — rad', e instanceof S.Xato); }
  // umumiy qoida: har xil huquqda umumiy qidiruv mijozQidir dan ortiq mijoz ko'rsatmaydi
  for (const h of ['shartnoma', 'undiruv', 'hujjat', 'tolov', 'xat', 'yurist', 'undiruv,tolov', 'shartnoma,tashrif']) {
    const u = xodim(h, 'Undiruvchi Bir'), a = new Set(), b = new Set();
    for (const q of ['Норбоев', 'Karimova', 'Yashirinov', 'Shartnomasiz']) { (await top(q, u)).forEach(o => o.joylar.filter(j => j.tur === 'mijoz').forEach(j => a.add(j.id))); (await mijozQidir(['K', q])).royxat.forEach(m => b.add(m.id)); }
    tek('«' + h + '»: ko\'rinadigan mijozlar «Mijozlar» bo\'limidagi bilan bir xil (' + [...a].join(',') + ')', teng([...a].sort(), [...b].sort()));
  }

  console.log('5) Do\'kon kartasi: bron telefoni');
  const karta = async (id, u) => { U = u; return (await sotuvKarta(['K', id])).d.bron; };
  let b = await karta('F-9-1', DIR); tek('direktor: ikkala raqam', teng(b.tellar, ['901112233', '881234567']) && b.tel === '998901112233');
  b = await karta('F-9-1', xodim('tashrif', 'Sotuvchi Bir')); tek('o\'z broni: raqam bor', b.tellar.length === 2);
  b = await karta('F-9-1', xodim('tashrif', 'Sotuvchi Ikki')); tek('boshqaning broni: ismi bor, raqam va izoh umuman yuborilmaydi', b.fish === 'HOSHIMQULOVA LOLA' && b.telYopiq && !/1112233|123-45-67/.test(matn(b)));
  b = await karta('F-9-1', xodim('xarita')); tek('faqat «xarita»: raqam yuborilmaydi', b.telYopiq && !b.tel && !b.izoh);
  b = await karta('F-9-1', xodim('shartnoma')); tek('«shartnoma»: raqam bor (shartnomaga o\'tadi)', b.tel === '998901112233');
  b = await karta('F-9-2', DIR); tek('broni tugagan do\'konda bron ko\'rinmaydi (avvalgidek)', !b);

  console.log('6) Eski qidiruvlar o\'zgarmadi');
  U = DIR; let q1 = await mijozQidir(['K', 'karimova']); tek('mijozQidir: ism', q1.jami === 1 && teng(q1.royxat[0], { id: '502', fish: 'KARIMOVA DILDORA', tel: '97 333 22 11', pasport: '', shartnomalar: ['27/902'], dokonlar: ['A-9-2'] }));
  q1 = await mijozQidir(['K', '*']); tek('mijozQidir: «*» ro\'yxati', q1.royxatRejim === true && q1.jami === 4 && q1.royxat[0].id === '504');
  U = xodim('tashrif'); q1 = await bronIsmTaklif(['K', 'xoshim']); tek('bron oynasidagi ism tavsiyasi', q1.royxat.length === 1 && q1.royxat[0].tel === '901112233');

  console.log('\n' + (jami - xato) + ' / ' + jami + ' o\'tdi'); process.exit(xato ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
