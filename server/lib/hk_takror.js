// AKS TIZIM — 💬 Hisob-kitob: TAKROR yozuv (29.12.2026). Baza bilan ishlamaydi — faqat solishtirish, javobni o'qish va gap tuzish.
// Sabab: direktor bir gapni ikki marta aytdi, ikkinchisi ham yozuv bo'lib tushdi, «takrormi?» degan savol esa keyin chiqdi.
// Endi: o'xshash yozuv bo'lsa AVVAL so'raladi (hk_takror), javob kelmaguncha hech narsa qo'shilmaydi.
// Nima bo'lganini odamga shu yerdagi gaplar aytadi — ular bazadagi haqiqiy natijadan tuziladi, Claude'ning so'zidan emas.
'use strict';
const H = require('./hk_hisob');
const { lot, summalar } = require('./hk_ajrat');

const tekis = t => lot(t).toLowerCase().replace(/[^a-z0-9'№]+/g, ' ').trim();
const YAQIN = 3 * 3600e3;   // sanasi boshqa bo'lsa ham (yarim tunda) shuncha vaqt ichidagisi solishtiriladi

// ---------------------------------------------------------------- o'xshashlik
const BOSH_SOZ = /^(uchun|deb|ham|va|bilan|men|sen|siz|unga|bu|shu|o'sha|pul\w*|so'm\w*|som|sum|dollar\w*|usd|naqd\w*|karta\w*|bank\w*|bugun|kecha|hozir|yana|jami|bir|ikki|uch|to'rt|besh|olti|yetti|sakkiz|to'qqiz|o'n|yigirma|o'ttiz|qirq|ellik|oltmish|yetmish|sakson|to'qson|yuz|ming|mln|million\w*|mlrd|milliard\w*|yarim|senga|menga|sizga|sendan|sizdan|mendan|(azim|kamol|buxgalter|kassir|direktor)\w*|(ber|ol|topshir|tashla|yubor|to'la|qaytar|o'tkaz)[a-z']*)$/;
const sozlar = (t, tomon) => { const T = tekis(tomon).split(' ').filter(Boolean); return tekis(t).split(' ').filter(w => w.length > 2 && !/\d|№/.test(w) && !BOSH_SOZ.test(w) && !T.some(z => w.startsWith(z))); };
function farq(a, b) {   // harf farqi (Levenshteyn) — ovozda «benzin / binzin» bo'lib chiqadi
  let P = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const Q = [i]; for (let j = 1; j <= b.length; j++) Q[j] = Math.min(P[j] + 1, Q[j - 1] + 1, P[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); P = Q; }
  return P[b.length];
}
const bir = (a, b) => a.slice(0, 4) === b.slice(0, 4) || farq(a, b) <= Math.floor(Math.min(a.length, b.length) / 3);
const nomBir = (a, b) => { a = tekis(a); b = tekis(b); return !a || !b || a.startsWith(b) || b.startsWith(a) || bir(a, b); };

// hisobda turgan (tasdiq kutayotgan yoki tasdiqlangan, bekor qilinmagan) yozuvlar
function tirik(Y) { const B = new Set(Y.filter(y => y.storno_id && y.holat === 'tasdiq').map(y => y.storno_id)); return Y.filter(y => !y.storno_id && !B.has(y.id) && (y.holat === 'kutmoqda' || y.holat === 'tasdiq')); }
const pulBir = (a, b) => Number(a.tiyin) === Number(b.tiyin) && a.valyuta === b.valyuta && !!a.reja === !!b.reja;
// y — yangi, e — hisobda turgani. Maqsadi yoki odami aniq boshqa bo'lsa — takror emas, so'ralmaydi
function oxshash(y, e, hozir) {
  if (!pulBir(y, e) || !(y.tur === e.tur || y.tur === 'noaniq' || e.tur === 'noaniq')) return false;
  if (y.sana !== e.sana && !(y.bugungi && hozir - new Date(e.vaqt) < YAQIN)) return false;
  if (!/^(d_b|b_d)$/.test(y.tur) && !nomBir(y.tomon, e.tomon)) return false;
  if (!nomBir(y.egasi, e.egasi) || !nomBir(y.egasi2, e.egasi2)) return false;
  const a = sozlar(y.nima, y.tomon), b = sozlar(e.nima, e.tomon);
  return !a.length || !b.length || a.some(z => b.some(w => bir(z, w)));
}
const topEski = (y, T, hozir) => T.filter(e => (y.takror === e.id && pulBir(y, e)) || oxshash(y, e, hozir)).slice(-1)[0] || null;

// «yana 2 mln berdim», «ikkinchi marta berdim» — odam alohidaligini o'zi aytgan, savol kerak emas
function ataylab(matn) {
  const m = ' ' + tekis(matn) + ' ';
  return / (yana|yanam|alohida|qo'shimcha|ikkinchi (marta|to'lov|safar)) /.test(m) && !/ (ayt|yozyap|yozib|takror|eslat|qayta)/.test(m) && !/ (alohida|yana) emas /.test(m);
}

