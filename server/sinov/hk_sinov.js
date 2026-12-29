// AKS TIZIM — 💬 Hisob-kitob: sof hisob va gapdan ajratish sinovi (24.12.2026). Baza ham, tarmoq ham kerak emas. Ismlar o'ylab topilgan.
'use strict';
const A = require('../lib/hk_ajrat'), H = require('../lib/hk_hisob');
let ok = 0, yom = 0;
const teng = (nom, bor, kerak) => { const a = JSON.stringify(bor), b = JSON.stringify(kerak); if (a === b) ok++; else { yom++; console.log('✗ ' + nom + '\n    chiqdi: ' + a + '\n    kerak:  ' + b); } };

// 1) summalar
const S = t => A.summalar(t).filter(x => x.aniq).map(x => x.tiyin / 100 + (x.valyuta === 'USD' ? '$' : ''));
[["5 mln berdim", ['5000000']], ["5 000 000 so'm", ['5000000']], ["5.000.000", ['5000000']], ["5,5 mln", ['5500000']], ["2.5 mln", ['2500000']], ["437 ming so'mga", ['437000']],
  ["5 million 200 ming", ['5200000']], ["besh million", ['5000000']], ["o'n besh million ikki yuz ming so'm", ['15200000']], ["yarim million", ['500000']], ["bir yarim mln", ['1500000']],
  ["$500 berdim", ['500$']], ["500 dollar", ['500$']], ["ikki yuz dollar", ['200$']], ["5 mln 300 berdim", ['5300000']], ["20mlndan 2mln oldim", ['20000000', '2000000']],
  ["27/999 shartnomadan 100 mln", ['100000000']], ["F-9-99 dan 4 000 000", ['4000000']], ["14.12.2026 da 3 mln", ['3000000']], ["5% dan 21 098 700 so'm", ['21098700']], ["901234567 raqamiga", ['901234567']],
  ["43 210 000 so'mni Sardorga, 6 050 000 ni targetga berdim", ['43210000', '6050000']], ["Беш миллион бердим", ['5000000']], ["3 ta odam keldi", []], ["yuz ming", ['100000']], ["ming so'm", ['1000']],
  ["1 mln 250 ming", ['1250000']], ["1,2 mlrd", ['1200000000']], ["200 ming so'm", ['200000']], ["bir yuz yigirma million", ['120000000']], ["10 million so'mni", ['10000000']], ["500$ va 2 mln", ['500$', '2000000']], ["7000 so'm", ['7000']],
  ["90 123 45 67 ga qo'ng'iroq", []], ["5 berdim", []],
].forEach(([t, k]) => teng('summa: ' + t, S(t).map(String), k));

// 2) yo'nalish: [kim yozdi, gap, tur, tomon, topshiriqmi]
const Y = (k, t) => A.ajrat(t, k).yozuvlar.map(y => [y.tur, y.tomon, y.reja ? 1 : 0].join('|'));
[['d', 'Senga 5 mln berdim', ['d_b||0']], ['d', "Azimga 2 mln so'm berdim", ['d_b||0']], ['d', '5 mln berdim', ['d_b||0']], ['d', 'Sendan 3 mln oldim', ['b_d||0']],
  ['d', 'Sardorga 5 mln berdim', ['noaniq|Sardor|0']], ['d', 'Sardorga 5 mln ber', ['chiqim|Sardor|1']], ['d', 'Botirning pulini 11 mln bankka topshir', ['chiqim|Bank|1']], ['d', 'menga 2 mln ber', ['b_d||1']],
  ['b', "Sardorga 43 210 000 so'm berdim", ['chiqim|Sardor|0']], ['b', 'Sizga 2 mln berdim', ['b_d||0']], ['b', 'Sizdan 10 mln oldim', ['d_b||0']], ['b', 'Karimovdan 100 mln oldim', ['kirim|Karimov|0']],
  ['b', '5 mln berdim', ['noaniq||0']], ['b', "12 340 000 so'm bankka topshirdim", ['chiqim|Bank|0']], ['b', "svetga 200 ming to'ladim", ['chiqim|svet|0']], ['b', 'Siz menga 4 mln berdingiz', ['d_b||0']],
  ['b', 'Sardorga 5 mln, Botirga 2 mln berdim', ['chiqim|Sardor|0', 'chiqim|Botir|0']], ['b', 'Сардорга 5 млн бердим', ['chiqim|Сардор|0']],
].forEach(([k, t, kerak]) => teng('yo\'nalish (' + k + '): ' + t, Y(k, t), kerak));
teng('savol', A.ajrat('Buxgalterda qancha pulim qoldi?', 'd').turi, 'savol');
teng('gap', A.ajrat('Rahmat, ertaga gaplashamiz', 'd').turi, 'gap');
teng('egasi', A.ajrat('Botirning pulidan 5 mln Sardorga berdim', 'b').yozuvlar[0].egasi, 'Botir');

