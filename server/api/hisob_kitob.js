// AKS TIZIM — 💬 HISOB-KITOB oynasi: direktor va buxgalterning o'zaro pul oldi-berdisi (24.12.2026, direktor so'rovi).
// Sahifa: /hisob-kitob (lib/hk_sahifa.html). Bu yerda — amallar (POST /api/rpc): hkHolat, hkYubor, hkQaror, hkBajardim, hkAniqla, hkTuzat, hkQolda, hkRasm, hkSinovYangi, hkKalit*.
// XONA: «x<xodim_id>» — direktor va shu xodimning haqiqiy hisobi; «sinov-<n>» — direktor ikkala tomon bo'lib sinab ko'radigan alohida xona.
// Huquq: admin (direktor) yoki «hisob_kitob». Xodim FAQAT o'z xonasini ko'radi va faqat o'z nomidan yozadi.
// QOIDALAR: 1) yozuv ikkinchi tomon «To'g'ri» desa hisobga kiradi — o'zi yozganini o'zi tasdiqlay olmaydi (server tekshiradi);
//   2) hech narsa o'chirilmaydi (sql/011: UPDATE va DELETE bazaning o'zida yopiq), xato yozuv tuzatish qatori bilan yopiladi;
//   3) arifmetika — lib/hk_hisob.js; Claude faqat gapni yozuvga ajratadi (lib/hk_claude.js), u bo'lmasa lib/hk_ajrat.js.
// AKS_BAZA jadvaliga bu oyna HECH NARSA YOZMAYDI.
'use strict';
const S = require('./sessiya');
const { q, pool } = require('../lib/db');
const H = require('../lib/hk_hisob');
const AJ = require('../lib/hk_ajrat');
const C = require('../lib/hk_claude');
const SV = require('../lib/hk_savol');
const OV = require('../lib/hk_ovoz');

const HUQUQ = 'hisob_kitob';
const s = v => String(v == null ? '' : v).trim();
const id = v => { const n = Number(v); if (!Number.isSafeInteger(n) || n <= 0) throw new S.Xato('Yozuv ko\'rsatilmagan.'); return n; };
const TUR = ['d_b', 'b_d', 'kirim', 'chiqim', 'kochir', 'bosh_b', 'bosh_d'];
const ENG_KOP = 1e14;            // 1 trillion so'm (tiyinda)
const RASM_MAX = 3 * 1024 * 1024, MATN_MAX = 2000;
const bugun = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent' }).format(new Date());

const kiraOladi = u => !!u && (u.admin || (u.huquq || []).includes(HUQUQ));
async function kir(kodSes) {
  const u = await S.foydalanuvchi(kodSes);
  if (!u) throw new S.Xato('Sessiya tugagan — parolingizni qayta kiriting.');
  if (!kiraOladi(u)) throw new S.Xato('Bu bo\'limga ruxsatingiz yo\'q.');
  return u;
}
async function hamkorlar() {   // «hisob_kitob» huquqi berilgan ishlayotgan xodimlar — direktorning haqiqiy xonalari
  const r = await q(`SELECT xodim_id, fish, huquqlar @> ARRAY['tolov'] AS tolov FROM v_xodimlar WHERE kompaniya_id = 1 AND holat = 'Ishlayapti' AND huquqlar @> ARRAY['${HUQUQ}'] AND NOT huquqlar @> ARRAY['admin'] ORDER BY qator_no`);
  return r.rows.map(x => ({ xona: 'x' + x.xodim_id, nom: x.fish, tolov: x.tolov }));
}
async function sinovXona() {
  const r = await q(`SELECT max(substr(xona, 7)::int) n FROM hk_xabar WHERE xona ~ '^sinov-[0-9]{1,6}$'`);
  return 'sinov-' + (r.rows[0].n || 1);
}
// so'ralgan xona va tomon → { xona, kim, sinov, hamkor } (huquqni SERVER hal qiladi)
async function xonaOl(u, x, tomon) {
  if (!u.admin) { return { xona: 'x' + u.id, kim: 'b', sinov: false, hamkor: 'Direktor' }; }
  x = s(x);
  const L = await hamkorlar();
  if (x && x !== 'sinov') { const h = L.find(z => z.xona === x); if (!h) throw new S.Xato('Bunday hisob topilmadi.'); return { xona: h.xona, kim: 'd', sinov: false, hamkor: h.nom, royxat: L }; }
  return { xona: await sinovXona(), kim: tomon === 'b' ? 'b' : 'd', sinov: true, hamkor: tomon === 'b' ? 'Direktor' : 'Buxgalter', royxat: L };
}

// ---------------------------------------------------------------- o'qish
const YUST = `y.id::int, y.xabar_id::int, y.kim, y.fish, y.tur, y.tiyin::float8 AS tiyin, y.valyuta, y.tomon, y.egasi, y.egasi2, y.nima, y.shakl, to_char(y.sana,'YYYY-MM-DD') AS sana, y.reja, y.reja_id::int, y.storno_id::int, y.juft::int, y.usul, y.shubha, y.vaqt,
  coalesce(k.qaror, 'kutmoqda') AS holat, k.kim AS q_kim, k.fish AS q_fish, k.sabab AS q_sabab, k.vaqt AS q_vaqt`;
