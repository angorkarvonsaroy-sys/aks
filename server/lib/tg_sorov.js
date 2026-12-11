// AKS TIZIM — 📨 DIREKTORGA SO'ROVLAR — TELEGRAMDA TUGMALAR BILAN (direktor talabi 11.12.2026:
// «har qanday tasdiqni bot orqali, tasdiqlash tugmasi bilan bera olishim kerak — ilovaga kirmasdan»).
// Shu kungacha tugmasiz («Javob — ilovada …») kelgan yoki umuman xabari bo'lmagan so'rovlar endi «✅ / ✖» tugmalari bilan keladi:
//   i<id>      — imzolanmagan ijarani bekor qilish (06l)                          → api/imzosiz_yoz.js ijaraImzosizJavob
//   s<id>      — xodim so'rovi (06i): xatni bekor qilish · shartnoma tahriri · taqiqdagi do'kon → api/tahrir_yoz.js monSorovJavob / topMalumotTasdiq
//   t<partiya> — ta'minot partiyasi (09)                                          → api/taminot_yoz.js taminotTasdiq
//   y<id>      — yuristga o'tkazish so'rovi (06b «Tasdiq kutilmoqda»)             → api/yurist_yoz.js yuristTasdiq
//   z<id>      — yurist ishini «undirib bo'lmadi» deb yopish (06b «Yopish so'ralgan») → api/yurist_yoz.js yuristTasdiq
//   b<id>      — shartnomani bekor qilish (06h «Tasdiq kutilmoqda», ikkala skan bilan) → api/bekor_yoz.js bekorTasdiq
//   d<id>      — kirim xat ijrosini tekshirish (11 «Tekshiruvda»)                 → api/devon_yoz.js devonTasdiq
// Qarorning o'zi — ilovadagi amalning AYNAN o'zi (direktor nomidan qisqa sessiya): tekshiruvlar, yozuvlar va xodimga xabar o'zgarmaydi.
// Har bosishda so'rov bazadan QAYTA o'qiladi: javob berilgan bo'lsa — «Allaqachon javob berilgan», tugmalar o'chadi.
// Xato bosishdan himoya: nimanidir BEKOR QILADIGAN, YOPADIGAN yoki QARZ YOZADIGAN tasdiqlar (i, s:xat_bekor, t, z, b — ilovada ortga qaytarib bo'lmaydi) ikkinchi «✅ Ha — …» tugmasini so'raydi
// («↩ Orqaga» bilan qaytiladi); rad etish doim sabab bilan (tayyor sabablar yoki «✍ Boshqa — yozaman»).
// Tugma yuborib bo'lmasa (bayroq o'chiq, direktorning Telegram'i yo'q, tg / tg_kirish o'chiq, xato) — AVVALGI matnli xabar ketadi (koprikTgYubor).
// Qaror ilovada chiqsa ham xabar yangilanadi va tugmalar o'chadi (qarorFon — amallar chaqiradi).
// /tasdiq (faqat direktor) — javob kutayotgan shu turdagi hamma so'rovlarni tugmalari bilan qayta yuboradi (avval tugmasiz kelganlari ham).
// Tugma kodlari: sv|A|<kalit> (tasdiq) · sv|Y|<kalit> («Ha» — ikkinchi bosish) · sv|R|<kalit> (sabablar) · sv|S|<kalit>|<n> (tayyor sabab)
//   · sv|W|<kalit> (sababni yozaman) · sv|B|<kalit> (orqaga). Redis: sv_matn:<kalit>, sv_tgx:<kalit> (30 kun), sv_nt / sv_ish (qisqa qulflar).
// Yoqilishi: yozuv_yondi:tg_sorov (standart yoniq) + tg + tg_kirish. O'chirish: «aks-bayroq» bilan tg_sorov ni o'chirish — xabarlar avvalgidek tugmasiz ketadi.
'use strict';
const { redis } = require('./db');
const TG = require('./telegram');
const TT = require('./tg_tasdiq');
const BQ = require('./bayroq');

