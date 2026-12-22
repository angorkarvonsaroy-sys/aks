// AKS TIZIM — 🏦 BANKKA TO'LOV VARAG'I (22.12.2026, direktor so'rovi): kassir mijoz pulini bankka topshirishi uchun bir betlik PDF.
// Ichida: summa (raqam va so'z bilan), to'lov maqsadi, oluvchi va uning bank rekvizitlari. Oy yozilmaydi (direktor: «qaysi oy uchun — shart emas»).
// Rekvizitlar shu yerda qayta terilmaydi — lib/kb_hujjat.js KB_MCHJ dan olinadi. Bazaga hech narsa yozmaydi. Telefonda o'qiladigan yirik yozuv.
'use strict';
const { KB_MCHJ: M } = require('./kb_hujjat');
const { sozBilan } = require('./sotuv_hujjat');
const { xatKirill } = require('./ism');
const s = v => String(v == null ? '' : v).trim();
const esc = x => s(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const pul = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

// o: { fish (bazadagi), blok, qavat, dokon, no } — api/kassa.js tolovMaqsad matnining oysiz ko'rinishi
function maqsad(o) {
  const joy = (s(o.blok) ? s(o.blok) + ' блок, ' : '') + (s(o.qavat) ? s(o.qavat) + '-қават, ' : '') + (s(o.dokon) ? s(o.dokon) + '-рақамли ' : '') + 'дўконни';
  return xatKirill(s(o.fish)) + 'нинг «Ангор Карвон Сарой» савдо мажмуасидан ' + joy + ' сотиб олиш учун тўлови (' + s(o.no) + '-сонли шартнома)';
}
const CSS = `*{box-sizing:border-box;margin:0;padding:0}
@page{size:A4 portrait;margin:0}
body{font-family:"DejaVu Sans","Liberation Sans",Arial,sans-serif;color:#111;background:#fff}
.varaq{width:210mm;padding:16mm 15mm}
h1{font-size:19pt;color:#1B3B5F;text-align:center;letter-spacing:.4px}
.sana{text-align:center;font-size:12pt;color:#4A5560;margin:2mm 0 8mm}
table{width:100%;border-collapse:collapse}
td{border:1px solid #B9C4D0;padding:4.2mm 4mm;vertical-align:middle;line-height:1.4}
td.y{width:46mm;background:#F4F6F9;color:#3A4652;font-size:12pt;font-weight:700}
td.q{font-size:15pt;font-weight:700;overflow-wrap:anywhere}
td.m{font-size:14pt}
.summa td{background:#FFFBF0}.summa .q{font-size:23pt}
.soz{display:block;font-size:12.5pt;font-weight:400;margin-top:1.5mm}
.r{white-space:nowrap;letter-spacing:.4px}`;
// o: { summa, sana ('dd.MM.yyyy'), maqsad (tayyor matn) }
function html(o) {
  const soz = sozBilan(o.summa), q = (y, v, k) => `<tr${k === 'summa' ? ' class="summa"' : ''}><td class="y">${y}</td><td class="q${k === 'm' ? ' m' : ''}">${v}</td></tr>`;
  return `<!DOCTYPE html><html lang="uz-Cyrl"><head><meta charset="utf-8"><title>Банкка тўлов варағи</title><style>${CSS}</style></head><body><div class="varaq">
<h1>БАНККА ТЎЛОВ УЧУН</h1><div class="sana">${esc(o.sana)}</div>
<table>
${q('Сумма', `<span class="r">${pul(o.summa)} сўм</span><span class="soz">${esc(soz.charAt(0).toUpperCase() + soz.slice(1))} сўм</span>`, 'summa')}
${q('Тўлов мақсади', esc(o.maqsad), 'm')}
${q('Олувчи', esc(M.nom))}
${q('Банк', esc(M.bank))}
${q('Ҳисоб рақами', `<span class="r">${esc(M.hr)}</span>`)}
${q('МФО', `<span class="r">${esc(M.mfo)}</span>`)}
${q('СТИР', `<span class="r">${esc(M.stir)}</span>`)}
</table></div></body></html>`;
}
async function pdf(o) { return require('./pdf').yasa(html(o), null, { printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } }); }

module.exports = { maqsad, html, pdf, pul };
