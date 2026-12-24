#!/usr/bin/env node
// AKS TIZIM — ilova serveri (Fastify). Nginx 80 → 127.0.0.1:3000.
//   GET  /            — xodimlar ilovasi (?k=KOD), Index.html serverdan
//   POST /api/rpc     — {fn, args}: serverda bor amal — shu yerda; yo'q bo'lsa — eski tizim ko'prigi
//   GET  /api/holat   — server holati (JSON)
// Tizim muallifi va yaratuvchisi: Kamoliddin Naqiyev
'use strict';
const fastify = require('fastify')({ logger: false, bodyLimit: 64 * 1024 * 1024, trustProxy: true });
const env = require('../lib/env');
const { q, pool, redis } = require('../lib/db');
const S = require('./sessiya');
const A = require('./amallar');
const koprik = require('./koprik');
const kesh = require('./kesh');
const tetik = require('../lib/kozgu_tetik');
const ui = require('./ui');
const IK = require('../lib/ikki_yozuv');   // 3-bosqich: ikki tomonlama yozish (bayroq o'chiq bo'lsa hech narsa qilmaydi)

const VERSIYA = (() => { try { return require('fs').readFileSync(__dirname + '/../.versiya', 'utf8').trim().slice(0, 7); } catch (e) { return 'dev'; } })();

function jurnal(fn, qayerda, ms, ok, xato) {
  q('INSERT INTO rpc_jurnal (fn, qayerda, ms, ok, xato) VALUES ($1,$2,$3,$4,$5)', [fn.slice(0, 80), qayerda, ms, ok, xato ? String(xato).slice(0, 300) : null]).catch(() => {});
}

// ---------- ilova sahifasi
fastify.get('/', async (req, reply) => {
  const kod = String(req.query.k || '').trim();
  reply.type('text/html; charset=utf-8');
  reply.header('Cache-Control', 'no-store, no-cache, must-revalidate');   // 25.10: brauzer sahifaning eski nusxasini saqlab qolmasin (iPhone'da «Kirish taqiqlangan» eski nusxasi chiqaverardi)
  if (!kod) return ui.KIRISH;                       // o'rnatilgan ilova ikonasi: saqlangan kod bilan qayta ochiladi
  const user = await S.xodimKod(kod);
  // 25.10: parol tanlab topishning oldini olish — bitta IP dan 15 daqiqada 20 ta noto'g'ri urinish
  const ip = String(req.ip || '').slice(0, 45);
  if (!user) {
    try { const n = await redis.incr('kirx:' + ip); if (n === 1) await redis.expire('kirx:' + ip, 900); if (n > 20) return ui.KOP; } catch (e) { }
    return ui.TAQIQ;
  }
  try { await redis.del('kirx:' + ip); } catch (e) { }
  // 25.10: kod qo'lda terilganda bosh harf/bo'sh joy bilan kelishi mumkin (api/sessiya.js xodimKod) —
  // sahifa va telefon xotirasiga JADVALDAGI haqiqiy kod tushsin, aks holda keyingi so'rovlar mos kelmaydi.
  if (user.kod && user.kod !== kod) {
    const q2 = Object.keys(req.query || {}).filter(z => z !== 'k').map(z => '&' + encodeURIComponent(z) + '=' + encodeURIComponent(String(req.query[z]))).join('');
    reply.code(302).header('Location', '/?k=' + encodeURIComponent(user.kod) + q2);
    return '';
  }
  // 👁 ko'rish rejimi (&sifat=ID, Kod.gs doGet v9.6): faqat direktor; sahifa xodim ismi va huquqlari (+ «sifat=ID») bilan — har so'rov sifatida() orqali
  let sahifaUser = user;
  const sifat = String(req.query.sifat || '').trim();
  if (sifat && user.admin) { const SF = require('./sifat')._ichki; if (await SF.yoqilgan()) { const x = await SF.sifatXodim(sifat); if (x) sahifaUser = { fish: x.fish, huquq: x.huquq.concat(['sifat=' + x.id]) }; } }
  let html = ui.sahifa(sahifaUser, kod, String(req.query.b || '').replace(/[^0-9a-f]/gi, '').slice(0, 40));
  if (html === null) return ui.YOQ;
  return html;
});