async function yozuvlar(xona, c) { return (await (c || pool).query(`SELECT ${YUST} FROM hk_yozuv y LEFT JOIN hk_qaror k ON k.yozuv_id = y.id WHERE y.xona = $1 ORDER BY y.id`, [xona])).rows; }
const tuzatilgan = Y => { const M = {}; Y.forEach(y => { if (y.storno_id && (y.holat === 'tasdiq' || y.holat === 'kutmoqda')) M[y.storno_id] = y.holat; }); return M; };

async function belgi(xona) {
  const r = (await q(`SELECT (SELECT coalesce(max(id),0) FROM hk_xabar WHERE xona=$1) a, (SELECT count(*) FROM hk_tahlil t JOIN hk_xabar x ON x.id=t.xabar_id WHERE x.xona=$1) b,
    (SELECT coalesce(max(id),0) FROM hk_yozuv WHERE xona=$1) c, (SELECT count(*) FROM hk_qaror k JOIN hk_yozuv y ON y.id=k.yozuv_id WHERE y.xona=$1) d`, [xona])).rows[0];
  return [xona, r.a, r.b, r.c, r.d].join('.');
}

// hkHolat(kod, { xona, tomon, belgi, soni }) — bitta so'rovda hamma narsa; o'zgarmagan bo'lsa { bir:true }
async function hkHolat([kodSes, d]) {
  d = d || {};
  const u = await kir(kodSes), X = await xonaOl(u, d.xona, d.tomon), b = await belgi(X.xona) + '.' + X.kim;
  const vs = require('./ui').hisobVs();
  if (d.belgi && d.belgi === b) return { bir: true, vs };
  const soni = Math.min(Math.max(Number(d.soni) || 60, 20), 1000);
  const [M, Y] = await Promise.all([
    q(`SELECT x.id::int, x.kim, x.fish, x.matn, x.usul, x.javob_id::int, x.vaqt, t.turi, t.manba, t.izoh, (SELECT array_agg(f.id::int ORDER BY f.id) FROM hk_fayl f WHERE f.xabar_id = x.id) AS rasm
       FROM hk_xabar x LEFT JOIN hk_tahlil t ON t.xabar_id = x.id WHERE x.xona = $1 ORDER BY x.id DESC LIMIT $2`, [X.xona, soni + 1]).then(r => r.rows),
    yozuvlar(X.xona)]);
  const yana = M.length > soni; if (yana) M.pop(); M.reverse();
  // tahlilsiz qolib ketgan xabar (server qayta yuklangan paytga to'g'ri kelgan) — qaytadan o'qiladi
  M.filter(m => (m.kim === 'd' || m.kim === 'b') && m.usul !== 'qolda' && !m.turi && Date.now() - new Date(m.vaqt) > 100000).slice(0, 3).forEach(m => tahlil(m.id).catch(() => {}));
  const T = tuzatilgan(Y), dan = M.length ? M[0].id : 0;
  Y.forEach(y => { y.tuzatildi = T[y.id] || ''; });
  return { belgi: b, vs, xona: X.sinov ? 'sinov' : X.xona, kim: X.kim, sinov: X.sinov, hamkor: X.hamkor, ozi: X.sinov ? (X.kim === 'd' ? 'Direktor' : 'Buxgalter') : u.fish, admin: u.admin,
    xonalar: u.admin ? X.royxat : [], hisob: H.hisobla(Y), xabarlar: M, yozuvlar: d.hammasi ? Y : Y.filter(y => y.xabar_id >= dan || y.holat === 'kutmoqda'), yana, claude: C.bor(), ovoz: OV.bor(), ovozOchiq: u.admin && OV.ochiq(), bugun: bugun() };
}
// bosh sahifadagi tugma uchun: menga tegishli, tasdiq kutayotgan yozuvlar soni
async function hkSoni([kodSes]) {
  const u = await kir(kodSes); const X = u.admin ? (await hamkorlar()).map(h => h.xona) : ['x' + u.id];
  if (!X.length) return { soni: 0 };
  const r = await q(`SELECT count(*)::int n FROM hk_yozuv y LEFT JOIN hk_qaror k ON k.yozuv_id=y.id WHERE y.xona = ANY($1) AND k.yozuv_id IS NULL AND y.kim <> $2`, [X, u.admin ? 'd' : 'b']);
  return { soni: r.rows[0].n };
}

// ---------------------------------------------------------------- yozish
async function tx(f) { const c = await pool.connect(); try { await c.query('BEGIN'); const r = await f(c); await c.query('COMMIT'); return r; } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); } }
const xabarQosh = (c, X, u, m) => c.query(`INSERT INTO hk_xabar (xona, kim, xodim_id, fish, matn, usul, javob_id, tashqi_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING RETURNING id::int`,
  [X.xona, m.kim || X.kim, u ? u.id : null, u ? u.fish : null, m.matn || '', m.usul || 'yozma', m.javob_id || null, m.tashqi_id || null]).then(r => r.rows[0] && r.rows[0].id);
