// AKS TIZIM — «Янги шартнома» oynasi bilganini qayta so'ramaydi (22.12.2026, direktor so'rovi).
// Index.html serverda qulflangan — bu skript sahifa oxiriga api/ui.js orqali qo'shiladi, HAMMA xodimga (ui_qoshimcha.js, ui_qidiruv.js kabi).
//  1) SHARTNOMA TURI o'zi qo'yiladi: do'konning qurilish holati (01_Dokonlar H: «Тугалланган» / «Якунланмаган») va muddat (0 oy = 100% to'lov).
//     Tur qaysi shartnoma shabloni chop etilishini belgilaydi (lib/sotuv_hujjat.js SHABLON) — shuning uchun oy o'zgarsa tur ham o'zgaradi.
//     Xodim ro'yxatdan boshqasini tanlay oladi, lekin faqat tayyor / qurilayotgan qismini (ogohlantirish chiqadi); to'lov qismi doim oyga qarab turadi.
//  2) TANLANGAN SHART o'tadi: do'kon kartasidagi hisoblagichga yozilgan (yoki Прайсда qo'lda yozilib, do'kon ochilgan) boshlang'ich to'lov va oy shu
//     qurilmada do'kon raqami bilan 12 soat eslab turiladi (mijoz ma'lumoti saqlanmaydi). Karta qayta ochilsa, ilova yangilansa yoki do'kon shartnoma
//     oynasining o'zida tanlansa ham — katak bo'sh bo'lsa shu shart qo'yiladi. Xodim o'zi yozgan raqam hech qachon almashtirilmaydi.
// Matnlar lotinda: ilovaning alifbo almashtirgichi (alOgir) kirillga o'zi o'giradi.
'use strict';