// ---------- 🛠 tizim holati (03.11.2026) — /tizim-holati (nginx'da «/holat» band — u yerda nginx o'zi «server ishlayapti» qaytaradi). FAQAT direktor: kundalik tekshiruvlar SSH siz, istalgan kompyuter yoki telefondan (api/holat_sahifa.js)
async function direktorKod(req, reply) {
  const kod = String(req.query.k || '').trim(), ip = String(req.ip || '').slice(0, 45);
  reply.type('text/html; charset=utf-8').header('Cache-Control', 'no-store').header('X-Robots-Tag', 'noindex');
  try { if (Number(await redis.get('kirx:' + ip)) > 20) { reply.send(ui.KOP); return null; } } catch (e) { }
  const user = kod ? await S.xodimKod(kod) : null;
  if (!user || !user.admin) {   // '/' dagi kabi: noto'g'ri kod — tanlab topishga qarshi hisob
    try { const n = await redis.incr('kirx:' + ip); if (n === 1) await redis.expire('kirx:' + ip, 900); } catch (e) { }
    reply.code(403).send(ui.TAQIQ); return null;
  }
  return user;
}
const HS = require('./holat_sahifa');
fastify.get('/tizim-holati', async (req, reply) => { const u = await direktorKod(req, reply); if (!u) return reply; return HS.sahifa(u.kod); });
// 🧪 Undiruvchining oson oynasi (sinov, 11.12.2026) — /oson?k=KOD. HOZIRCHA FAQAT direktor ko'radi (direktorKod);
// undiruvchilarga ochish — direktorning alohida qarori bilan. Sahifa hech qanday qoidani o'zi hal qilmaydi: hammasi /api/rpc orqali, eski oynadagi amallar bilan.
fastify.get('/oson', async (req, reply) => { const u = await direktorKod(req, reply); if (!u) return reply;
  return ui.oson() || '<!DOCTYPE html><html lang="uz"><head><meta charset="utf-8"><title>AKS TIZIM</title></head><body style="font-family:Arial;padding:40px;text-align:center"><p>Oson oyna fayli (Oson.html) hali serverga yuklanmagan.</p></body></html>'; });
// 💬 Hisob-kitob oynasi (24.12.2026) — /hisob-kitob. Direktor yoki «hisob_kitob» huquqi borlar. Kodsiz ochilsa — telefonda saqlangan kirish kaliti bilan o'zi qayta ochiladi.
fastify.get('/hisob-kitob', async (req, reply) => {
  const kod = String(req.query.k || '').trim(), ip = String(req.ip || '').slice(0, 45);
  reply.type('text/html; charset=utf-8').header('Cache-Control', 'no-store').header('X-Robots-Tag', 'noindex').header('Referrer-Policy', 'no-referrer');
  if (!kod) return ui.HISOB_KIRISH;
  try { if (Number(await redis.get('kirx:' + ip)) > 20) return ui.KOP; } catch (e) { }
  const u = await S.xodimKod(kod);
  if (!u) { try { const n = await redis.incr('kirx:' + ip); if (n === 1) await redis.expire('kirx:' + ip, 900); } catch (e) { } reply.code(403); return ui.TAQIQ; }
  if (!require('./hisob_kitob')._ichki.kiraOladi(u)) { reply.code(403); return ui.HISOB_YOQ; }
  return ui.hisob(u.kod);
});
fastify.get('/tizim-holati/qism', async (req, reply) => {
  const u = await direktorKod(req, reply); if (!u) return reply;
  try { return await HS.qism(u, VERSIYA); } catch (e) { console.error('holat sahifasi:', e); return '<div class="xul xt">✖ Holatni yig\'ib bo\'lmadi<small>' + String(e.message).replace(/</g, '&lt;') + '</small></div>'; }
});

// ---------- ilova sifatida o'rnatish fayllari (manifest, belgi, sw)
const OCHIQ = { 'manifest.json': 'application/manifest+json', 'sw.js': 'text/javascript; charset=utf-8',
  'icon-192.png': 'image/png', 'icon-512.png': 'image/png', 'favicon.png': 'image/png',
  'icon-maskable-192.png': 'image/png', 'icon-maskable-512.png': 'image/png',
  // 13.11.2026: QR-kod va PDF ko'rish kutubxonalari o'z serverimizdan (avval cdnjs.cloudflare.com dan — u ochilmasa ilova sahifasi kutib qolardi). public/KUTUBXONALAR.txt
  'qrcode.min.js': 'text/javascript; charset=utf-8', 'pdf.min.js': 'text/javascript; charset=utf-8', 'pdf.worker.min.js': 'text/javascript; charset=utf-8' };   // 07.11.2026: Android dumaloq belgi uchun chetida joy qoldirilgan nusxa