const tahlilQosh = (c, xid, turi, manba, izoh) => c.query('INSERT INTO hk_tahlil (xabar_id, turi, manba, izoh) VALUES ($1,$2,$3,$4)', [xid, turi, manba, izoh || '']);
async function yozuvQosh(c, X, kim, u, xid, y) {
  const r = await c.query(`INSERT INTO hk_yozuv (xona, xabar_id, kim, xodim_id, fish, tur, tiyin, valyuta, tomon, egasi, egasi2, nima, shakl, sana, reja, reja_id, storno_id, juft, usul, shubha)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20) RETURNING id::int`,
    [X.xona, xid, kim, u.id, u.fish, y.tur, y.tiyin, y.valyuta || 'UZS', s(y.tomon).slice(0, 120), s(y.egasi).slice(0, 120), s(y.egasi2).slice(0, 120), s(y.nima).slice(0, 300), s(y.shakl), y.sana || bugun(), !!y.reja, y.reja_id || null, y.storno_id || null, y.juft || null, y.usul || 'oddiy', s(y.shubha).slice(0, 200)]);
  return r.rows[0].id;
}
async function qarorQosh(c, yid, qaror, kim, u, sabab) {   // bitta yozuvga bitta qaror — ikkinchisi bazada rad etiladi
  const r = await c.query('INSERT INTO hk_qaror (yozuv_id, qaror, kim, xodim_id, fish, sabab) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING RETURNING yozuv_id', [yid, qaror, kim, u.id, u.fish, s(sabab).slice(0, 300)]);
  if (!r.rows.length) throw new S.Xato('Bu yozuv bo\'yicha qaror allaqachon qilingan. Oynani yangilang.');
}
async function yozuvOl(c, X, yid) {
  const y = (await c.query(`SELECT ${YUST} FROM hk_yozuv y LEFT JOIN hk_qaror k ON k.yozuv_id = y.id WHERE y.xona = $1 AND y.id = $2`, [X.xona, id(yid)])).rows[0];
  if (!y) throw new S.Xato('Yozuv topilmadi.');
  return y;
}
const juftlar = async (c, X, y) => y.juft ? (await c.query(`SELECT ${YUST} FROM hk_yozuv y LEFT JOIN hk_qaror k ON k.yozuv_id = y.id WHERE y.xona = $1 AND y.juft = $2 ORDER BY y.id`, [X.xona, y.juft])).rows : [y];

function rasmTekshir(r) {
  if (!r) return null;
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(r)); if (!m) throw new S.Xato('Rasm o\'qilmadi. Boshqa rasm tanlang.');
  const b = Buffer.from(m[2], 'base64'); if (!b.length || b.length > RASM_MAX) throw new S.Xato('Rasm juda katta.');
  const h = b.subarray(0, 12), jpg = h[0] === 0xFF && h[1] === 0xD8, png = h.toString('latin1', 1, 4) === 'PNG', webp = h.toString('latin1', 8, 12) === 'WEBP';
  if (!jpg && !png && !webp) throw new S.Xato('Bu fayl rasm emas.');
  return { mime: jpg ? 'image/jpeg' : png ? 'image/png' : 'image/webp', b };
}

// hkYubor(kod, { xona, tomon, matn, usul, rasm, tashqi_id }) — xabar darhol saqlanadi, o'qish (Claude) fonda
async function hkYubor([kodSes, d]) {
  d = d || {};
  const u = await kir(kodSes), X = await xonaOl(u, d.xona, d.tomon), matn = s(d.matn), rasm = rasmTekshir(d.rasm);
  if (!matn && !rasm) throw new S.Xato('Xabar bo\'sh.');
  if (matn.length > MATN_MAX) throw new S.Xato('Xabar juda uzun. Ikkiga bo\'lib yuboring.');
  const xid = await tx(async c => {
    const i = await xabarQosh(c, X, u, { matn, usul: d.usul === 'ovoz' ? 'ovoz' : 'yozma', tashqi_id: s(d.tashqi_id).slice(0, 60) || null });
    if (i && rasm) await c.query('INSERT INTO hk_fayl (xona, xabar_id, mime, baytlar) VALUES ($1,$2,$3,$4)', [X.xona, i, rasm.mime, rasm.b]);
    return i;
  });
  if (xid) tahlil(xid).catch(e => console.error('hk tahlil:', e.message));
  return { ok: true, id: xid || null };
}

