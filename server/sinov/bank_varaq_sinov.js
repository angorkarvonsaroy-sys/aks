// AKS TIZIM — sinov: 🏦 bankka to'lov varag'i (api/bank_varaq.js, lib/bank_varaq.js). Tarmoqsiz, bazasiz, Chromium'siz. Ism va raqamlar TO'QIMA.
// Ishga tushirish: node sinov/bank_varaq_sinov.js
'use strict';
const Module = require('module');
const asl = Module._load;
const soxta = () => new Proxy(function () {}, { get: (t, k) => k === 'then' ? undefined : soxta(), apply: () => soxta(), construct: () => soxta() });
let VAR = {}, U = null, HTML = '';
Module._load = function (nom) {
  if (/(^|\/)db$/.test(nom)) return { redis: { get: async k => k === 'korinish_yondi' ? '1' : null }, pool: soxta(), q: async () => ({ rows: [] }) };
  if (/(^|\/)pdf$/.test(nom)) return { bor: async () => true, yasa: async h => { HTML = h; return Buffer.from('%PDF-soxta'); } };
  if (/(^|\/)google$/.test(nom)) return new Proxy({}, { get: (t, k) => k === 'RuxsatYoq' ? class extends Error {} : () => { throw new Error('jadvalga murojaat bo\'lmasligi kerak: ' + String(k)); } });
  if (/(^|\/)varaq$/.test(nom)) { const Q = asl.call(this, require.resolve('../lib/qiymat'), module);
    return Object.assign({}, Q, { bugun: () => '2026-12-22', qatorlar: async v => (VAR[v] || []).map((x, i) => ({ n: i + 2, x, r: x.map(c => c == null ? '' : String(c)) })) }); }
  try { return asl.apply(this, arguments); } catch (e) { if (e.code === 'MODULE_NOT_FOUND' && !/^[./]/.test(nom)) return soxta(); throw e; }
};
const S = require('../api/sessiya');
S.ruxsat = async (k, kerak) => { if (kerak && !(U.admin || U.huquq.includes(kerak))) throw new S.Xato('Bu bo\'limga ruxsatingiz yo\'q.'); return U; };
const { bankVaraq } = require('../api/bank_varaq');
const { tolovMaqsad } = require('../api/kassa');
const M = require('../lib/kb_hujjat').KB_MCHJ;

let xato = 0, jami = 0;
const tek = (nom, shart) => { jami++; if (!shart) xato++; console.log('  ' + (shart ? '✅' : '❌') + ' ' + nom); };
const rad = async (nom, d, re) => { let m = ''; try { await bankVaraq(['k', d]); } catch (e) { m = e.message; } tek(nom + (m ? ' — «' + m + '»' : ''), re.test(m)); };
const q = (n, o) => { const a = Array(n).fill(''); Object.keys(o).forEach(k => { a[k] = o[k]; }); return a; };
VAR = {
  '03_Sotuv_shartnomalar': [
    q(33, { 0: '27/901', 4: 5, 5: 'A1-1-16', 13: 'Aktiv', 17: 'Undiruvchi Bir', 20: 'Sinovova Sinov Sinovovna', 22: 500000000, 25: 500000000, 28: 500000000, 30: 500000000 }),
    q(33, { 0: '27/902', 5: 'F-1-15', 13: 'Bekor qilindi', 20: 'Бекоров Бекор' }),
    q(33, { 0: '27/903', 5: 'F-2-7', 13: 'Passiv', 20: 'Пассивов Пассив', 22: 100 }),
    q(33, { 0: '27/904', 5: 'Z-3-8A', 13: 'Aktiv', 20: 'Тестов <b>Тест</b> Ўғли' }),
  ],
  '01_Dokonlar': [q(30, { 0: 'A1-1-16', 2: 'A1', 3: 1, 4: 16 }), q(30, { 0: 'F-1-15', 2: 'F', 3: 1, 4: 15 })],
};
const xodim = h => ({ fish: 'Xodim Uch', huquq: h.split(','), admin: h === 'admin' });

(async () => {
  U = xodim('admin');
  let r = await bankVaraq(['k', { no: '27/901', summa: '11 110 000' }]);
  tek('summa raqam va so\'z bilan', r.summa === 11110000 && />11 110 000 сўм</.test(HTML) && /Ўн бир миллион бир юз ўн минг сўм|Ўн бир миллион юз ўн минг сўм/.test(HTML));
  tek('fayl nomi', r.nom === 'Bankka_tolov_27-901_11110000.pdf' && r.b64.length > 5 && !r.ogoh.length);
  tek('maqsad: ' + r.maqsad, r.maqsad === 'Синовова Синов Синововнанинг «Ангор Карвон Сарой» савдо мажмуасидан A1 блок, 1-қават, 16-рақамли дўконни сотиб олиш учун тўлови (27/901-сонли шартнома)');
  const t = await tolovMaqsad(['k', { no: '27/901', summa: '11110000' }]);
  const bosh = m => m.split(' сотиб олиш учун ')[0], oxir = m => m.slice(m.lastIndexOf('('));
  tek('ism, do\'kon va shartnoma «To\'lov maqsadi» matni bilan bir xil', bosh(t.matn) === bosh(r.maqsad) && oxir(t.matn) === oxir(r.maqsad));
  tek('oy yozilmagan', !/ойи|ойлари|йил/.test(r.maqsad));
  tek('bank rekvizitlari to\'liq', [M.nom, M.bank, M.hr, M.mfo, M.stir].every(v => v && HTML.includes('>' + v + '<')));
  r = await bankVaraq(['k', { no: '27/901', summa: 5000000000 }]); tek('qiymatdan ko\'p summa — ogohlantirish', r.ogoh.length === 1);
  r = await bankVaraq(['k', { no: '27/904', summa: 1000 }]); tek('do\'kon bazada bo\'lmasa — raqamidan; begona belgi kodga aylanmaydi', /Z блок, 3-қават, 8A-рақамли/.test(r.maqsad) && !/<b>Т/.test(HTML));
  for (const v of ['', '0', 'abc', '-5', '12.5', null]) await rad('summa «' + v + '»', { no: '27/901', summa: v }, /Summani yozing/);
  await rad('juda katta summa', { no: '27/901', summa: '1000000000000' }, /juda katta/);
  await rad('bekor shartnoma', { no: '27/902', summa: 5 }, /bekor qilingan/);
  await rad('ijara / yo\'q raqam', { no: 'IJ-27/148', summa: 5 }, /topilmadi/);
  await rad('raqamsiz', {}, /ko'rsatilmagan/);
  U = xodim('undiruv,hujjat'); await rad('«tolov» huquqi yo\'q xodim', { no: '27/901', summa: 5 }, /ruxsatingiz yo'q/);
  U = xodim('tolov'); await rad('kassirga yashirin (Passiv) shartnoma', { no: '27/903', summa: 5 }, /ko'rinmaydi/);
  r = await bankVaraq(['k', { no: '27/901', summa: '2400000' }]); tek('kassirga ochiq shartnoma chiqadi', r.ok);
  console.log('\n' + (jami - xato) + ' / ' + jami + ' o\'tdi'); process.exit(xato ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