// ---------------------------------------------------------------- javobni o'qish
// → '' (javob emas) | 'takror' | 'alohida' | 'ha' | 'yoq' | 'noaniq'. kuchli=true — savol ochiq bo'lmasa ham «takror» degani aniq
function javobOl(matn) {
  const xom = String(matn || ''); let m = ' ' + tekis(xom) + ' ';
  const N = m.trim().split(' ').length; if (!m.trim() || N > 14) return { j: '' };
  if (/\?/.test(xom) || / (bormi|takrormi|qancha\w*|nechta|nega|nimaga|qaysi|qayer\w*|kim|qachon) /.test(m)) return { j: '' };
  let A = false, B = false;
  m = m.replace(/ (?:takror\S*|qaytari\S*|o'sha\S*|bitta|bir xil) emas(?=\S* )/g, () => { A = true; return ' '; }).replace(/ takrormas(?= )/g, () => { A = true; return ' '; })
    .replace(/ (?:alohida|boshqa\S*|yangi\S*|ikkinchi to'lov) emas(?= )/g, () => { B = true; return ' '; });
  if (/ (alohida\S*|(boshqa|yangi|ikkinchi) to'lov\S*|boshqa pul|(ikki|ikkinchi) marta (ham )?(ber|ol|to'la)\S*|ikkalasi\S* ham (ber|ol|bo'l|to'g'ri|haqiqiy)\S*|yana ber(dim|ganman)) /.test(m)) A = true;
  const kuchli = / (takror(?!mas)\S*|(ikki|ikkinchi) marta (ayt|yoz|yubor|bos|tush|kir)\S*|ikkita bo'lib (tush|qol|yoz)\S*|ortiqcha\S*) /.test(m);
  if (kuchli) B = true;
  if (N <= 7 && / (o'sha(ning)?( o'zi)?|o'shani|bir xil|bitta to'lov|adash\S*|xato (yubor|ayt|bos)\S*|qaytarib (ayt|yubor)\S*|qo'shma(gin|ng)?|yozma(gin|ng)?|kerak emas|(olib|o'chirib) tashla\S*) /.test(m)) B = true;
  if (A && B) return { j: 'noaniq' };
  if (A) return { j: 'alohida' };
  if (B) return { j: 'takror', kuchli };
  if (/^ (ha|xa|haa|ha ha|to'g'ri|ha to'g'ri|shunday|ha shunday|albatta) $/.test(m)) return { j: 'ha' };
  if (/^ (yo'q|yoq|yuq|yo'q yo'q|yo'g'e) $/.test(m)) return { j: 'yoq' };
  return { j: '' };
}
// gapda aytilgan yozuv raqamlari: «№6», «6-yozuv», «6 raqamli»
function raqamlar(matn) { const L = [], re = /№\s*(\d{1,9})|(\d{1,9})\s*-?\s*(?:yozuv|raqam|nomer)/g, m = lot(matn).toLowerCase(); let k; while ((k = re.exec(m))) L.push(Number(k[1] || k[2])); return L; }
const pullari = matn => summalar(String(matn || '').replace(/№\s*\d+/g, ' ')).filter(z => z.aniq);

// ---------------------------------------------------------------- odamga aytiladigan gaplar (faqat bo'lgan ishni aytadi)
const HOL = { kutmoqda: 'tasdiq kutyapti', tasdiq: 'tasdiqlangan', rad: 'rad etilgan', qaytdi: 'qaytarib olingan', bajarildi: 'bajarilgan', aniqlandi: 'aniqlangan' };
const KIM = { d: 'direktor', b: 'buxgalter' };
const nomer = L => L.map(z => '№' + (z.id || z)).join(', ');
const GAP = {
  savol: (Y, E, kim) => (Y.length > 1 ? 'Bu ' + Y.length + ' ta yozuv (' + Y.map(y => H.pul(y.tiyin, y.valyuta)).join(', ') + ') ' : H.pul(Y[0].tiyin, Y[0].valyuta) + ' ') + nomer(E) + ' da bor' + (E.length === 1 && E[0].kim !== kim ? ', uni ' + KIM[E[0].kim] + ' yozgan' : '')
    + '. Bu o\'shaning takrorimi yoki alohida to\'lovmi? Javob bermaguningizcha hisobga qo\'shmayman.',
  eslatma: (Y, E) => 'Hali qo\'shilmadi: ' + Y.map(y => H.pul(y.tiyin, y.valyuta)).join(', ') + '. Avval ayting, bu ' + nomer(E) + ' ning takrorimi yoki alohida to\'lovmi?',
  takror: (E, kim) => { const yoq = E.filter(e => !/^(kutmoqda|tasdiq)$/.test(e.holat)), u = E.filter(e => e.holat === 'kutmoqda' && e.kim !== kim && !e.reja && e.tur !== 'noaniq');
    if (yoq.length) return 'Yangi yozuv qo\'shilmadi. Lekin ' + nomer(yoq) + ' ' + HOL[yoq[0].holat] + ', ya\'ni bu to\'lov hisobda yo\'q. Kerak bo\'lsa qaytadan yozing.';
    return 'Tushundim, takror ekan. Yangi yozuv qo\'shilmadi, ' + nomer(E) + ' o\'z joyida turibdi.' + (u.length ? ' Uni ' + KIM[u[0].kim] + ' yozgan, to\'g\'ri bo\'lsa «To\'g\'ri» ni bosing.' : ''); },
  alohida: (Y, I) => 'Alohida to\'lov deb qo\'shdim: ' + Y.map((y, i) => '№' + I[i] + ', ' + H.pul(y.tiyin, y.valyuta)).join('; ') + '. ' + (Y.some(y => y.tur === 'noaniq') ? 'Endi kim kimga berganini tanlang.' : Y.every(y => y.reja) ? 'Topshiriq bajarilishini kutadi.' : 'Ikkinchi tomon tasdig\'ini kutyapti.'),
  qaytdi: (y, e) => '№' + y.id + ' takror ekan, uni qaytarib oldim.' + (e ? ' №' + e.id + ' o\'z joyida turibdi.' : ''),
  tasdiqlangan: y => '№' + y.id + ' ikkinchi tomon tasdiqlagan yozuv, uni o\'zim qaytarib olmayman. Ortiqcha bo\'lsa, shu yozuvdagi «Tuzatish» ni bosing.',
  begona: y => '№' + y.id + ' ni ' + KIM[y.kim] + ' yozgan, uni faqat o\'zi qaytarib oladi. Ortiqcha bo\'lsa, shu yozuvda «Noto\'g\'ri» ni bosing.',
  bolgan: y => '№' + y.id + ' allaqachon ' + HOL[y.holat] + '. Hech narsa o\'zgarmadi.',
  juft: y => '№' + y.id + ' tuzatish yozuvi. Uni shu yozuvdagi «Qaytarib olish» bilan bekor qiling.',
  yopilgan: 'Bu savolga allaqachon javob berilgan. Hech narsa o\'zgarmadi.',
  topilmadi: 'Takror yozuv topilmadi, hech narsa o\'zgarmadi. Ortiqcha yozuv bo\'lsa, raqamini ayting, masalan: «№12 takror».',
  tushunmadim: 'Tushunmadim, hali hech narsa qo\'shmadim. «Takror» yoki «alohida» deng yoki pastdagi tugmani bosing.',
  ozgarmadi: 'Hisobda hech narsa o\'zgarmadi. Yozuvni to\'g\'rilash uchun undagi «Tuzatish» ni bosing.',
};

// Claude'ning izohi hisobdagi ish haqida gapirsa (qo'shdim / qo'shilmadi / olib tashladim / takrormi) — u gap chiqmaydi: buni faqat dastur aytadi
const DAVO = /(qo'sh(dim|madim|ildi|ilmadi|ilgan|ib qo'y)|yoz(dim|madim|ildi|ilmadi|ib qo'y)|(olib tashla|saqla)(dim|ndi|madim|nmadi)|qaytarib ol(dim|indi|madim|inmadi)|o'chir(dim|ildi|madim|ilmadi)|bekor qil(dim|indi)|takror|ikki marta|allaqachon (bor|yoz|qo'sh|kirit))/;
const davo = t => DAVO.test(tekis(t));

module.exports = { tirik, oxshash, topEski, ataylab, javobOl, raqamlar, pullari, pulBir, GAP, davo };