// 3) arifmetika
const y = (id, tur, som, o) => Object.assign({ id, tur, tiyin: som * 100, valyuta: 'UZS', egasi: '', egasi2: '', tomon: '', nima: '', storno_id: null, reja: false, holat: 'tasdiq', sana: '2026-12-24' }, o);
let r = H.hisobla([y(1, 'd_b', 10e6), y(2, 'chiqim', 3e6), y(3, 'b_d', 1e6), y(4, 'kirim', 100e6, { egasi: 'Botir' }), y(5, 'chiqim', 43210000, { egasi: 'botir' }), y(6, 'd_b', 7e6, { holat: 'kutmoqda' }), y(7, 'd_b', 9e6, { holat: 'rad' }), y(8, 'chiqim', 5e6, { reja: true, holat: 'kutmoqda' }), y(9, 'd_b', 500, { valyuta: 'USD' })]);
teng('qoldiq', [r.qoldiq.UZS / 100, r.qoldiq.USD / 100, r.kutayotgan.UZS / 100, r.kutmoqda, r.topshiriq], [62790000, 500, 7e6, 1, 1]);
teng('kimning puli', r.egalar.map(e => e.nom + ':' + e.tiyin / 100), ['Botir:56790000', ':6000000', ':500']);
r = H.hisobla([y(1, 'd_b', 5e6), y(2, 'd_b', 5e6, { storno_id: 1 }), y(3, 'd_b', 4e6)]);
teng('tuzatish', r.qoldiq.UZS / 100, 4e6);
r = H.hisobla([y(1, 'kirim', 10e6, { egasi: 'A' }), y(2, 'kochir', 4e6, { egasi: 'A', egasi2: 'B' })]);
teng("ko'chirish", [r.qoldiq.UZS / 100, r.egalar.map(e => e.nom + ':' + e.tiyin / 100)], [10e6, ['A:6000000', 'B:4000000']]);
teng('pul', [H.pul(-1234567800), H.pul(50050, 'USD')], ["-12 345 678 so'm", '500,50 $']);
teng('tanlash', H.tanla([y(1, 'chiqim', 5e6, { tomon: 'Sardor aka' }), y(2, 'chiqim', 2e6, { tomon: 'Botir' })], { tomon: 'sardor' }).jami, { UZS: { chiqim: 500000000 } });

