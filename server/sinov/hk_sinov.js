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

console.log((yom ? '✗ ' + yom + ' ta xato, ' : '✓ ') + ok + ' ta to\'g\'ri');
process.exit(yom ? 1 : 0);