// ---------------------------------------------------------------- o'qish: gap → yozuv (fonda)
const jarayonda = new Set();
async function tahlil(xid) {
  if (jarayonda.has(xid)) return; jarayonda.add(xid);
  try {
    const m = (await q(`SELECT x.id::int, x.xona, x.kim, x.xodim_id, x.fish, x.matn FROM hk_xabar x LEFT JOIN hk_tahlil t ON t.xabar_id = x.id WHERE x.id = $1 AND x.kim IN ('d','b') AND t.xabar_id IS NULL`, [xid])).rows[0];
    if (!m) return;
    const X = { xona: m.xona, kim: m.kim }, u = { id: m.xodim_id, fish: m.fish };
    let r = null, manba = 'oddiy', xato = '';
    const Y = await yozuvlar(m.xona);
    if (C.bor()) { try { r = await claudeAjrat(m, Y); manba = 'claude'; } catch (e) { xato = C.sabab(e); console.error('hk claude:', e && e.status || '', xato); } }
    if (!r) { r = AJ.ajrat(m.matn, m.kim); r.savol = ''; r.filtr = null; }
    let javob = '', kimdan = 'dastur';   // javobni kim yozdi: 'claude' yoki 'dastur' — oynada shu nom chiqadi (29.12.2026: dastur javobi «Claude» deb ko'rinib, chalg'itgan edi)
    if (r.turi === 'savol' && !r.yozuvlar.length) ({ javob, kimdan } = await savolJavob(m, Y, r.filtr, manba === 'claude'));
    else if (r.savol) { javob = r.savol; kimdan = manba === 'claude' ? 'claude' : 'dastur'; }
    await tx(async c => {
      await tahlilQosh(c, xid, r.turi, manba, xato);
      for (const y of r.yozuvlar) await yozuvQosh(c, X, m.kim, u, xid, Object.assign({ usul: manba }, y));
      if (javob) await xabarQosh(c, X, null, { kim: 'c', matn: javob, usul: kimdan, javob_id: xid });
    });
  } catch (e) { if (e.code !== '23505') throw e; }   // 23505 — boshqa jarayon ulgurgan
  finally { jarayonda.delete(xid); }
}
const TURN = { d_b: 'direktor buxgalterga berdi', b_d: 'buxgalter direktorga berdi', kirim: 'buxgalter tashqaridan oldi', chiqim: 'buxgalter to\'ladi/topshirdi', kochir: 'pul egasi o\'zgardi', bosh_b: 'boshlang\'ich: buxgalterda turgan pul', bosh_d: 'boshlang\'ich: direktorning qarzi', noaniq: 'noaniq' };
const HOLN = { kutmoqda: 'tasdiq kutmoqda', tasdiq: 'tasdiqlangan', rad: 'rad etilgan', qaytdi: 'qaytarib olingan', bajarildi: 'bajarilgan', aniqlandi: 'aniqlangan' };
const qisqa = y => [y.sana, (y.storno_id ? 'BEKOR QILUVCHI: ' : '') + (y.reja ? 'TOPSHIRIQ: ' : '') + TURN[y.tur], H.pul(y.tiyin, y.valyuta), y.tomon && 'tomon: ' + y.tomon, y.egasi && 'kimning puli: ' + y.egasi + (y.egasi2 ? ' → ' + y.egasi2 : ''), y.nima && 'nima: ' + y.nima, HOLN[y.holat]].filter(Boolean).join(' | ');

async function claudeAjrat(m, Y) {
  const T = (await q(`SELECT id::int, kim, matn FROM hk_xabar WHERE xona = $1 AND id < $2 ORDER BY id DESC LIMIT 12`, [m.xona, m.id])).rows.reverse();
  const f = (await q('SELECT mime, baytlar FROM hk_fayl WHERE xabar_id = $1 ORDER BY id LIMIT 1', [m.id])).rows[0];
  const egalar = [...new Map(Y.flatMap(y => [y.egasi, y.egasi2]).filter(Boolean).map(z => [H.kalit(z), z])).values()].slice(-40);
  const r = await C.ajrat({ kim: m.kim, matn: m.matn, bugun: bugun(), egalar, rasm: f ? { mime: f.mime, b64: f.baytlar.toString('base64') } : null,
    tarix: T.map(z => ({ kim: z.kim, matn: s(z.matn).slice(0, 400), yozuv: Y.filter(y => y.xabar_id === z.id).map(qisqa).join('; ') })) });
  const bor = new Set(AJ.summalar(m.matn).map(z => z.tiyin + z.valyuta)), bor2 = new Set(AJ.summalar(m.matn).map(z => z.tiyin)), oldin = new Set(T.flatMap(z => AJ.summalar(z.matn).map(k => k.tiyin)));
  const yoz = (Array.isArray(r.yozuvlar) ? r.yozuvlar : []).slice(0, 20).map(y => {
    const tiyin = Math.round(Number(y.summa) * 100);
    if (!Number.isSafeInteger(tiyin) || tiyin <= 0 || tiyin > ENG_KOP || !C.TUR.includes(y.tur)) return null;
    const val = y.valyuta === 'USD' ? 'USD' : 'UZS';
    let shubha = ''; if (!bor.has(tiyin + val)) shubha = f ? 'Summa rasmdan o\'qildi, solishtiring.' : bor2.has(tiyin) ? 'So\'mmi yoki dollarmi, tekshiring.' : oldin.has(tiyin) ? 'Summa oldingi gapdan olindi, tekshiring.' : 'Bu summa gapning o\'zida topilmadi, tekshiring.';
    let tur = y.tur; if (tur === 'kochir' && !(s(y.egasi) || s(y.egasi2))) tur = 'noaniq';
    return { tur, tiyin, valyuta: val, tomon: y.tomon, egasi: y.egasi, egasi2: tur === 'kochir' ? y.egasi2 : '', nima: y.nima, shakl: y.shakl, sana: sanaOl(y.sana), reja: !!y.topshiriq || r.turi === 'topshiriq', shubha };
  }).filter(Boolean);
  return { turi: yoz.length ? (yoz.every(y => y.reja) ? 'topshiriq' : 'yozuv') : (r.turi === 'savol' ? 'savol' : 'gap'), yozuvlar: yoz, savol: s(r.savol).slice(0, 500), filtr: r.filtr || null };
}
function sanaOl(v) {   // faqat haqiqiy va mantiqiy sana (bir yil ichida, kelajakda emas), aks holda — bugun
  v = s(v); if (!/^\d{4}-\d\d-\d\d$/.test(v)) return bugun();
  const t = Date.parse(v + 'T00:00:00Z'), h = Date.parse(bugun() + 'T00:00:00Z'); return isNaN(t) || new Date(t).toISOString().slice(0, 10) !== v || t > h || t < h - 400 * 864e5 ? bugun() : v;
}