const s = v => String(v == null ? '' : v);
const e = TT.esc;
const qisqa = (v, n) => { const t = s(v).replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const pul = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const KUN30 = 30 * 86400, KOP = 20;
// Telegram: fayl ostidagi izoh 1024 belgigacha, qaror yozilganda (tasdiqYangila) izoh + natija 1000 gacha — matn shundan oshmasin.
// HTML ni o'rtasidan kesib bo'lmaydi (yopilmagan teg bilan Telegram xabarni rad etadi): teg / belgi kodi butun qoladi, ochiq teglar yopiladi.
const MATN_MAX = 640, NATIJA_MAX = 280;
function sigdir(h, max) {
  h = s(h); if (h.length <= max) return h;
  const t = h.slice(0, max - 1).replace(/<[^>]*$/, '').replace(/&[a-z#0-9]*$/i, ''), ochiq = [];
  t.replace(/<(\/?)([a-z]+)[^>]*>/gi, (m, yop, teg) => { if (yop) ochiq.pop(); else ochiq.push(teg); return m; });
  return t + '…' + ochiq.reverse().map(g => '</' + g + '>').join('');
}
const JAVOB = '\n\nJavob: pastdagi tugmalar (yoki ilovada 👔 Direktor → Tasdiqlar).';
const ILOVA = 'Javob — ilovada 👔 Direktor → Tasdiqlar.';

// ---------------------------------------------------------------- so'rov turlari
const MAYDON = { fish: 'F.I.Sh.', pasport: 'Pasport', psana: 'Pasport sanasi', pmuddat: 'Pasport muddati', jshshir: 'JSHSHIR', tel: 'Telefon', tel2: 'Telefon 2', manzil: 'Manzil' };
function tahrirQatorlar(malumot) {   // 06i «Malumot» (JSON): f — [[maydon, eski, yangi]] yoki d — { maydon: qiymat }
  let j = null; try { j = JSON.parse(s(malumot)); } catch (er) { j = null; }
  if (!j || typeof j !== 'object') return [];
  const kop = (L, n) => L.length > n ? L.slice(0, n).concat(['… va yana ' + (L.length - n) + ' ta maydon (to\'lig\'i ilovada)']) : L;
  if (Array.isArray(j.f) && j.f.length) return kop(j.f.map(z => e(qisqa((z || [])[0], 30)) + ': ' + (s((z || [])[1]) ? e(qisqa(z[1], 40)) + ' → ' : '') + '<b>' + e(qisqa((z || [])[2], 60)) + '</b>'), 5);
  if (j.d && typeof j.d === 'object') return kop(Object.keys(j.d).map(k => e(MAYDON[k] || k) + ': <b>' + e(qisqa(typeof j.d[k] === 'object' ? JSON.stringify(j.d[k]) : j.d[k], 60)) + '</b>'), 5);
  return [];
}
const sorovlarYangi = () => { const QY = require('../api/qadam_yoz')._ichki; return QY.sorovlar(QY.SOR_V); };
const hammasi = (x, L) => { Object.defineProperty(x, 'L', { value: L, enumerable: false }); return x; };   // 06i ning hamma qatori — ma'lumot topshirig'ini topish uchun
// «malumot|<shartnoma>|<maydon>» topshirig'i shu so'rovni kutayotgan bo'lsa — qaror topshiriq orqali (u ham yopiladi), ilovadagi 📌 Topshiriqlar kabi
async function malumotTopshiriq(so) {
  const TP = require('../api/topshiriq_yoz')._ichki, TY = require('../api/tahrir_yoz')._ichki;
  const Sr = so.L || (await sorovlarYangi()).L;
  const T = (await TP.topRowsYangi(TP.TOP_V)).L.filter(t => s(t.kalit).indexOf('malumot|' + so.kalit + '|') === 0 && (t.holati === 'Jarayonda' || t.holati === 'Tekshiruvda'));
  for (const t of T) { const m = TY.topMlSorov(Sr, t); if (m && s(m.id) === s(so.id)) return t; }
  return null;
}
const yuOl = async id => (await require('./jurnallar').yuIshlar()).find(z => s(z.id) === s(id)) || null;
const yuKim = x => (x.fish || x.dokon) ? ' (' + [x.fish, x.dokon].filter(Boolean).map(e).join(', ') + ')' : '';
const devonIjro = x => { try { return JSON.parse(x.ijro || '{}') || {}; } catch (er) { return {}; } };
function partiyaYig(partiya, R) {   // 09 qatorlaridan bitta partiya: kutayotgan pozitsiyalar
  const K = R.filter(z => z.holati === 'Kutilmoqda');
  return { partiya: s(partiya), taminotchi: (K[0] || R[0] || {}).taminotchi || '', soni: K.length, jami: K.reduce((a, z) => a + (Number(z.summa) || 0), 0),
    nomlar: K.map(z => ({ nom: z.nom, summa: z.summa })), holati: K.length ? 'Kutilmoqda' : s((R[0] || {}).holati) || 'yopilgan', kim: '' };
}

const TUR = {
  i: {
    nom: 'Imzolanmagan ijarani bekor qilish',
    ol: async id => (await require('../api/imzosiz_yoz')._ichki.imzSorovlarYangi()).L.find(z => s(z.id) === s(id)) || null,
    kutmoqda: x => x.holati === 'Kutilmoqda',
    holat: x => s(x.holati) + (x.javobKim ? ' (' + x.javobKim + (x.javobVaqt ? ', ' + x.javobVaqt : '') + ')' : ''),
    matn: x => '📨 <b>Direktorga so\'rov</b> — ' + e(x.kim) + ': imzolanmagan ijarani bekor qilish <b>' + e(x.no) + '</b> (' + e(qisqa(x.fish, 60)) + ', ' + e(x.dokon) + ')\n«' + e(qisqa(x.sabab, 300)) + '»\n'
      + '✅ bossangiz — shartnoma bekor bo\'ladi, do\'kon bo\'shaydi, xodimga xabar ketadi.',
    ikki: () => '✅ Ha — ijarani bekor qilaman',
    sabab: () => ['Ijarachi bilan yana gaplashing', 'Shartnomani imzolating', 'Sabab asosli emas'],
    amal: (kodSes, id, ha, izoh) => require('../api/imzosiz_yoz').ijaraImzosizJavob([kodSes, id, ha, izoh]),
  },
  s: {
    nom: 'Xodim so\'rovi',
    ol: async id => { const R = await sorovlarYangi(); const x = R.L.find(z => s(z.id) === s(id)); return x ? hammasi(x, R.L) : null; },
    kutmoqda: x => x.holati === 'Kutilmoqda',
    holat: x => s(x.holati) + (x.javobKim ? ' (' + x.javobKim + (x.javobVaqt ? ', ' + x.javobVaqt : '') + ')' : ''),
    matn: x => {
      const bosh = '📨 <b>Direktorga so\'rov</b> — ' + e(x.kim) + ': ';
      if (x.tur === 'xat_bekor') return bosh + 'Xatni bekor qilish <b>' + e(x.kalit) + '</b>\n«' + e(qisqa(x.sabab, 300)) + '»\n✅ bossangiz — xat bekor qilinadi.';
      if (x.tur === 'tahrir') { const Q = tahrirQatorlar(x.malumot);
        return bosh + 'Shartnoma tahriri <b>' + e(x.kalit) + '</b>' + (x.mijoz ? ' · ' + e(x.mijoz) : '') + (Q.length ? '\n' + Q.join('\n') : '') + '\n«' + e(qisqa(x.sabab, 200)) + '»\n✅ bossangiz — o\'zgarish bazaga yoziladi.'; }
      if (x.tur === 'taqiq_sotuv') { let mj = {}; try { mj = JSON.parse(s(x.malumot)) || {}; } catch (er) { mj = {}; }
        return '⛔ <b>Taqiqdagi do\'konni sotishga ruxsat so\'ralmoqda</b>\nXodim: <b>' + e(x.kim) + '</b>\nDo\'kon: <b>' + e(x.kalit) + '</b>\nMijoz: <b>' + e(mj.fish || '—') + '</b>\nSabab: «' + e(qisqa(x.sabab, 250)) + '»\n'
          + '✅ bossangiz — shu xodim shu mijozga bitta shartnoma tuza oladi.'; }
      return bosh + e(x.tur) + ' <b>' + e(x.kalit) + '</b>\n«' + e(qisqa(x.sabab, 300)) + '»';
    },
    ikki: x => x.tur === 'xat_bekor' ? '✅ Ha — xatni bekor qilaman' : '',
    sabab: x => x.tur === 'xat_bekor' ? ['Xat yuborilsin — bekor qilinmaydi', 'Sabab asosli emas', 'Avval menga qo\'ng\'iroq qiling']
      : x.tur === 'tahrir' ? ['Ma\'lumot noto\'g\'ri', 'Hujjat bilan tasdiqlang', 'Sabab yetarli emas'] : ['Bu do\'kon sotilmaydi', 'Sabab asosli emas'],
    amal: async (kodSes, id, ha, izoh, x) => {
      const TY = require('../api/tahrir_yoz');
      if (x && x.tur === 'tahrir') {
        let t = null; try { t = await malumotTopshiriq(x); } catch (er) { console.error('sorov tg (ma\'lumot topshirig\'i):', er.message); t = null; }
        if (t) return TY.topMalumotTasdiq([kodSes, t.id, ha, izoh]);
      }
      return TY.monSorovJavob([kodSes, id, ha, izoh]);
    },
  },
  t: {
    nom: 'Ta\'minot',
    ol: async partiya => { const TM = require('../api/taminot_yoz')._ichki; const R = (await TM.qatorlarYangi(TM.TAM_V)).filter(z => z.partiya === s(partiya)); return R.length ? partiyaYig(partiya, R) : null; },
    kutmoqda: x => x.soni > 0,
    holat: x => s(x.holati),
    matn: x => '📦 <b>Ta\'minot</b>' + (x.kim ? ' — ' + e(x.kim) : '') + ': <b>' + e(x.partiya) + '</b> (' + e(x.taminotchi) + '), ' + x.soni + ' pozitsiya, <b>' + pul(x.jami) + '</b> so\'m.'
      + ((x.nomlar || []).length ? '\n' + x.nomlar.slice(0, 6).map(z => '• ' + e(qisqa(z.nom, 40)) + ' — ' + pul(z.summa)).join('\n') + (x.nomlar.length > 6 ? '\n… va yana ' + (x.nomlar.length - 6) + ' ta (to\'lig\'i ilovada)' : '') : '')
      + '\n✅ bossangiz — tasdiqlanadi va ta\'minotchi qarziga qo\'shiladi.',
    ikki: () => '✅ Ha — tasdiqlayman, qarzga qo\'shilsin',   // tasdiqlangan partiyani ilovada ortga qaytarib bo'lmaydi
    sabab: () => ['Narx qimmat', 'Miqdor noto\'g\'ri', 'Bu xarid kelishilmagan', 'Hujjati yo\'q'],
    amal: (kodSes, id, ha, izoh) => require('../api/taminot_yoz').taminotTasdiq([kodSes, id, ha, izoh]),
  },
  y: {
    nom: 'Yuristga o\'tkazish',
    ol: yuOl,
    kutmoqda: x => x.holati === 'Tasdiq kutilmoqda',
    holat: x => s(x.holati),
    matn: x => '⚖ <b>Yuristga o\'tkazish so\'rovi</b> — <b>' + e(x.no) + '</b>' + yuKim(x) + '\nSo\'radi: ' + e(x.undiruvchi || '—') + (x.sorovVaqt ? ', ' + e(x.sorovVaqt) : '')
      + '\n«' + e(qisqa(x.sorovSabab, 350)) + '»\n✅ bossangiz — ish yuristga o\'tadi, yuristga xabar ketadi.',
    ikki: () => '',
    sabab: () => ['Yana undirishga harakat qiling', 'Hujjatlar to\'liq emas', 'Mijoz to\'lashga va\'da bergan'],
    amal: (kodSes, id, ha, izoh) => require('../api/yurist_yoz').yuristTasdiq([kodSes, id, ha, izoh]),
  },
  z: {
    nom: 'Yurist ishini yopish',
    ol: yuOl,
    kutmoqda: x => x.holati === 'Yopish so\'ralgan',
    holat: x => s(x.holati),
    matn: x => '⚖ <b>Ishni yopish so\'rovi — «undirib bo\'lmadi»</b> — <b>' + e(x.no) + '</b>' + yuKim(x) + '\nYurist: ' + e(x.yurist || '—')
      + '\n«' + e(qisqa(x.yopishSabab, 350)) + '»\n✅ bossangiz — ish «undirib bo\'lmadi» deb yopiladi.',
    ikki: () => '✅ Ha — ishni yopaman',
    sabab: () => ['Undirishni davom ettiring', 'Sabab yetarli emas', 'MIB orqali harakat qiling'],
    amal: (kodSes, id, ha, izoh) => require('../api/yurist_yoz').yuristTasdiq([kodSes, id, ha, izoh]),
  },
  b: {
    nom: 'Shartnomani bekor qilish',
    ol: async id => (await require('../api/bekor_yoz')._ichki.bekorJurnalYangi()).find(z => s(z.id) === s(id)) || null,
    kutmoqda: x => x.holati === 'Tasdiq kutilmoqda' && x.shablon !== 'XARIDOR',   // «Xaridor tashabbusi» — direktorning o'zi yakunlaydi (api/bekor_xaridor.js), tasdiq so'rovi emas
    holat: x => s(x.holati) + (x.tKim ? ' (' + x.tKim + (x.tVaqt ? ', ' + x.tVaqt : '') + ')' : ''),
    matn: x => '🚫 <b>Shartnomani bekor qilish so\'rovi</b> — <b>' + e(x.no) + '</b> (' + [x.tur, x.fish, x.dokon].filter(Boolean).map(e).join(', ') + ')\nBuyruq: ' + e(x.raqam) + (x.sana ? ', ' + e(x.sana) : '')
      + '\n«' + e(qisqa(x.sabab, 200)) + '»\nShartnoma: ' + pul(x.jami) + ' · to\'langan: ' + pul(x.tolangan) + ' · jarima: ' + pul(x.jarima) + ' · qaytariladi: ' + pul(x.qaytar) + '\nSo\'radi: ' + e(x.kim || '—')
      + '\nBuyruq va xabarnoma skanlari yuklangan. ✅ bossangiz — shartnoma bekor bo\'ladi, do\'kon bo\'shaydi.',
    fayl: async x => {   // imzolangan buyruq va yetkazilgan xabarnoma skanlari (06d, Faol) — oxirgisi ostida tugmalar
      let H = [];   // Google'dan yangi (hozirgina yuklangan skan ko'zguda hali bo'lmasligi mumkin); o'qilmasa — ko'zgu
      try { H = await require('../api/qadam_hujjat')._ichki.hjYangi(); } catch (er) { H = await require('./jurnallar').hujjatJurnal(); }
      H = H.filter(h => h.no === x.no && h.holati === 'Faol');
      return ['BEKOR_BUYRUQ', 'BEKOR_XABARNOMA'].map(t => { const L = H.filter(h => h.turi === t); return L.length ? L[L.length - 1] : null; }).filter(Boolean).map(h => ({ hj: h.id }));
    },
    ikki: () => '✅ Ha — shartnomani bekor qilaman',
    sabab: () => ['Hujjatlar to\'liq emas', 'Mijoz bilan yana gaplashing', 'Hisob-kitob noto\'g\'ri', 'Sabab asosli emas'],
    amal: (kodSes, id, ha, izoh) => require('../api/bekor_yoz').bekorTasdiq([kodSes, id, ha, izoh]),
  },
  d: {
    nom: 'Kirim xat ijrosi',
    ol: async id => (await require('../api/devon_yoz')._ichki.devonRowsYangi()).L.find(z => s(z.id) === s(id) && z.turi === 'Kirim') || null,
    kutmoqda: x => x.holati === 'Tekshiruvda',
    holat: x => s(x.holati),
    matn: x => { const Jx = devonIjro(x), t = (Jx.top || {})[x.ijrochi] || {}, yoq = (x.yordam || []).filter(f => !(Jx.top || {})[f]);
      return '📮 <b>Kirim xat №' + e(x.tartib) + '</b> (' + e(qisqa(x.tashkilot, 80)) + ') — ijro tekshiruvga topshirildi\nIjrochi: <b>' + e(x.ijrochi) + '</b>' + (t.v ? ', ' + e(t.v) : '') + (x.muddat ? ' · muddat: ' + e(x.muddat) : '')
        + (x.mazmun ? '\nXat: ' + e(qisqa(x.mazmun, 100)) : '') + (x.rez ? '\nRezolyutsiya: ' + e(qisqa(x.rez, 100)) : '')
        + (t.jr ? '\nJavob xati: №' + e(t.jr) + (t.js ? ' (' + e(t.js) + ')' : '') : '') + (t.h ? '\nHisobot: «' + e(qisqa(t.h, 180)) + '»' : '')
        + (yoq.length ? '\n⚠ Yordamchi hali yuklamagan: ' + yoq.map(e).join(', ') : '')
        + '\n✅ bossangiz — xat «Ijro etildi» bo\'ladi; ↩ — ijrochiga qaytadi.'; },
    fayl: async x => { const t = (devonIjro(x).top || {})[x.ijrochi] || {}; return t.f ? [{ f: t.f }] : []; },
    tugma: ['✅ Qabul qilaman', '↩ Qaytarish'],
    ikki: () => '',
    sabab: () => ['Ijro to\'liq emas', 'Javob xati kerak', 'Hujjat ilova qilinmagan', 'Qayta ko\'rib chiqing'],
    amal: (kodSes, id, ha, izoh) => require('../api/devon_yoz').devonTasdiq([kodSes, id, ha, izoh]),
    ha: 'Qabul qilindi', yoq: 'Qaytarildi', yoqBelgi: '↩',
  },
};
const turi = kalit => TUR[s(kalit).charAt(0)] || null;
const idsi = kalit => s(kalit).slice(1);

// ---------------------------------------------------------------- tugmalar
const klav = (kalit, T) => { const L = (T && T.tugma) || ['✅ Tasdiqlayman', '✖ Rad etish'];
  return { inline_keyboard: [[{ text: L[0], callback_data: 'sv|A|' + kalit }, { text: L[1], callback_data: 'sv|R|' + kalit }]] }; };
const klavHa = (kalit, matn) => ({ inline_keyboard: [[{ text: matn, callback_data: 'sv|Y|' + kalit }], [{ text: '↩ Orqaga', callback_data: 'sv|B|' + kalit }]] });
const klavSabab = (kalit, T, x) => ({ inline_keyboard: T.sabab(x).map((z, i) => [{ text: ((T.yoqBelgi || '✖') + ' ' + z), callback_data: 'sv|S|' + kalit + '|' + i }])
  .concat([[{ text: '✍ Boshqa — yozaman', callback_data: 'sv|W|' + kalit }], [{ text: '↩ Orqaga', callback_data: 'sv|B|' + kalit }]]) });

async function yoqilgan() { try { return !!(await BQ.yozuv('tg_sorov')) && !!(await TG.serverda('koprikTopTasdiqTg')); } catch (er) { return false; } }

// ---------------------------------------------------------------- yuborish (so'rov yaratilgach yoki /tasdiq). Qaytaradi havola yoki ''.
// eski — tugma yuborib bo'lmasa ketadigan avvalgi matn (bo'sh bo'lsa — hech narsa: avval ham xabar bo'lmagan);
// x — so'rov qatori (berilmasa bazadan o'qiladi); chatlar — faqat shu chat(lar)ga (/tasdiq).
async function yubor(kod, kalit, eski, x, chatlar) {
  kalit = s(kalit);
  const eskiYol = async () => { if (s(eski)) { try { await require('../api/koprik').chaqir('koprikTgYubor', kod, [s(eski)]); } catch (er) { console.error('sorov tg (eski yo\'l):', er.message); } } return ''; };
  const T = turi(kalit), id = idsi(kalit);
  if (!T || !id || !(await yoqilgan())) return eskiYol();
  let C = [], cap = '', F = [];
  try {
    C = chatlar && chatlar.length ? chatlar.map(s) : await TT.adminChatlar();
    if (!C.length) return eskiYol();
    if (!x) x = await T.ol(id);
    if (!x || !T.kutmoqda(x)) return eskiYol();
    cap = sigdir(T.matn(x), MATN_MAX);
    if (T.fayl) { try { F = await T.fayl(x); } catch (er) { console.error('sorov tg (fayl) ' + kalit + ':', er.message); F = []; } }
  } catch (er) { console.error('sorov tg (tayyorlash) ' + kalit + ':', er.message); return eskiYol(); }
  const ctx = TT.haqiqiy(), R = [];
  for (const chat of C) {
    try { const r = await TT.faylYubor(ctx, chat, F, cap + JAVOB, klav(kalit, T), T.nom); if (r && r.ref) R.push(r.ref); }
    catch (er) { console.error('sorov tg ' + chat + ':', er.message); }
  }
  if (!R.length) return eskiYol();
  let ref = R.join(' ');
  try {   // avvalgi xabar(lar) ham esda qoladi (qayta yuborilgan bo'lsa) — qaror chiqqach hammasi yangilanadi
    const old = s(await redis.get('sv_tgx:' + kalit));
    ref = (old ? old.split(/\s+/) : []).concat(R).filter((v, i, a) => v && a.indexOf(v) === i).slice(-8).join(' ');
    await redis.set('sv_matn:' + kalit, cap, 'EX', KUN30); await redis.set('sv_tgx:' + kalit, ref, 'EX', KUN30); await redis.del('sv_nt:' + kalit);
  } catch (er) { console.error('sorov tg (redis) ' + kalit + ':', er.message); }
  return ref;
}
const yuborFon = (kod, kalit, eski, x) => { yubor(kod, kalit, eski, x).catch(er => console.error('sorov tg yubor:', er.message)); };

// ---------------------------------------------------------------- qaror chiqqach (ilovadan yoki botdan): xabar(lar) yangilanadi, tugmalar o'chadi
async function natija(kalit, natijaMatn) {
  kalit = s(kalit);
  let ref = '', cap = '';
  try { ref = s(await redis.get('sv_tgx:' + kalit)); } catch (er) { return false; }
  if (!ref) return false;
  try { if (!(await redis.set('sv_nt:' + kalit, '1', 'EX', 60, 'NX'))) return true; } catch (er) { }   // ilova amali va tugma bir vaqtda chaqirsa — bittasi yangilaydi (ikkinchisiga ham «yangilandi»: tugmali xabar bor)
  try { cap = s(await redis.get('sv_matn:' + kalit)); } catch (er) { }
  cap = cap.replace(/\n[^\n]*✅ bossangiz — [^\n]*$/, '');
  try { await require('../api/tasdiq_qaror')._ichki.tasdiqYangila(TT.haqiqiy(), ref, qisqa(natijaMatn, NATIJA_MAX), cap); } catch (er) { console.error('sorov natija tg:', er.message); }
  try { await redis.del('sv_tgx:' + kalit); } catch (er) { }
  return true;
}
function qarorMatn(T, ha, kim, izoh, qosh) {
  return (ha ? '✅ ' + (T.ha || 'Tasdiqlandi') : (T.yoqBelgi || '✖') + ' ' + (T.yoq || 'Rad etildi')) + (kim ? ' — ' + s(kim) : '') + ', ' + TT.hozirDmyHm()
    + (!ha && s(izoh) ? ': «' + qisqa(izoh, 150) + '»' : '') + (ha && s(qosh) ? '. ' + qisqa(qosh, 160) : '');
}
// ilovadagi amallar chaqiradi (jim: xato amalga ta'sir qilmaydi). qaror — true: tugmali xabar bor edi va yangilandi (yoki shu daqiqada yangilanmoqda)
async function qaror(kalit, ha, kim, izoh, qosh) {
  try { const T = turi(kalit); if (!T) return false; return !!(await natija(kalit, qarorMatn(T, !!ha, kim, izoh, qosh))); } catch (er) { return false; }
}
function qarorFon(kalit, ha, kim, izoh, qosh) { qaror(kalit, ha, kim, izoh, qosh).catch(() => {}); }

// ---------------------------------------------------------------- qaror: ilovadagi amal, direktor nomidan (qisqa sessiya)
async function bajar(u, kalit, ha, izoh, x) {
  const T = turi(kalit); if (!T) throw new Error('So\'rov turi noma\'lum.');
  const S = require('../api/sessiya'), tok = await S.sessiyaOch(u.kod);
  try { return await T.amal(u.kod + '|' + tok, idsi(kalit), !!ha, s(izoh), x); }
  finally { try { await redis.del('ses:' + tok); } catch (er) { } }
}
// bitta so'rov bo'yicha bir vaqtda bitta qaror (tugma ikki marta bosilsa)
async function navbat(kalit, ish) {
  let bor = true; try { bor = !!(await redis.set('sv_ish:' + kalit, '1', 'EX', 90, 'NX')); } catch (er) { bor = true; }
  if (!bor) { const z = new Error('Bu so\'rov bo\'yicha qaror hozir bajarilmoqda — bir oz kuting.'); z.band = true; throw z; }
  try { return await ish(); } finally { try { await redis.del('sv_ish:' + kalit); } catch (er) { } }
}

// ---------------------------------------------------------------- tugmalar (lib/tg_kirish.js chaqiradi). h — { javobla, klavQoy, yubor }
async function tugma(ctx, cb, d, h) {
  const amal = d[1], kalit = s(d[2]), T = turi(kalit), id = idsi(kalit), tur0 = 'sv|' + amal;
  const chat = cb.message && cb.message.chat ? s(cb.message.chat.id) : '', msg = cb.message ? cb.message.message_id : 0;
  const u = await TT.tgXodim(cb.from && cb.from.id);
  if (!u || !u.admin) { await h.javobla(ctx, cb, 'Bu tugma faqat direktor uchun.'); return { tur: tur0, nima: kalit, natija: 'direktor emas' }; }
  if (!T || !id) { await h.javobla(ctx, cb, 'So\'rov topilmadi.'); return { tur: tur0, kim: u.fish, nima: kalit, natija: 'tur noma\'lum' }; }
  try {
    const x = await T.ol(id);
    if (!x) { await h.javobla(ctx, cb, 'So\'rov topilmadi.'); await h.klavQoy(ctx, chat, msg); return { tur: tur0, kim: u.fish, nima: kalit, natija: 'topilmadi' }; }
    if (!T.kutmoqda(x)) { await h.javobla(ctx, cb, 'Allaqachon javob berilgan: ' + T.holat(x)); await h.klavQoy(ctx, chat, msg); return { tur: tur0, kim: u.fish, nima: kalit, natija: 'allaqachon' }; }
    const qaror = async (ha, izoh) => {
      if (ctx.quruq) { ctx.log.push({ yozuv: 'SO\'ROV ' + (ha ? '✅' : '✖ «' + izoh + '»') + ' ' + kalit + ' (' + T.nom + ') — ' + u.fish }); return { tur: tur0, kim: u.fish, nima: kalit, natija: '(quruq)' }; }
      let shuXabar = false; try { shuXabar = s(await redis.get('sv_tgx:' + kalit)).split(/\s+/).some(r => new RegExp(':' + chat.replace(/[^\w-]/g, '') + ':' + msg + '$').test(r)); } catch (er) { }
      const r = await navbat(kalit, () => bajar(u, kalit, ha, izoh, x));
      const nm = qarorMatn(T, ha, u.fish, izoh, (r || {}).natija);
      await h.javobla(ctx, cb, ha ? '✅ ' + (T.ha || 'Tasdiqlandi') : (T.yoqBelgi || '✖') + ' ' + (T.yoq || 'Rad etildi'));
      await natija(kalit, nm).catch(() => {});
      if (!shuXabar) { await h.klavQoy(ctx, chat, msg); await h.yubor(ctx, chat, '<b>' + e(nm) + '</b>').catch(() => {}); }   // bu xabar esda yo'q edi (masalan Redis tozalangan) — tugmalar shu yerda o'chadi
      return { tur: tur0, kim: u.fish, nima: kalit, natija: (ha ? '✅ ' : '✖ ' + izoh + ' ') + s((r || {}).natija).slice(0, 80) };
    };
    if (amal === 'A') {
      const ha2 = T.ikki(x);
      if (ha2) { await h.klavQoy(ctx, chat, msg, klavHa(kalit, ha2)); await h.javobla(ctx, cb, 'Ishonchingiz komilmi? Xabar ostidagi «✅ Ha» ni bosing.'); return { tur: tur0, kim: u.fish, nima: kalit, natija: 'ikkinchi bosish so\'raldi' }; }
      return await qaror(true, '');
    }
    if (amal === 'Y') return await qaror(true, '');
    if (amal === 'R') { await h.klavQoy(ctx, chat, msg, klavSabab(kalit, T, x)); await h.javobla(ctx, cb, 'Sababni tanlang'); return { tur: tur0, kim: u.fish, nima: kalit, natija: 'sabab tugmalari' }; }
    if (amal === 'B') { await h.klavQoy(ctx, chat, msg, klav(kalit, T)); await h.javobla(ctx, cb, ''); return { tur: tur0, kim: u.fish, nima: kalit, natija: 'orqaga' }; }
    if (amal === 'S') {
      const sab = T.sabab(x)[Number(d[3])]; if (!sab) { await h.javobla(ctx, cb, 'Sabab topilmadi'); return { tur: tur0, kim: u.fish, nima: kalit, natija: 'sabab topilmadi' }; }
      return await qaror(false, sab);
    }
    if (amal === 'W') {
      if (!ctx.quruq) await redis.set('tg_tsw:' + chat, JSON.stringify({ sv: kalit }), 'EX', 1800); else ctx.log.push({ yozuv: 'tg_tsw:' + chat + ' ← sv ' + kalit });
      await h.javobla(ctx, cb, 'Sababini yozing');
      await h.yubor(ctx, chat, '✍ <b>' + e(T.nom) + '</b> — rad etish sababini yozing (shu xabarga javob qilib, kamida 5 belgi):', { force_reply: true });
      return { tur: tur0, kim: u.fish, nima: kalit, natija: 'sabab so\'raldi' };
    }
    return { tur: tur0, kim: u.fish, nima: kalit, natija: 'noma\'lum amal' };
  } catch (er) {
    await h.javobla(ctx, cb, '⚠ ' + er.message);
    if (!er.band) await h.yubor(ctx, chat, '⚠ ' + e(er.message)).catch(() => {});
    return { tur: tur0, kim: u.fish, nima: kalit, natija: '⚠ ' + er.message };
  }
}
// «✍ Boshqa — yozaman» dan keyin yozilgan sabab
async function radMatn(ctx, m, chat, matn, kalit, h) {
  let kim = ''; kalit = s(kalit);
  try {
    const u = await TT.tgXodim(m.from && m.from.id); if (!u || !u.admin) throw new Error('Bu so\'rovga faqat direktor javob beradi.'); kim = u.fish;
    const T = turi(kalit); if (!T) throw new Error('So\'rov topilmadi.');
    if (s(matn).trim().length < 5) throw new Error('Sabab juda qisqa (kamida 5 belgi) — qaytadan «' + ((T.tugma || [])[1] || '✖ Rad etish') + '» ni bosing.');
    const x = await T.ol(idsi(kalit)); if (!x) throw new Error('So\'rov topilmadi.');
    if (!T.kutmoqda(x)) throw new Error('Bu so\'rovga allaqachon javob berilgan: ' + T.holat(x));
    if (ctx.quruq) { ctx.log.push({ yozuv: 'SO\'ROV ✖ ' + kalit + ' «' + matn + '»' }); return { tur: 'sv sabab', kim, nima: kalit, natija: '(quruq)' }; }
    const izoh = s(matn).replace(/\s+/g, ' ').trim();
    await navbat(kalit, () => bajar(u, kalit, false, izoh, x));
    await natija(kalit, qarorMatn(T, false, u.fish, izoh)).catch(() => {});
    await h.yubor(ctx, chat, (T.yoqBelgi || '✖') + ' ' + (T.yoq || 'Rad etildi') + ': «' + e(izoh) + '»');
    return { tur: 'sv sabab', kim, nima: kalit, natija: 'rad: ' + izoh.slice(0, 80) };
  } catch (er) { await h.yubor(ctx, chat, '⚠ ' + e(er.message)).catch(() => {}); return { tur: 'sv sabab', kim, nima: kalit, natija: '⚠ ' + er.message }; }
}

// ---------------------------------------------------------------- /tasdiq — javob kutayotgan so'rovlar (shu moduldagi turlar): tur bo'yicha, har turda eng eskisi tepada
async function royxat() {
  const G = [], xato = [];
  const guruh = async (nom, ish) => { try { G.push(await ish()); } catch (er) { xato.push(nom); console.error('/tasdiq ' + nom + ':', er.message); G.push([]); } };
  await Promise.all([
    guruh('imzolanmagan ijara so\'rovlari', async () => (await require('../api/imzosiz_yoz')._ichki.imzSorovlarYangi()).L.filter(TUR.i.kutmoqda).map(x => ({ kalit: 'i' + x.id, x }))),
    guruh('xodim so\'rovlari', async () => { const R = await sorovlarYangi(); return R.L.filter(TUR.s.kutmoqda).map(x => ({ kalit: 's' + x.id, x: hammasi(x, R.L) })); }),
    guruh('ta\'minot', async () => { const TM = require('../api/taminot_yoz')._ichki; const R = await TM.qatorlarYangi(TM.TAM_V); const P = [];
      R.forEach(z => { if (z.holati === 'Kutilmoqda' && P.indexOf(z.partiya) < 0) P.push(z.partiya); });
      return P.map(p => ({ kalit: 't' + p, x: partiyaYig(p, R.filter(z => z.partiya === p)) })); }),
    guruh('yurist ishlari', async () => (await require('./jurnallar').yuIshlar()).filter(x => TUR.y.kutmoqda(x) || TUR.z.kutmoqda(x)).map(x => ({ kalit: (TUR.y.kutmoqda(x) ? 'y' : 'z') + x.id, x }))),
    guruh('shartnomani bekor qilish so\'rovlari', async () => (await require('../api/bekor_yoz')._ichki.bekorJurnalYangi()).filter(TUR.b.kutmoqda).map(x => ({ kalit: 'b' + x.id, x }))),
    guruh('kirim xatlar', async () => (await require('../api/devon_yoz')._ichki.devonRowsYangi()).L.filter(x => x.turi === 'Kirim' && TUR.d.kutmoqda(x)).map(x => ({ kalit: 'd' + x.id, x }))),
  ]);
  return { L: [].concat.apply([], G), xato };
}
async function buyruq(ctx, chat, u, h) {
  const BOSHQA = '\nIsbotlar: /tekshiruv · qayta tuzish: /qt · kirim xatga rezolyutsiya — ilovada.';
  if (!(await yoqilgan())) { await h.yubor(ctx, chat, 'Telegramdan tasdiqlash hozir o\'chirilgan. ' + ILOVA); return { tur: '/tasdiq', kim: u.fish, natija: 'o\'chiq' }; }
  const { L, xato } = await royxat();
  const ogoh = xato.length ? '\n⚠ O\'qib bo\'lmadi: ' + xato.map(e).join(', ') + ' — bularni ilovada tekshiring.' : '';
  if (!L.length) { await h.yubor(ctx, chat, 'Tasdiq kutayotgan so\'rov yo\'q.' + ogoh + BOSHQA); return { tur: '/tasdiq', kim: u.fish, natija: 'bo\'sh' }; }
  if (ctx.quruq) { L.forEach(z => ctx.log.push({ yozuv: '/tasdiq → ' + z.kalit + ' (' + (turi(z.kalit) || {}).nom + ')' })); return { tur: '/tasdiq', kim: u.fish, natija: '(quruq) ' + L.length }; }
  let n = 0;
  for (const z of L.slice(0, KOP)) { try { if (await yubor(u.kod, z.kalit, '', z.x, [chat])) n++; } catch (er) { console.error('/tasdiq ' + z.kalit + ':', er.message); } }
  await h.yubor(ctx, chat, '📋 Tasdiq kutayotgan so\'rovlar: <b>' + L.length + '</b> ta. Tugmalari bilan yuborildi: <b>' + n + '</b> ta.'
    + (L.length > KOP ? '\nQolgan ' + (L.length - KOP) + ' tasi — shularga javob bergach /tasdiq ni yana yuboring.' : '') + ogoh + BOSHQA);
  return { tur: '/tasdiq', kim: u.fish, natija: n + ' / ' + L.length + ' ta yuborildi' };
}

module.exports = { yubor, yuborFon, natija, qaror, qarorFon, qarorMatn, bajar, tugma, radMatn, royxat, buyruq, yoqilgan, klav, klavHa, klavSabab, turi, TUR,
  _ichki: { tahrirQatorlar, malumotTopshiriq, partiyaYig, sigdir, JAVOB, MATN_MAX } };