// 5) savol: davr va yo'nalish Claude'siz (29.12.2026 — «bugun qancha pul tushdi» ga umumiy qoldiq aytilgan edi). Bugun — 29.12.2026, seshanba
const SV = require('../lib/hk_savol'), BU = '2026-12-29';
const Q = (t, k) => { const v = SV.savolOl(t, k || 'd', BU); return [v.davr ? v.davr.dan + '..' + v.davr.gacha : '', v.tur.join('+'), v.tomon].join('|'); };
[['bugun qancha pul tushdi', '2026-12-29..2026-12-29|kirim|'], ['Бугун қанча пул тушди', '2026-12-29..2026-12-29|kirim|'], ['kecha qancha sarf bo\'ldi', '2026-12-28..2026-12-28|chiqim|'], ['shu hafta qancha xarajat qildik', '2026-12-28..2026-12-29|chiqim|'],
  ['o\'tgan hafta nima tushdi', '2026-12-21..2026-12-27|kirim|'], ['25-dekabrda qancha tushdi', '2026-12-25..2026-12-25|kirim|'], ['25.12.2026 da qancha', '2026-12-25..2026-12-25||'], ['1-dekabrdan 15-dekabrgacha qancha tushdi', '2026-12-01..2026-12-15|kirim|'],
  ['20-dekabrdan beri senga qancha berdim', '2026-12-20..2026-12-29|d_b|'], ['Sardorga qancha berdik', '|chiqim|Sardor'], ['Karimovdan qancha oldik', '|kirim|Karimov'], ['oxirgi 3 kunda qancha tushdi', '2026-12-27..2026-12-29|kirim|'],
  ['noyabrda qancha tushdi', '2026-11-01..2026-11-30|kirim|'], ['o\'tgan oy qancha tushdi', '2026-11-01..2026-11-30|kirim|'], ['Buxgalterda qancha pulim qoldi?', '||'], ['kechadan beri nima tushdi', '2026-12-28..2026-12-29|kirim|'],
].forEach(([t, k]) => teng('savol: ' + t, Q(t), k));
teng('savol yilboshi: 30-dekabr — o\'tgan yil', SV.savolOl('30-dekabrda qancha tushdi', 'd', '2027-01-02').davr.dan, '2026-12-30');
teng('savol belgisi: nima tushdi', A.ajrat('kechadan beri nima tushdi', 'd').turi, 'savol');
{ const y = (id, tur, som, sana, holat, q) => Object.assign({ id, tur, tiyin: som * 100, valyuta: 'UZS', tomon: '', egasi: '', egasi2: '', nima: '', sana, holat, reja: false, storno_id: null }, q);
  const L = [y(1, 'kirim', 3000000, BU, 'tasdiq', { tomon: 'Karimov' }), y(2, 'kirim', 9000000, '2026-12-28', 'tasdiq'), y(3, 'kirim', 700000, BU, 'kutmoqda'), y(4, 'chiqim', 500000, BU, 'tasdiq')], gap = Z => 'QOLDIQ ' + H.hisobla(Z).qoldiq.UZS / 100;
  const J = (t, aks) => SV.javobYoz(L, SV.savolOl(t, 'd', BU), 'd', gap, aks);
  teng('javob: bugun tushgani, kechagisi qo\'shilmaydi', /Bugun \(29\.12\.2026\)[^]*olgan|oldi: 3 000 000 so'm/.test(J('bugun qancha pul tushdi')) && !/9 000 000|12 000 000|QOLDIQ/.test(J('bugun qancha pul tushdi')), true);
  teng('javob: kutayotgani alohida', /Yana 1 ta yozuv tasdiq kutyapti/.test(J('bugun qancha pul tushdi')), true);
  teng('javob: AKS tushumi', /AKS bo'yicha mijozlardan tushgan to'lov: 12 345 678 so'm/.test(J('bugun qancha pul tushdi', { summa: 12345678 })), true);
  teng('javob: AKS o\'qilmasa raqam yo\'q', /o'qib bo'lmadi/.test(J('bugun qancha pul tushdi', { xato: 1 })), true);
  teng('javob: yozuv yo\'q kun', /tasdiqlangan kirim yozuvi yo'q/.test(J('25-dekabrda qancha tushdi')), true);
  teng('javob: qoldiq', J('qancha pul qoldi'), 'QOLDIQ 11500000'); teng('javob: kechagi qoldiq', J('kecha qancha qoldi'), '28.12.2026 kuni oxiriga: QOLDIQ 9000000');
  teng('javob: tushunmasa ochiq aytadi', /^Bu savolni to'liq tushunmadim/.test(J('ishlar qalay?')), true); }
// 6) ovoz: faqat ovoz fayli o'tadi, ikkala qulf ochilmaguncha hech narsa yuborilmaydi
{ const OV = require('../lib/hk_ovoz'), xato = f => { try { f(); return ''; } catch (e) { return e.message; } }, b64 = b => b.toString('base64'), mp4 = Buffer.concat([Buffer.from('\0\0\0\x18ftypmp42', 'latin1'), Buffer.alloc(3000)]);
  teng('ovoz: iPhone mp4', OV.ovozTekshir('data:audio/mp4;codecs=mp4a.40.2;base64,' + b64(mp4)).mime, 'audio/mp4'); teng('ovoz: bo\'sh', /eshitilmadi/.test(xato(() => OV.ovozTekshir('data:audio/mp4;base64,' + b64(mp4.subarray(0, 500))))), true);
  teng('ovoz: boshqa fayl', /ovoz emas/.test(xato(() => OV.ovozTekshir('data:audio/mp4;base64,' + b64(Buffer.alloc(3000, 65))))), true); teng('ovoz: rasm', /o'qilmadi/.test(xato(() => OV.ovozTekshir('data:image/png;base64,AAAA'))), true);
  teng('ovoz: kalitsiz yopiq', OV.bor(), false); }

// 7) takror: avval so'raladi. Javobni o'qish, o'xshashlik, gap bilan natija mosligi
{ const TK = require('../lib/hk_takror');
  const J = { "Ha, takror": 'takror', "takror edi": 'takror', 'такрор': 'takror', 'Ха такрор экан': 'takror', "ikki marta aytib yubordim": 'takror', "takror ikkinchisini olib tashla": 'takror', "yo'q takror": 'takror', "o'shaning o'zi": 'takror', "alohida emas": 'takror', "bitta to'lov": 'takror',
    "Yo'q, alohida": 'alohida', "alohida to'lov": 'alohida', "takror emas": 'alohida', "Йўқ, такрор эмас, алоҳида": 'alohida', "ikki marta berdim": 'alohida', "boshqa to'lov": 'alohida', "ikkalasi ham berilgan": 'alohida', "takror emas ikkinchi marta berdim": 'alohida',
    "ha": 'ha', "Ҳа.": 'ha', "yo'q": 'yoq', "Йўқ": 'yoq', "takrormi?": '', "takror yozuv bormi": '', "qancha pul qoldi": '', "rahmat": '', "Sardorga 5 mln berdim": '', "alohida yoki takror bilmayman": 'noaniq' };
  Object.entries(J).forEach(([g, k]) => teng('takror javobi: ' + g, TK.javobOl(g).j, k));
  teng('ataylab: yana', [TK.ataylab("yana 2 mln berdim"), TK.ataylab("Яна икки миллион бердим"), TK.ataylab("ikkinchi marta berdim 2 mln"), TK.ataylab("yana bir marta aytaman, 2 mln berdim"), TK.ataylab("azimga 2 mln berdim")], [true, true, true, false, false]);
  const e = o => Object.assign({ id: 5, tur: 'd_b', tiyin: 2e8, valyuta: 'UZS', tomon: '', egasi: '', egasi2: '', nima: 'benzin uchun', sana: '2026-12-29', reja: false, holat: 'kutmoqda', vaqt: new Date() }, o), ox = (a, b) => TK.oxshash(e(a), e(b), Date.now());
  teng('o\'xshash', [ox({}, {}), ox({ nima: "azimga ikki million so'm berdim benzin uchun" }, {}), ox({ nima: 'binzin' }, {}), ox({ nima: '' }, {}), ox({ nima: 'бензин учун' }, {}), ox({ tur: 'noaniq' }, {})], [true, true, true, true, true, true]);
  teng('o\'xshamas', [ox({ tiyin: 3e8 }, {}), ox({ valyuta: 'USD' }, {}), ox({ nima: 'svet uchun' }, {}), ox({ tur: 'b_d' }, {}), ox({ sana: '2026-12-28' }, {}), ox({ reja: true }, {}), ox({ tur: 'chiqim', tomon: 'Sardor', nima: '' }, { tur: 'chiqim', tomon: 'Botir', nima: '' })], [false, false, false, false, false, false, false]);
  teng('odam nomi qo\'shimchali', ox({ tur: 'chiqim', tomon: 'Sardorga', nima: '' }, { tur: 'chiqim', tomon: 'Sardor', nima: '' }), true);
  teng('bekor qilingan va qaytarilgani hisobga olinmaydi', TK.tirik([e({}), e({ id: 6, holat: 'qaytdi' }), e({ id: 7, holat: 'tasdiq' }), e({ id: 8, holat: 'tasdiq', storno_id: 7 }), e({ id: 9, holat: 'rad' })]).map(y => y.id), [5]);
  teng('yozuv raqami', [TK.raqamlar('№6 takror'), TK.raqamlar('6-yozuv takror'), TK.raqamlar('ikkinchisi takror')], [[6], [6], []]);
  teng('Claude\'ning ish haqidagi gapi', ["Yangi yozuv qo'shilmadi.", "Bu №5 ning takrorimi?", "№6 ni olib tashladim.", "3 000 000 so'm kimga berildi?", "Bu pul hisobga kirmaydi."].map(TK.davo), [true, true, true, false, false]); }

console.log((yom ? '✗ ' + yom + ' ta xato, ' : '✓ ') + ok + ' ta to\'g\'ri');
process.exit(yom ? 1 : 0);