// ---------------------------------------------------------------- savol: raqamni dastur hisoblaydi
function qoldiqGap(h, kim) {
  const G = []; H.VAL.forEach(v => { const x = h.qoldiq[v]; if (!x && v === 'USD') return;
    G.push(x === 0 ? 'So\'mda qoldiq: 0 so\'m, hech kim hech kimga qarz emas' : x > 0 ? (kim === 'd' ? 'Buxgalterda turgan pulingiz: ' : 'Sizda turgan pul: ') + H.pul(x, v) : (kim === 'd' ? 'Siz buxgalterga berishingiz kerak: ' : 'Direktor sizga berishi kerak: ') + H.pul(-x, v)); });
  return G.join('. ') + '.' + (h.kutmoqda ? ' Tasdiq kutayotgan yozuvlar: ' + h.kutmoqda + ' ta, ular bu hisobga kirmagan.' : '');
}
// 💰 AKS'dagi mijozlar to'lovi (davr bo'yicha) — kunlik Telegram hisobotidagi hisob bilan bitta (lib/kunlik_xabar.js hisob09b), faqat O'QILADI.
// Faqat direktor so'raganda; xonada xodim ham bo'lsa — faqat uning AKS'da «tolov» huquqi bo'lsa (u to'lovlarni shundoq ham ko'radi).
const TUSHUM_KUN = 100;
async function aksTushum(xona, kim, dan, gacha) {
  if (kim !== 'd' || !dan || !gacha || (Date.parse(gacha) - Date.parse(dan)) / 864e5 > TUSHUM_KUN) return null;
  if (!/^sinov-/.test(xona)) { const h = (await hamkorlar()).find(z => z.xona === xona); if (!h || !h.tolov) return null; }
  try { return { summa: (await require('../lib/kunlik_xabar').hisob09b(dan, gacha)).tushum }; } catch (e) { console.error('hk tushum:', e.message); return { xato: 1 }; }
}
async function oddiyJavob(m, Y) {   // Claude'siz: davr, yo'nalish va ismni dasturning o'zi ajratadi (lib/hk_savol.js)
  const v = SV.savolOl(m.matn, m.kim, bugun()), AKS = v.tushum && v.davr ? await aksTushum(m.xona, m.kim, v.davr.dan, v.davr.gacha) : null;
  return SV.javobYoz(Y, v, m.kim, L => qoldiqGap(H.hisobla(L), m.kim), AKS);
}
async function savolJavob(m, Y, filtr, claude) {   // → { javob, kimdan }
  if (!claude) return { javob: await oddiyJavob(m, Y), kimdan: 'dastur' };
  const h = H.hisobla(Y), oddiy = qoldiqGap(h, m.kim);
  const f = Object.assign({}, filtr || {}); ['dan', 'gacha'].forEach(k => { if (!/^\d{4}-\d\d-\d\d$/.test(s(f[k]))) f[k] = ''; });
  const torroq = !!((f.tur && f.tur.length) || f.tomon || f.egasi || f.soz || f.dan || f.gacha || f.valyuta), t = H.tanla(Y, f);
  const F = ['So\'ragan odam: ' + (m.kim === 'd' ? 'direktor' : 'buxgalter'), 'Umumiy qoldiq: ' + oddiy];
  h.egalar.forEach(e => F.push('Kimning puli — ' + (e.nom || 'nomi aytilmagan') + ': ' + H.pul(e.tiyin, e.valyuta)));
  const turJ = []; H.VAL.forEach(v => Object.entries(t.jami[v] || {}).forEach(([k, x]) => turJ.push(TURN[k] + ' jami: ' + H.pul(x, v))));
  if (torroq) { F.push('Savolga mos tasdiqlangan yozuvlar: ' + t.royxat.length + ' ta' + (f.dan || f.gacha ? ' (' + (f.dan || '…') + ' dan ' + (f.gacha || bugun()) + ' gacha)' : '')); }
  turJ.forEach(z => F.push(z)); t.royxat.slice(-60).forEach(y => F.push('- ' + qisqa(y)));
  if (t.royxat.length > 60) F.push('(ro\'yxatda oxirgi 60 tasi, jami esa hammasi bo\'yicha)');
  Y.filter(y => y.holat === 'kutmoqda').slice(-15).forEach(y => F.push('- KUTMOQDA: ' + qisqa(y)));
  const v = SV.savolOl(m.matn, m.kim, bugun()), AKS = v.tushum && f.dan ? await aksTushum(m.xona, m.kim, f.dan, f.gacha || bugun()) : null;
  if (AKS && !AKS.xato) F.push('AKS bo\'yicha mijozlardan tushgan to\'lov (bu daftardan alohida, ' + f.dan + ' dan ' + (f.gacha || bugun()) + ' gacha): ' + H.pul(Math.round(AKS.summa * 100), 'UZS'));
  try { return { javob: await C.javob(m.matn, F.join('\n')), kimdan: 'claude' }; }
  catch (e) { console.error('hk javob:', C.sabab(e)); return { javob: v.davr || v.tur.length ? await oddiyJavob(m, Y) : (torroq ? (turJ.length ? turJ.join('. ') + '. (' + t.royxat.length + ' ta yozuv.) ' : 'Bunday tasdiqlangan yozuv topilmadi. ') : '') + oddiy, kimdan: 'dastur' }; }
}

