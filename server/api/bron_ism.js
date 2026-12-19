// AKS TIZIM — 🔒 Bron oynasida «Мижоз Ф.И.Ш.» uchun ism tavsiyasi (19.12.2026, direktor qarori).
// Xodim birinchi harflarni yozishi bilan tagida ro'yxat chiqadi: AVVAL «Ташрифлар» (01b_Tashrif_jurnali) dagi
// ro'yxatga olingan mijozlar (eng yangisi birinchi), KEYIN mijozlar bazasi (02_Mijozlar). Tanlangan ism va telefon katakka tushadi.
// Faqat o'qiydi, hech narsa yozmaydi. Mijozlar bazasi — faqat mijozlar bo'limiga ruxsati bor xodimga (mijozQidir qoidasi bilan bir xil).
'use strict';
const S = require('./sessiya');
const V = require('../lib/varaq');
const MJ = require('./mijoz');

const T_MAX = 8, M_MAX = 8;
const s = v => (v == null ? '' : String(v));
const telT = v => s(v).replace(/\D/g, '').slice(-9);
const dmyIso = v => { const m = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(s(v).trim()); return m ? m[3] + '-' + m[2] + '-' + m[1] : ''; };
// so'z boshidan mos kelsa — yuqoriroq; o'rtasidan mos kelsa — keyin
const ball = (ism, ql) => { const l = MJ._lat(ism); if (!ql) return 0; if (l.indexOf(ql) === 0) return 3; if ((' ' + l).indexOf(' ' + ql) >= 0) return 2; return l.indexOf(ql) >= 0 ? 1 : 0; };

async function bronIsmTaklif([kodSes, q0]) {
  const u = await S.ruxsat(kodSes, 'tashrif');
  const q = s(q0).replace(/\s+/g, ' ').trim();
  if (!q) return { royxat: [] };
  const ql = MJ._lat(q), qd = q.replace(/\D/g, '');
  const telMos = t => qd.length >= 4 && telT(t).indexOf(qd) >= 0;
  const R = [], kor = {};
  const kalit = (f, t) => MJ._lat(f) + '|' + telT(t);
  // 1) Ташрифлар — eng yangisi birinchi
  const T = await V.qatorlar('01b_Tashrif_jurnali');
  const TL = [];
  for (let i = T.length - 1; i >= 0; i--) {
    const r = T[i].r; if (!s(r[0]).trim()) continue;
    const fish = s(r[2]).replace(/\s+/g, ' ').trim(); if (!fish) continue;
    const b = Math.max(ball(fish, ql), telMos(r[3]) ? 3 : 0); if (!b) continue;
    const k = kalit(fish, r[3]); if (kor[k]) continue; kor[k] = 1;
    TL.push({ b, i, z: { manba: 'tashrif', fish, tel: telT(r[3]), sana: dmyIso(r[1]), maqsad: s(r[6]).replace(' масаласида', '') } });
  }
  TL.sort((a, c) => (c.b - a.b) || (c.i - a.i)).slice(0, T_MAX).forEach(x => R.push(x.z));
  // 2) mijozlar bazasi — mijozQidir ning o'zi (ko'rinish qoidalari bilan); ruxsat bo'lmasa — o'tkaziladi
  let baza = false;
  if (q.length >= 2) {
    try {
      const M = await MJ.mijozQidir([kodSes, q]); baza = true;
      const ML = [];
      (M.royxat || []).forEach((m, i) => { const fish = s(m.fish).replace(/\s+/g, ' ').trim(); if (!fish) return;
        const k = kalit(fish, m.tel); if (kor[k]) return; kor[k] = 1;
        ML.push({ b: Math.max(ball(fish, ql), telMos(m.tel) ? 3 : 0), i, z: { manba: 'mijoz', fish, tel: telT(m.tel), mid: s(m.id), dokonlar: (m.dokonlar || []).slice(0, 3) } }); });
      ML.sort((a, c) => (c.b - a.b) || (a.i - c.i)).slice(0, M_MAX).forEach(x => R.push(x.z));
    } catch (e) { if (!(e instanceof S.Xato)) console.error('bronIsmTaklif (baza):', e.message); }
  }
  return { royxat: R, baza, admin: !!u.admin };
}

module.exports = { bronIsmTaklif };