function aksShartnoma() {
  var g = function (id) { return document.getElementById(id); };
  var ol = function (f, y) { try { return f(); } catch (e) { return y; } };   // sahifadagi oʻzgaruvchi yoʻq boʻlsa — zaxira qiymat
  var son = function (v) { return Number(String(v == null ? '' : v).replace(/\D/g, '')) || 0; };
  var pulM = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); };
  var dokon = function () { return ol(function () { return REJ === 'sotuv' ? sDokon : null; }, null); };

  // ---------------- eslab turish: { 'F-1-15': { b, o, t } }
  var KALIT = 'aks_shart', MUDDAT = 12 * 3600 * 1000, XOTIRA = {};
  function oqi() {
    var M = XOTIRA; try { M = JSON.parse(localStorage.getItem(KALIT) || '{}') || {}; } catch (e) { }
    var h = Date.now(), T = {}; Object.keys(M).forEach(function (k) { var z = M[k]; if (z && h - z.t < MUDDAT && h >= z.t) T[k] = z; }); return T;
  }
  function yoz(id, b, o) {   // boshlang'ichsiz va 36 oy — odatdagi holat, eslab turilmaydi
    id = String(id || '').trim(); if (!id) return; var M = oqi();
    if (!b && o === 36) delete M[id]; else M[id] = { b: b, o: o, t: Date.now() };
    XOTIRA = M; try { localStorage.setItem(KALIT, JSON.stringify(M)); } catch (e) { }
  }
  var oyOl = function (e) { var v = e ? String(e.value).trim() : ''; return v === '' ? 36 : son(v); };
  var shartMatn = function (z) { return (z.b ? pulM(z.b) + ' so\'m boshlang\'ich' : 'boshlang\'ichsiz') + ', ' + (z.o ? z.o + ' oy' : '100% to\'lov'); };

  // ---------------- izoh satrlari
  function izoh(id, oldin, matn, xato) {
    var n = g(id); if (!n) { if (!matn || !oldin || !oldin.parentNode) return; n = document.createElement('div'); n.id = id; n.style.cssText = 'font-size:12.5px;line-height:1.4;margin:5px 2px 2px'; oldin.parentNode.insertBefore(n, oldin.nextSibling); }
    if (n.getAttribute('data-m') === matn) return;
    n.setAttribute('data-m', matn); n.style.color = xato ? '#B42318' : '#067647'; n.style.display = matn ? 'block' : 'none'; n.textContent = matn;
  }

  // ---------------- 1) shartnoma turi
  var QOL = null;   // xodim qo'lda tanlagan tayyor/qurilayotgan: { id, b }
  var TAYYOR = 'Тайёр', QURIL = 'Қурилаётган';
  function holat(d) { var q = String(d.qurilish || '').trim();
    return /^(Тугалланган|Tugallangan)$/i.test(q) ? TAYYOR : /^(Якунланмаган|Қурилаётган|Yakunlanmagan)$/i.test(q) ? QURIL : ''; }
  var boshi = function (t) { return t.indexOf(TAYYOR) === 0 ? TAYYOR : t.indexOf(QURIL) === 0 ? QURIL : ''; };
  function turQoy(yakun) {   // yakun — «Hisoblash» oldidan: bo'sh oy serverda 0 (100%) deb olinadi
    var e = g('sTuri'), o = g('sOy'), d = dokon(); if (!e || !o) return;
    if (!d) { izoh('aksTurIzoh', e, ''); return; }
    if (QOL && QOL.id !== d.id) QOL = null;
    var baza = holat(d), b = QOL ? QOL.b : baza;
    if (!b) { e.value = ''; izoh('aksTurIzoh', e, '⚠ ' + d.id + ' do\'konining qurilish holati bazada yozilmagan. Turini o\'zingiz tanlang.', 1); return; }
    if (String(o.value).trim() === '' && !yakun) return;
    var oy = son(o.value), T = ol(function () { return SD.turlar; }, []) || [];
    var t = T.filter(function (x) { return boshi(x) === b && (/100\s*%/.test(x)) === (oy === 0); });
    if (t.length !== 1) return;
    e.value = t[0]; if (e.value !== t[0]) return;
    var tolov = oy ? oy + ' oyga bo\'lib to\'lash' : '100% to\'lov';
    if (baza && b !== baza) izoh('aksTurIzoh', e, '⚠ Bazada ' + d.id + ' ' + (baza === TAYYOR ? 'qurilishi tugagan' : 'qurilishi bitmagan') + ' deb turibdi, siz boshqasini tanladingiz. Tekshiring.', 1);
    else izoh('aksTurIzoh', e, '✓ Turi o\'zi qo\'yildi: ' + d.id + (b === TAYYOR ? ' qurilishi tugagan, ' : ' qurilishi bitmagan, ') + tolov + '.');
  }
  function turTanlandi() { var d = dokon(), b = boshi(String(g('sTuri').value || '')); if (!d) return; QOL = b && b !== holat(d) ? { id: d.id, b: b } : null; turQoy(); }

  // ---------------- 2) boshlang'ich to'lov va oy
  var AVTO = null;   // skript qo'ygan shart: { id, b, o }
  function shartQoy() {   // katak bo'sh bo'lsagina; true — qo'yildi
    var e = g('sBoshl'), o = g('sOy'), d = dokon(); if (!e || !o || !d) return false;
    if (AVTO && AVTO.id !== d.id) {   // boshqa do'kon tanlandi: oldingisi uchun o'zi qo'yilgan shart qolib ketmasin
      if (son(e.value) === AVTO.b && oyOl(o) === AVTO.o) { e.value = ''; o.value = '36'; } AVTO = null; }
    var z = oqi()[d.id], qoydi = false;
    if (z && String(e.value).trim() === '' && (oyOl(o) === 36 || oyOl(o) === z.o)) { e.value = z.b ? pulM(z.b) : ''; o.value = String(z.o); AVTO = { id: d.id, b: z.b, o: z.o }; qoydi = true; }
    izoh('aksBoshlIzoh', e, AVTO ? '✓ ' + d.id + ' uchun hisoblangan shart qo\'yildi: ' + shartMatn(AVTO) + '. Kerak bo\'lsa o\'zgartiring.' : '');
    return qoydi;
  }
  function formaOzgardi() { AVTO = null; izoh('aksBoshlIzoh', g('sBoshl'), ''); var d = dokon(); if (d) yoz(d.id, son(g('sBoshl').value), oyOl(g('sOy'))); turQoy(); }
  function kartaOzgardi() { var id = ol(function () { return DKK.d.id; }, ''); if (id) yoz(id, son((g('dkKb') || {}).value), oyOl(g('dkKo'))); }

  // ---------------- ilova funksiyalariga ulanish (nomi bo'yicha chaqiriladi, asli o'zgarmaydi)
  function ula(nom, yasa) { var asl = window[nom]; if (typeof asl !== 'function' || asl.aksShart) return; var y = yasa(asl); y.aksShart = 1; for (var k in asl) if (!(k in y)) y[k] = asl[k]; window[nom] = y; return asl; }
  var jim = function (f) { try { return f(); } catch (e) { try { console.error('aksShartnoma:', e); } catch (x) { } } };

  ula('dokonTanla', function (asl) { return function () { var r = asl.apply(this, arguments); jim(function () { shartQoy(); turQoy(); }); return r; }; });
  ula('qadam', function (asl) { return function (n) { var r = asl.apply(this, arguments);
    jim(function () { if (n === 3 && dokon()) { shartQoy(); turQoy(); }
      if (n === 1 && ol(function () { return !sDokon && !sMijoz; }, false)) { AVTO = null; QOL = null; if (g('sOy')) g('sOy').value = '36'; izoh('aksBoshlIzoh', g('sBoshl'), ''); } });   // saqlangandan keyin keyingi shartnomaga eski oy o'tmasin
    return r; }; });
  // do'kon kartasi / tarif → shartnoma: shart eslab qolinadi; bo'sh (0) kelsa eslab turilgani qo'yiladi. Tarif katagi «boshlang'ichsiz» — aniq tanlov
  var TARIF = 0;
  ula('dkKTarif', function (asl) { return function () { TARIF = 1; try { return asl.apply(this, arguments); } finally { TARIF = 0; } }; });
  ula('stShartnomaga', function (asl) { return function (id, b, o) { jim(function () { var bb = Math.round(Number(b) || 0), oo = o === 0 ? 0 : (Number(o) || 36); if (bb || oo !== 36 || TARIF) yoz(id, bb, oo); }); return asl.apply(this, arguments); }; });
  ula('stKelganQoy', function (asl) { return function () { var bor = ol(function () { return !!stKelgan; }, false), r = asl.apply(this, arguments);
    jim(function () { if (!bor || ol(function () { return !!stKelgan; }, true) || !dokon()) return; AVTO = null; izoh('aksBoshlIzoh', g('sBoshl'), '');
      if (shartQoy() && typeof sOk === 'function') sOk('sOk', '🏬 ' + dokon().id + ' tanlandi — ' + shartMatn(AVTO) + '. Endi mijozni tanlang.'); turQoy(); });
    return r; }; });
  // Прайсда qo'lda yozilgan shart (PRSH 4) bilan do'kon ochilsa — kartadagi hisoblagichga o'tadi
  var PRBOS = 0;
  function praysdan(id) { if (Date.now() - PRBOS > 2000) return; var m = ol(function () { return PRSH === 4 && PR && PR.maxsus ? PR.maxsus : null; }, null); if (m) yoz(id, Math.round(Number(m.boshl) || 0), Number(m.oy) || 36); }
  var dkAsl = ula('dkKartaOch', function (asl) { return function (id) { jim(function () { praysdan(id); }); return asl.apply(this, arguments); }; });
  if (dkAsl && window.dokonKarta === dkAsl) window.dokonKarta = window.dkKartaOch;
  ula('dkKartaChiz', function (asl) { return function (r) { var n = asl.apply(this, arguments);
    jim(function () { var d = r && r.d, b = g('dkKb'), o = g('dkKo'), z = d && !d.egasi && oqi()[d.id]; if (!z || !b || !o || String(b.value).trim() !== '') return;
      if (!z.o) return;   // 100% to'lov — hisoblagich emas, tarif katagi
      b.value = z.b ? pulM(z.b) : ''; o.value = String(z.o); var t = g('dkKnat'); if (t && !t.textContent) t.textContent = 'Oxirgi yozilgan shart: ' + shartMatn(z) + '.'; });
    return n; }; });

  document.addEventListener('input', function (ev) { var i = ev.target && ev.target.id; if (i === 'sOy' || i === 'sBoshl') jim(formaOzgardi); else if (i === 'dkKb' || i === 'dkKo') jim(kartaOzgardi); });
  document.addEventListener('change', function (ev) { if (ev.target && ev.target.id === 'sTuri') jim(turTanlandi); });
  document.addEventListener('click', function (ev) { var t = ev.target; if (!t || !t.closest) return;
    if (t.closest('#prK')) PRBOS = Date.now();
    if (t.closest('#sHisobla')) jim(function () { turQoy(1); });
    else if (t.closest('#s3 .tez button')) setTimeout(function () { jim(formaOzgardi); }, 0);   // tugmaning o'zi kataklarni yozib bo'lgach
  }, true);
}

const SKRIPT = '<script>/* AKS: shartnoma turi va sharti o\'zi qo\'yiladi (22.12.2026) */(' + aksShartnoma.toString() + ')();</script>';
module.exports = { SKRIPT, aksShartnoma };