// ---------------------------------------------------------------- qaror: tasdiq / rad (ikkinchi tomon), qaytarib olish (o'zi)
async function hkQaror([kodSes, d]) {
  d = d || {};
  const u = await kir(kodSes), X = await xonaOl(u, d.xona, d.tomon), qr = s(d.qaror);
  if (!['tasdiq', 'rad', 'qaytdi'].includes(qr)) throw new S.Xato('Qaror ko\'rsatilmagan.');
  const L = (Array.isArray(d.idlar) ? d.idlar : [d.id]).slice(0, 50).map(id);
  if (qr === 'rad' && !s(d.sabab)) throw new S.Xato('Nimasi noto\'g\'riligini qisqa yozing.');
  await tx(async c => {
    const bajarildi = new Set();
    for (const i of L) {
      if (bajarildi.has(i)) continue;
      for (const y of await juftlar(c, X, await yozuvOl(c, X, i))) {
        bajarildi.add(y.id);
        if (y.holat !== 'kutmoqda') throw new S.Xato('Bu yozuv bo\'yicha qaror allaqachon qilingan. Oynani yangilang.');
        if (qr === 'qaytdi' ? y.kim !== X.kim : y.kim === X.kim) throw new S.Xato(qr === 'qaytdi' ? 'Faqat o\'zingiz yozganni qaytarib olasiz.' : 'O\'zingiz yozganni o\'zingiz tasdiqlay olmaysiz — ikkinchi tomon tasdiqlaydi.');
        if (qr === 'tasdiq' && y.reja) throw new S.Xato('Bu topshiriq. Pul berilgach «Bajardim» ni bosing.');
        if (qr === 'tasdiq' && y.tur === 'noaniq') throw new S.Xato('Avval kim kimga bergani aniqlanishi kerak.');
        await qarorQosh(c, y.id, qr, X.kim, u, d.sabab);
      }
    }
  });
  return { ok: true };
}
// 📌 topshiriq bajarildi: topshiriq yopiladi, bajargan odam nomidan yangi yozuv tushadi — topshiriq bergan tomon tasdiqlaydi
async function hkBajardim([kodSes, d]) {
  d = d || {};
  const u = await kir(kodSes), X = await xonaOl(u, d.xona, d.tomon);
  await tx(async c => {
    const y = await yozuvOl(c, X, d.id);
    if (!y.reja || y.holat !== 'kutmoqda') throw new S.Xato('Bu topshiriq allaqachon yopilgan.');
    if (y.kim === X.kim) throw new S.Xato('Topshiriqni ikkinchi tomon bajaradi.');
    if (y.tur === 'noaniq') throw new S.Xato('Avval kim kimga berishi aniqlanishi kerak.');
    await qarorQosh(c, y.id, 'bajarildi', X.kim, u, '');
    const xid = await xabarQosh(c, X, u, { matn: 'Bajardim: ' + (y.nima || H.pul(y.tiyin, y.valyuta)), usul: 'qolda' });
    await tahlilQosh(c, xid, 'yozuv', 'qolda');
    await yozuvQosh(c, X, X.kim, u, xid, Object.assign({}, y, { reja: false, reja_id: y.id, sana: bugun(), juft: null, storno_id: null, usul: 'qolda', shubha: '' }));
  });
  return { ok: true };
}
// qo'lda to'ldirilgan maydonlar
function maydon(d) {
  const tur = s(d.tur), xom = s(d.summa).replace(/\s/g, '').replace(',', '.');
  if (!TUR.includes(tur)) throw new S.Xato('Kim kimga berganini tanlang.');
  if (!/^\d{1,13}(\.\d{1,2})?$/.test(xom) || !(Number(xom) > 0)) throw new S.Xato('Summani yozing.');
  const tiyin = Math.round(Number(xom) * 100); if (tiyin > ENG_KOP) throw new S.Xato('Summa juda katta. Nollarini tekshiring.');
  if (tur === 'kochir' && (!s(d.egasi) || !s(d.egasi2))) throw new S.Xato('Kimning pulidan kimning puliga o\'tganini yozing.');
  return { tur, tiyin, valyuta: d.valyuta === 'USD' ? 'USD' : 'UZS', tomon: s(d.uchinchi), egasi: s(d.egasi), egasi2: tur === 'kochir' ? s(d.egasi2) : '', nima: s(d.nima), shakl: ['naqd', 'karta', 'bank'].includes(d.shakl) ? d.shakl : '', sana: sanaOl(d.sana), usul: 'qolda' };
}
// kim kimga ekani noaniq qolgan yozuv: yozgan odam (yoki ikkinchi tomon) tanlaydi — tanlagan odam nomidan tushadi, boshqasi tasdiqlaydi
async function hkAniqla([kodSes, d]) {
  d = d || {};
  const u = await kir(kodSes), X = await xonaOl(u, d.xona, d.tomon);
  if (!TUR.includes(s(d.tur)) || s(d.tur) === 'kochir') throw new S.Xato('Kim kimga berganini tanlang.');
  await tx(async c => {
    const y = await yozuvOl(c, X, d.id);
    if (y.tur !== 'noaniq' || y.holat !== 'kutmoqda') throw new S.Xato('Bu yozuv allaqachon aniqlangan.');
    await qarorQosh(c, y.id, 'aniqlandi', X.kim, u, '');
    await yozuvQosh(c, X, X.kim, u, y.xabar_id, Object.assign({}, y, { tur: s(d.tur), tomon: s(d.uchinchi) || (['kirim', 'chiqim'].includes(s(d.tur)) ? y.tomon : ''), juft: null, storno_id: null, reja_id: null, usul: 'qolda' }));
  });
  return { ok: true };
}
// ✏ tuzatish. Kutayotgan (o'ziniki) — qaytarib olinadi va yangisi tushadi. Tasdiqlangan — bekor qiluvchi qator + yangi qator, IKKALASI BIRGA tasdiqlanadi.
async function hkTuzat([kodSes, d]) {
  d = d || {};
  const u = await kir(kodSes), X = await xonaOl(u, d.xona, d.tomon), bekor = !!d.bekor, M = bekor ? null : maydon(d), sabab = s(d.sabab);
  if (!sabab) throw new S.Xato('Nima uchun tuzatilayotganini qisqa yozing.');
  await tx(async c => {
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['hk:' + X.xona]);   // bitta yozuvga ikki tuzatish bir paytda tushmasin
    const y = await yozuvOl(c, X, d.id);
    if (y.reja || y.storno_id) throw new S.Xato('Bu qatorni tuzatib bo\'lmaydi. Asl yozuvni tuzating.');
    const nima = 'Tuzatish (№' + y.id + ', ' + H.pul(y.tiyin, y.valyuta) + '): ' + sabab;
    if (y.holat === 'kutmoqda') {
      if (y.kim !== X.kim) throw new S.Xato('Bu yozuvni ikkinchi tomon yozgan. Noto\'g\'ri bo\'lsa «Noto\'g\'ri» ni bosing.');
      if (y.juft) throw new S.Xato('Bu tuzatishning o\'zi tasdiq kutmoqda. Avval uni qaytarib oling.');
      await qarorQosh(c, y.id, 'qaytdi', X.kim, u, sabab);
      if (bekor) return;
      const xid = await xabarQosh(c, X, u, { matn: nima, usul: 'qolda' }); await tahlilQosh(c, xid, 'yozuv', 'qolda');
      await yozuvQosh(c, X, X.kim, u, xid, M); return;
    }
    if (y.holat !== 'tasdiq') throw new S.Xato('Bu yozuv hisobda yo\'q — tuzatish kerak emas.');
    if ((await c.query(`SELECT 1 FROM hk_yozuv y LEFT JOIN hk_qaror k ON k.yozuv_id=y.id WHERE y.storno_id=$1 AND (k.qaror IS NULL OR k.qaror='tasdiq')`, [y.id])).rows.length) throw new S.Xato('Bu yozuv allaqachon tuzatilgan yoki tuzatish tasdiq kutmoqda.');
    const xid = await xabarQosh(c, X, u, { matn: nima, usul: 'qolda' }); await tahlilQosh(c, xid, 'yozuv', 'qolda');
    await yozuvQosh(c, X, X.kim, u, xid, Object.assign({}, y, { storno_id: y.id, reja_id: null, juft: xid, usul: 'qolda', shubha: '' }));
    if (!bekor) await yozuvQosh(c, X, X.kim, u, xid, Object.assign(M, { juft: xid }));
  });
  return { ok: true };
}
// qo'lda yozuv (boshlang'ich qoldiq ham shu yerdan)
async function hkQolda([kodSes, d]) {
  d = d || {};
  const u = await kir(kodSes), X = await xonaOl(u, d.xona, d.tomon), M = maydon(d);
  await tx(async c => { const xid = await xabarQosh(c, X, u, { matn: M.nima || (/^bosh_/.test(M.tur) ? 'Boshlang\'ich qoldiq' : 'Qo\'lda kiritildi'), usul: 'qolda', tashqi_id: s(d.tashqi_id).slice(0, 60) || null }); if (!xid) return;
    await tahlilQosh(c, xid, 'yozuv', 'qolda'); await yozuvQosh(c, X, X.kim, u, xid, M); });
  return { ok: true };
}
async function hkRasm([kodSes, d]) {
  d = d || {};
  const u = await kir(kodSes), X = await xonaOl(u, d.xona, d.tomon);
  const f = (await q('SELECT mime, baytlar FROM hk_fayl WHERE xona = $1 AND id = $2', [X.xona, id(d.id)])).rows[0];
  if (!f) throw new S.Xato('Rasm topilmadi.');
  return { url: 'data:' + f.mime + ';base64,' + f.baytlar.toString('base64') };
}
// sinovni boshidan boshlash: eski sinov yozuvlari o'chmaydi, yangi bo'sh xona ochiladi
async function hkSinovYangi([kodSes]) {
  const u = await kir(kodSes); if (!u.admin) throw new S.Xato('Sinovni faqat direktor boshlaydi.');
  const n = Number((await sinovXona()).slice(6)) + 1;
  await xabarQosh(pool, { xona: 'sinov-' + n, kim: 't' }, u, { matn: 'Sinov boshidan boshlandi.', usul: 'tizim' });
  return { ok: true };
}
// ---------------------------------------------------------------- 🔑 Claude kaliti — faqat direktor; kalitning o'zi hech qachon qaytarilmaydi
async function admin(kodSes) { const u = await kir(kodSes); if (!u.admin) throw new S.Xato('Bu bo\'lim faqat direktor uchun.'); return u; }
async function hkKalitHolat([kodSes]) { await admin(kodSes); return { bor: C.bor(), sarf: await C.sarf() }; }
async function hkKalitQoy([kodSes, kalit]) {
  await admin(kodSes); kalit = s(kalit);
  if (!C.KALIT_RE.test(kalit)) throw new S.Xato('Bu kalitga o\'xshamaydi. Kalit «sk-ant-» bilan boshlanadi, uni to\'liq nusxalang.');
  try { await C.kalitSina(kalit); } catch (e) { throw new S.Xato('Kalit qabul qilinmadi: ' + C.sabab(e)); }
  if (!C.kalitYoz(kalit)) throw new S.Xato('Kalit saqlanmadi.');
  return Object.assign({ ok: true }, await C.gapSina(bugun()));
}