const ochiqFayl = {};
for (const f of Object.keys(OCHIQ)) { try { ochiqFayl[f] = require('fs').readFileSync(__dirname + '/../public/' + f); } catch (e) {} }
// 🔐 ilova sahifasini qulflash uchun OCHIQ kalit (sir emas; maxfiy qismi faqat serverda — aks-index-kalit, deploy.sh 6a)
fastify.get('/index-kalit.txt', async (req, reply) => {
  reply.type('text/plain; charset=utf-8').header('Cache-Control', 'no-store');
  try { const t = require('fs').readFileSync('/opt/aks/private/index.pub', 'utf8').trim(); if (/^age1[0-9a-z]{58}$/.test(t)) return t + '\n'; } catch (e) { }
  reply.code(404); return 'kalit hali yasalmagan\n';
});

fastify.get('/:fayl', async (req, reply) => {
  const f = req.params.fayl;
  // 25.10: bosh ekrandagi yorliq (iPhone «Добавить на главный экран») kodni O'ZI bilan olib yursin.
  // Avval manifestdagi start_url «/» edi — yorliq kodsiz ochilardi va brauzer xotirasiga (localStorage) tayanardi;
  // iPhone'da o'rnatilgan ilovaning xotirasi Safari'nikidan alohida bo'lgani uchun «Kirish taqiqlangan» chiqib qolardi.
  if (f === 'manifest.json') {
    const kod = String(req.query.k || '').trim();
    if (kod && /^[A-Za-z0-9_-]{8,64}$/.test(kod)) {
      const m = JSON.parse(ochiqFayl[f].toString('utf8'));
      m.id = '/?k=' + kod; m.start_url = '/?k=' + kod;
      reply.type(OCHIQ[f]).header('Cache-Control', 'no-store');
      return JSON.stringify(m);
    }
  }
  if (!ochiqFayl[f]) { reply.code(404).type('text/plain; charset=utf-8'); return 'AKS TIZIM: topilmadi'; }
  reply.type(OCHIQ[f]).header('Cache-Control', f === 'sw.js' ? 'no-cache' : 'public, max-age=86400');
  return ochiqFayl[f];
});

// ---------- amallar
const XO = require('../lib/xato_ogoh');   // ⚠️ kutilmagan dastur xatosi → direktorga Telegram (13.11.2026)
fastify.post('/api/rpc', async (req, reply) => {
  const b = req.body || {};
  const fn = String(b.fn || '').replace(/[^A-Za-z0-9_]/g, '');
  const args = Array.isArray(b.args) ? b.args : [];
  const t0 = Date.now();
  if (!fn) return { ok: false, xato: 'Amal nomi yo\'q' };
  try {
    let r, qayerda;
    if (typeof A[fn] === 'function') {
      qayerda = 'server'; r = await IK.bilan(fn, () => A[fn](args));   // IK — kim yozdi (ikki tomonlama yozish jurnali uchun)
      if (A.YOZUV.has(fn)) { const kod = String(args[0] || '').split('|')[0]; if (kod) kesh.yozuvdanKeyin(kod).catch(() => {}); }   // serverdagi yozuv — xodimning tayyor javoblari eskirdi
    }
    else {
      qayerda = 'koprik';
      // eski tizimga faqat tirik sessiya bilan; kod «kod|tok» ko'rinishida keladi
      const u = await S.foydalanuvchi(args[0]);
      if (!u) throw new S.Xato('Sessiya tugagan — parolingizni qayta kiriting.');
      if (kesh.oqishmi(fn)) {
        const n = await kesh.oqi(u.kod, fn, args.slice(1));      // o'qish: keshdan (tayyor) yoki ko'prikdan
        r = n.r; qayerda = n.qayerda;
      } else {
        r = await koprik.chaqir(fn, u.kod, args.slice(1));        // yozuv: faqat ko'prik
        kesh.yozuvdanKeyin(u.kod).catch(() => {});                // xodimning tayyor javoblari eskirdi — qayta tayyorlanadi
        await tetik.yangilaKut(20000);                            // ko'zgu darhol yangilansin — serverdagi amallar yangi yozuvni ko'rsin
      }
    }
    jurnal(fn, qayerda, Date.now() - t0, true);
    return { ok: true, r: r === undefined ? null : r };
  } catch (e) {
    const xato = e && e.message ? e.message : String(e);
    jurnal(fn, typeof A[fn] === 'function' ? 'server' : 'koprik', Date.now() - t0, false, xato);
    if (!(e instanceof S.Xato)) console.error(new Date().toISOString(), fn, 'XATO:', xato);
    reply.code(200);
    // 13.11.2026: dastur xatosi (TypeError va b.) — direktorga darhol Telegram, xodimga inglizcha matn o'rniga tushunarli xabar (lib/xato_ogoh.js)
    if (XO.dasturmi(e)) { console.error(e.stack); XO.yubor(fn, e, args[0]).catch(() => {}); return { ok: false, xato: XO.MATN }; }
    return { ok: false, xato };
  }
});

