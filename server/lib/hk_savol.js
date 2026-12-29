// AKS TIZIM — 💬 Hisob-kitob: savolni Claude'SIZ tushunish (29.12.2026). «bugun qancha pul tushdi» savoliga umumiy qoldiq aytilgan edi — endi
// davr (bugun, kecha, hafta, oy, aniq sana), yo'nalish (tushdi / sarf / berdim …) va ism ajratiladi. Tushunmasa — taxmin qilmaydi, shuni ochiq aytadi.
'use strict';
const A = require('./hk_ajrat'), H = require('./hk_hisob');

const OY = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const OYRE = '(yanvar|fevral|mart|aprel|may|iyun|iyul|avgust|sentabr|sentyabr|oktabr|oktyabr|noyabr|dekabr)';
const iso = (y, o, k) => { const d = new Date(Date.UTC(y, o - 1, k)); return d.getUTCMonth() === o - 1 && d.getUTCDate() === k ? d.toISOString().slice(0, 10) : ''; };
const qosh = (b, n) => new Date(Date.parse(b + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const dmy = s => s.split('-').reverse().join('.');
const oyOxiri = (y, o) => new Date(Date.UTC(y, o, 0)).toISOString().slice(0, 10);
const oyRaqam = z => OY.indexOf(z.replace('tyabr', 'tabr')) + 1;

// matn (lotin, kichik harf), bugun «YYYY-MM-DD» → { dan, gacha, nom } yoki null
function davrOl(m, bugun) {
  const Y = Number(bugun.slice(0, 4)), O = Number(bugun.slice(5, 7)), hk = (new Date(bugun + 'T12:00:00Z').getUTCDay() + 6) % 7;
  const oraliq = (dan, gacha, nom) => ({ dan, gacha: gacha > bugun ? bugun : gacha, nom });
  const S = [], qoy = (i, uz, y, o, k) => { let d = iso(y || Y, o, k); if (d && !y && d > bugun) d = iso(Y - 1, o, k); if (d) S.push({ i, uz, d }); };
  let k; const r1 = /(\d{1,2})\.(\d{1,2})(?:\.(20\d\d))?(?![\d.]*\d)/g, r2 = new RegExp('(\\d{1,2})\\s*-?\\s*(?:chi\\s+)?' + OYRE, 'g');
  while ((k = r1.exec(m))) qoy(k.index, k[0].length, Number(k[3]) || 0, Number(k[2]), Number(k[1]));
  while ((k = r2.exec(m))) qoy(k.index, k[0].length, 0, oyRaqam(k[2]), Number(k[1]));
  S.sort((a, b) => a.i - b.i);
  if (S.length >= 2 && S[0].d <= S[1].d) return oraliq(S[0].d, S[1].d, dmy(S[0].d) + ' dan ' + dmy(S[1].d) + ' gacha');
  if (S.length === 1) { const ket = m.slice(S[0].i + S[0].uz, S[0].i + S[0].uz + 16);
    if (/^(ning|dagi|da)?\s*dan\b|^dan/.test(ket)) return oraliq(S[0].d, bugun, dmy(S[0].d) + ' dan bugungacha');
    if (/^gacha/.test(ket)) return { dan: '', gacha: S[0].d, nom: dmy(S[0].d) + ' gacha' };
    return { dan: S[0].d, gacha: S[0].d, nom: dmy(S[0].d) }; }
  const beri = /(beri|buyon)/.test(m);
  if ((k = /(oxirgi|so'nggi|songgi)\s+([a-z']+|\d{1,3})\s*(ta\s+)?(kun|hafta)/.exec(m))) {
    const n = Number(k[2]) || { bir: 1, ikki: 2, uch: 3, "to'rt": 4, besh: 5, olti: 6, yetti: 7, "o'n": 10, "o'ttiz": 30 }[k[2]] || 0;
    if (n) { const b = qosh(bugun, 1 - n * (k[4] === 'hafta' ? 7 : 1)); return oraliq(b, bugun, 'Oxirgi ' + n + ' ' + k[4] + ' (' + dmy(b) + ' dan)'); } }
  if (/(^|[^a-z'])bugun/.test(m)) return oraliq(bugun, bugun, 'Bugun (' + dmy(bugun) + ')');
  if (/(^|[^a-z'])kecha/.test(m)) { const b = qosh(bugun, -1); return beri ? oraliq(b, bugun, 'Kechadan beri (' + dmy(b) + ' dan)') : oraliq(b, b, 'Kecha (' + dmy(b) + ')'); }
  if (/(o'tgan|otgan)\s+hafta/.test(m)) { const b = qosh(bugun, -hk - 7); return oraliq(b, qosh(b, 6), 'O\'tgan hafta (' + dmy(b) + ' dan ' + dmy(qosh(b, 6)) + ' gacha)'); }
  if (/hafta/.test(m)) { const b = qosh(bugun, -hk); return oraliq(b, bugun, 'Shu hafta (' + dmy(b) + ' dan)'); }
  if (/(o'tgan|otgan)\s+oy(?!n)/.test(m)) { const y = O === 1 ? Y - 1 : Y, o = O === 1 ? 12 : O - 1; return oraliq(iso(y, o, 1), oyOxiri(y, o), 'O\'tgan oy (' + OY[o - 1] + ')'); }
  if (/(shu|bu)\s+oy(?!n)|oylik/.test(m)) return oraliq(iso(Y, O, 1), bugun, 'Shu oy (' + dmy(iso(Y, O, 1)) + ' dan)');
  if (/(shu|bu)\s+yil/.test(m)) return oraliq(iso(Y, 1, 1), bugun, 'Shu yil (' + dmy(iso(Y, 1, 1)) + ' dan)');
  if ((k = new RegExp("(^|[^a-z'])" + OYRE + '(?=da|dagi|ning|\\s+oy|\\s|$|\\?)').exec(m))) { const o = oyRaqam(k[2]), y = o > O ? Y - 1 : Y; return oraliq(iso(y, o, 1), oyOxiri(y, o), OY[o - 1][0].toUpperCase() + OY[o - 1].slice(1) + ' ' + y); }
  return null;
}

// savol → { davr, tur:[], tomon, tushum, qoldiq, tushundi }
function savolOl(matn, kim, bugun) {
  const m = ' ' + A.lot(matn).toLowerCase().replace(/\s+/g, ' ').trim() + ' ', bor = re => re.test(m);
  const davr = davrOl(m, bugun), ga = A.tomonOl(matn, 'ga', kim), dan = A.tomonOl(matn, 'dan', kim);
  const nomi = x => x && !x.sherik && !/^(beri|sana|kun|hafta|oy|yil|bug|kech|shartnoma|mijoz|odam|savdo|ijara|sotuv|kassa|dek|yan|fev|mar|apr|may|iyu|avg|sen|okt|noy)/.test(A.lot(x.nom).toLowerCase()) ? x.nom : '';
  let tur = [], tomon = '';
  if (bor(/(sarf|xarajat|harajat|chiqim|ishlat|ketdi|ketgan|chiqdi|chiqib ketdi)/)) tur = ['chiqim'];
  else if (bor(/(tushdi|tushgan|tushum|tushib|kirdi|kirgan|kirim|keldi|kelgan|yig'il|yigil)/)) tur = ['kirim'];
  else if (bor(/[^a-z'](berdim|berganman|bergandim)[^a-z']/)) { tomon = nomi(ga); tur = kim === 'd' && !tomon ? ['d_b'] : kim === 'b' && !tomon ? ['b_d', 'chiqim'] : ['chiqim']; }
  else if (bor(/[^a-z'](oldim|olganman|olgandim)[^a-z']/)) { tomon = nomi(dan); tur = kim === 'd' && !tomon ? ['b_d'] : kim === 'b' && !tomon ? ['d_b', 'kirim'] : ['kirim']; }
  else if (nomi(ga) && bor(/(ber|topshir|to'la|yubor|tashla)/)) { tomon = nomi(ga); tur = ['chiqim']; }
  else if (nomi(dan) && bor(/(ol|ber)/)) { tomon = nomi(dan); tur = ['kirim']; }
  const qoldiq = bor(/(qoldi|qolgan|qoldiq|qarz|turibdi|turgan|balans|qo'limda|qo'lingda|qo'lida|kassada|hisobimiz|hisob qancha)/);
  if (tur.length && !tomon && (tur[0] === 'kirim')) tomon = nomi(dan); if (tur.length && !tomon && tur[0] === 'chiqim') tomon = nomi(ga);
  return { davr, tur, tomon, tushum: tur[0] === 'kirim' && !tomon, qoldiq, bugun, tushundi: !!(davr || tur.length || qoldiq) };
}

const NOM = {
  d: { d_b: 'Siz buxgalterga berdingiz', b_d: 'Buxgalter sizga berdi', kirim: 'Buxgalter boshqalardan oldi', chiqim: 'Buxgalter boshqalarga berdi yoki sarfladi', kochir: 'Pul egasi o\'zgardi', bosh_b: 'Boshlang\'ich: buxgalterda turgan pul', bosh_d: 'Boshlang\'ich: siz berishingiz kerak' },
  b: { d_b: 'Direktor sizga berdi', b_d: 'Siz direktorga berdingiz', kirim: 'Siz boshqalardan oldingiz', chiqim: 'Siz boshqalarga berdingiz yoki sarfladingiz', kochir: 'Pul egasi o\'zgardi', bosh_b: 'Boshlang\'ich: sizda turgan pul', bosh_d: 'Boshlang\'ich: direktor berishi kerak' },
};
// AKS — { summa } (so'm): AKS'dagi mijozlar to'lovi, faqat tushum so'ralganda va ko'rishga haqqi bor xonada beriladi; null — berilmaydi; { xato } — o'qib bo'lmadi
function javobYoz(Y, s, kim, qoldiqYoz, AKS) {   // qoldiqYoz(yozuvlar) → qoldiq gapi
  if (!s.tushundi) return 'Bu savolni to\'liq tushunmadim. «Bugun qancha pul tushdi?» yoki «Shu hafta qancha sarf bo\'ldi?» deb so\'rang. ' + qoldiqYoz(Y);
  if (s.qoldiq && !s.tur.length && s.davr && s.davr.gacha < s.bugun) return dmy(s.davr.gacha) + ' kuni oxiriga: ' + qoldiqYoz(Y.filter(y => y.sana <= s.davr.gacha));
  if (!s.tur.length && (!s.davr || s.qoldiq)) return qoldiqYoz(Y);
  const f = { tur: s.tur, tomon: s.tomon, dan: s.davr && s.davr.dan, gacha: s.davr && s.davr.gacha }, t = H.tanla(Y, f), G = [], bosh = s.davr ? s.davr.nom : 'Boshidan hozirgacha';
  if (AKS) G.push(AKS.xato ? 'AKS\'dagi mijozlar to\'lovini hozir o\'qib bo\'lmadi.' : 'AKS bo\'yicha mijozlardan tushgan to\'lov: ' + H.pul(Math.round(AKS.summa * 100), 'UZS') + '.');
  const kim2 = s.tomon ? ' («' + s.tomon + '» bo\'yicha)' : '';
  if (t.royxat.length) { const Q = []; H.VAL.forEach(v => Object.keys(NOM[kim]).forEach(k => { const x = t.jami[v] && t.jami[v][k]; if (x) Q.push('• ' + NOM[kim][k] + ': ' + H.pul(x, v)); }));
    G.push('Shu oynada tasdiqlangani' + kim2 + ', ' + t.royxat.length + ' ta yozuv:\n' + (Q.length ? Q.join('\n') : 'jami 0 so\'m')); }
  else G.push('Shu oynada' + kim2 + ' tasdiqlangan ' + (s.tur.length === 1 ? { kirim: 'kirim', chiqim: 'chiqim', d_b: 'berilgan pul', b_d: 'olingan pul' }[s.tur[0]] + ' yozuvi' : 'yozuv') + ' yo\'q.');
  const K = Y.filter(y => y.holat === 'kutmoqda' && !y.reja).map(y => Object.assign({}, y, { holat: 'tasdiq' })), kt = H.tanla(K, f).royxat.length;
  if (kt) G.push('Yana ' + kt + ' ta yozuv tasdiq kutyapti, u bu hisobga kirmagan.');
  return bosh + '\n' + G.join('\n');
}
module.exports = { davrOl, savolOl, javobYoz };