// ---------------------------------------------------------------- 🎤 ovoz → matn (iPhone). Matn yozish katagiga tushadi, odam o'qib, o'zi yuboradi
async function hkOvoz([kodSes, d]) {
  await kir(kodSes);
  try { return { matn: await OV.matnga((d || {}).ovoz) }; } catch (e) { if (e && e.hk) throw new S.Xato(e.message); throw e; }
}
async function hkOvozKalit([kodSes, kalit]) {
  await admin(kodSes); kalit = s(kalit);
  if (!OV.ochiq()) throw new S.Xato('Ovozni ulash hali ochilmagan.');
  if (!OV.KALIT_RE.test(kalit)) throw new S.Xato('Bu kalitga o\'xshamaydi. ElevenLabs kaliti «sk_» bilan boshlanadi, uni to\'liq nusxalang.');
  try { await OV.kalitSina(kalit); } catch (e) { throw new S.Xato('Kalit qabul qilinmadi: ' + (e && e.hk ? e.message : 'xato')); }
  if (!OV.kalitYoz(kalit)) throw new S.Xato('Kalit saqlanmadi.');
  return { ok: true };
}

module.exports = { hkHolat, hkSoni, hkYubor, hkQaror, hkBajardim, hkAniqla, hkTuzat, hkQolda, hkRasm, hkSinovYangi, hkKalitHolat, hkKalitQoy, hkOvoz, hkOvozKalit };
Object.defineProperty(module.exports, '_ichki', { value: { kiraOladi, tahlil, HUQUQ }, enumerable: false });