// ---------- holat
// ---------- 📱 kirish: telefon + parol (01.11.2026) va «Parolimni unutdim» — sessiyasiz, IP bo'yicha cheklangan (api/kirish.js)
const KR = require('./kirish');
for (const [yol, fn] of [['/api/kirish', 'kirishTel'], ['/api/unutdim', 'unutdim']]) {
  fastify.post(yol, async (req, reply) => {
    reply.header('Cache-Control', 'no-store');
    const t0 = Date.now(), ip = String(req.ip || '').slice(0, 45);
    try { const r = await KR[fn](req.body || {}, ip); jurnal(fn, 'server', Date.now() - t0, true); return r; }
    catch (e) {
      const xato = e instanceof S.Xato ? e.message : 'Serverda xato. Birozdan keyin qayta urinib ko\'ring.';
      if (!(e instanceof S.Xato)) console.error(fn + ':', e);
      jurnal(fn, 'server', Date.now() - t0, false, e.message);
      return { ok: false, xato };
    }
  });
}

fastify.get('/api/holat', async () => {
  const out = { ok: true, versiya: VERSIYA, ilova: ui.versiya(), vaqt: new Date().toISOString(), koprik: koprik.bor(), ui: ui.indexBor() };   // ilova — Index.html talqini (ochiq sahifa shu bilan solishtiradi)
  try {
    out.baza = (await q('SELECT 1 AS ok')).rows[0].ok === 1;
    out.xodimlar = Number((await q(`SELECT count(*) FROM v_xodimlar WHERE holat='Ishlayapti'`)).rows[0].count);
    const y = (await q('SELECT boshlandi, holat, qatorlar FROM kozgu.yurishlar ORDER BY id DESC LIMIT 1')).rows[0];
    out.kozgu = y ? { vaqt: y.boshlandi, holat: y.holat, qatorlar: y.qatorlar } : null;
  } catch (e) { out.ok = false; out.baza = false; out.xato = e.message; }
  try { out.redis = (await redis.ping()) === 'PONG'; } catch (e) { out.ok = false; out.redis = false; }
  return out;
});

fastify.setNotFoundHandler((req, reply) => { reply.code(404).type('text/plain; charset=utf-8').send('AKS TIZIM: topilmadi'); });

async function main() {
  await fastify.listen({ port: env.appPort, host: '127.0.0.1' });
  kesh.boshla();
  require('./hujjat_yoz').boshla();   // Drive'ga ko'chmagan skanlar — har 15 daqiqada
  require('./xat_chiqar')._ichki.boshla();   // Drive'ga ko'chmagan xat PDF lari — har 15 daqiqada
  require('./bekor_yoz')._ichki.boshla();   // Drive'ga ko'chmagan bekor qilish hujjatlari — har 15 daqiqada
  require('./yurist_aloqa')._ichki.boshla();   // Drive'ga ko'chmagan yurist aloqa xatlari — har 15 daqiqada
  require('./kb_yoz')._ichki.boshla();   // Drive'ga ko'chmagan kelishuv hujjatlari — har 15 daqiqada
  // 06.11.2026: server ishga tushgach 3 daqiqadan keyin — «Shartnoma olmagan» + imzolangan skan → «Aktiv» (kunlik 06:40 ishini kutmasdan; bayroq vaqt_yondi:holat_skan)
  setTimeout(() => require('../lib/bayroq').vaqt('holat_skan').then(y => y && require('../lib/holat_skan').tuzat()).catch(e => console.error('holat_skan (ishga tushganda):', e.message)), 3 * 60000).unref();
  require('../lib/vaqt').boshla();   // ⏰ vaqt bo'yicha ishlar (eski triggerlar o'rni) — har daqiqada tekshiriladi, bayroq vaqt_yondi:<nom>
  require('../lib/mijoz_bot').boshla();   // 🤝 mijozlar boti (10.11.2026) — TG_MIJOZ_TOKEN bo'lmasa 30 s da bir qaraydi, xolos
  require('../lib/tg_poll').boshla();   // 📥 Telegram botdan yangiliklar (getUpdates) — bayroq yozuv_yondi:tg_kirish (aks-tg-kirish yoq); o'chiq bo'lsa 10 s da bir qaraydi
  console.log(`${new Date().toISOString()} AKS api ${VERSIYA} tinglayapti: 127.0.0.1:${env.appPort}`);
}
main().catch(e => { console.error('API ishga tushmadi:', e); process.exit(1); });

for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, async () => { try { await fastify.close(); await pool.end(); redis.disconnect(); } finally { process.exit(0); } });
