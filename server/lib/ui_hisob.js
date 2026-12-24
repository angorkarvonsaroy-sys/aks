// AKS TIZIM — 💬 «Hisob-kitob» tugmasi bosh sahifada (24.12.2026, direktor so'rovi). Bosilsa /hisob-kitob ochiladi.
// Index.html serverda qulflangan — bu skript sahifa oxiriga api/ui.js orqali qo'shiladi (ui_bank.js kabi), faqat direktor yoki «hisob_kitob» huquqi borga.
// Joyi: <main> boshida, «Bankka to'lov varag'i» tugmasidan keyin; u yashiringan bo'limlarda bu ham yashirinadi. Tasdiq kutayotgan yozuvlar soni tugmada ko'rinadi.
// Matn lotinda: ilovaning alifbo almashtirgichi kirillga o'zi o'giradi.
'use strict';

function aksHisob() {
  var g = function (id) { return document.getElementById(id); };
  var KOD0 = function () { try { return KOD; } catch (e) { return ''; } };
  var css = document.createElement('style');
  css.textContent = '.hkKir{display:block;width:100%;margin:0 0 14px;padding:16px;border:2px solid #0B3D2E;border-radius:12px;background:#fff;color:#0B3D2E;font-size:17px;font-weight:bold;cursor:pointer}'
    + '.hkKir b{display:inline-block;min-width:24px;margin-left:8px;padding:2px 7px;border-radius:12px;background:#B42318;color:#fff;font-size:14px}@media print{.hkKir{display:none!important}}';
  document.head.appendChild(css);
  var B = document.createElement('button'); B.type = 'button'; B.className = 'hkKir'; B.id = 'hkKir';
  var N = document.createElement('span'); N.textContent = '💬 Hisob-kitob'; var S = document.createElement('b'); S.style.display = 'none'; B.appendChild(N); B.appendChild(S);
  B.onclick = function () { var k = String(KOD0()).split('|')[0]; location.href = '/hisob-kitob' + (k ? '?k=' + encodeURIComponent(k) : ''); };
  var YASHIR = ['qadam', 'nazorat', 'ijro', 'topshiriq', 'devon', 'direktor', 'tashrif', 'shartnoma', 'hisobot', 'hujjat', 'taminot', 'xat', 'undiruv', 'yurist', 'sotuv'];
  function joyla() {
    var m = document.querySelector('main') || document.body, bank = m.querySelector(':scope > .bvKir');
    if (bank ? bank.nextElementSibling !== B : (B.parentNode !== m || (m.firstElementChild !== B))) m.insertBefore(B, bank ? bank.nextSibling : m.firstChild);
    var y = YASHIR.some(function (i) { var e = g('bolim-' + i); return !!(e && e.getClientRects().length); }); if ((B.style.display === 'none') !== y) B.style.display = y ? 'none' : '';
  }
  function soni() {
    if (document.hidden || String(KOD0()).indexOf('|') < 0) return;
    google.script.run.withSuccessHandler(function (r) { var n = (r && r.soni) || 0; S.textContent = n; S.style.display = n ? '' : 'none'; }).withFailureHandler(function () { }).hkSoni(KOD0());
  }
  var tek = function () { try { joyla(); } catch (e) { } }; tek(); setInterval(tek, 1500); document.addEventListener('click', function () { setTimeout(tek, 60); }, true);
  setTimeout(soni, 4000); document.addEventListener('visibilitychange', soni);
}

const SKRIPT = '<script>/* AKS: hisob-kitob tugmasi (24.12.2026) */(' + aksHisob.toString() + ')();</script>';
module.exports = { SKRIPT, aksHisob };
