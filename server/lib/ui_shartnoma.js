// AKS TIZIM — «Янги шартнома» oynasi bilganini qayta so'ramaydi (22.12.2026, direktor so'rovi).
// Index.html serverda qulflangan — bu skript sahifa oxiriga api/ui.js orqali qo'shiladi, HAMMA xodimga (ui_qoshimcha.js, ui_qidiruv.js kabi).
//  1) SHARTNOMA TURI o'zi qo'yiladi: do'konning qurilish holati (01_Dokonlar H: «Тугалланган» / «Якунланмаган») va muddat (0 oy = 100% to'lov).
//     Tur qaysi shartnoma shabloni chop etilishini belgilaydi (lib/sotuv_hujjat.js SHABLON) — shuning uchun oy o'zgarsa tur ham o'zgaradi.
//     Xodim ro'yxatdan boshqasini tanlay oladi, lekin faqat tayyor / qurilayotgan qismini (ogohlantirish chiqadi); to'lov qismi doim oyga qarab turadi.
//  2) TANLANGAN SHART o'tadi: do'kon kartasidagi hisoblagichga yozilgan (yoki Прайсда qo'lda yozilib, do'kon ochilgan) boshlang'ich to'lov va oy shu
//     qurilmada do'kon raqami bilan 12 soat eslab turiladi (mijoz ma'lumoti saqlanmaydi). Karta qayta ochilsa, ilova yangilansa yoki do'kon shartnoma
//     oynasining o'zida tanlansa ham — katak bo'sh bo'lsa shu shart qo'yiladi. Xodim o'zi yozgan raqam hech qachon almashtirilmaydi.
//  3) HISOB ESKIRMAYDI: «Hisoblash» dan keyin shart o'zgarsa — «Keyingi qadam» yopiladi va o'zi qayta hisoblanadi. Avval tasdiq oynasida ESKI narx va
//     jadval ko'rinib, serverda yangi shart saqlanardi. Oy bo'sh qolsa — 100% to'lov deb olinmaydi, yozish so'raladi.
//  4) Direktor qo'lda yozgan 1 m² narxi faqat o'sha do'kon uchun: boshqa do'konga va keyingi shartnomaga o'tib ketmaydi, tasdiqda aytiladi.
//  5) Do'kon bronda bo'lsa, mijoz ma'lumotida shartnomada bo'sh chiqadigan joy bo'lsa — tanlanganda va tasdiqda ko'rinadi (to'xtatmaydi).
//  6) Saqlangach «To'lov kiritish» tugmasi shu shartnoma bilan ochiladi; bronda yozilgan pul haqidagi eslatma PDF dan keyin ham turadi.
//  7) Yangi mijoz formasi: ilova yangilanib ketsa yozilgani tiklanadi (sessionStorage, 3 soat; pasport raqami va JSHSHIR saqlanmaydi).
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

  // ---------------- 3) hisob eskirmasin
  var SHK = ['sTuri', 'sSana', 'sOy', 'sBoshl', 'sBkun', 'sTkun', 'sBirinchi', 'sNarxQolda'], HIS = null, HT = 0, QAYTA = 0;
  function shartSatr() { var d = dokon(); return [d ? d.id : ''].concat(SHK.map(function (i) { var v = String((g(i) || {}).value || '').trim(); return /^(sBoshl|sNarxQolda)$/.test(i) ? String(son(v)) : v; })).join('|'); }
  function hisobOldidan() {   // false — to'xtatiladi
    var o = g('sOy'), d = dokon(), k = g('s3Keyin'); if (!o || !d) return true;
    clearTimeout(HT); if (k) k.classList.add('yashirin');
    if (String(o.value).trim() === '') { if (typeof sXato === 'function') sXato('s3Xato', 'Muddatli to\'lov oyini yozing (100% to\'lov bo\'lsa — 0).'); return false; }
    turQoy(1);
    if (son(o.value) === 0) {   // 100%: boshlang'ich — to'liq qiymatning o'zi
      var e = g('sBoshl'), baza = Math.round(d.maydon * d.baza), q = son((g('sNarxQolda') || {}).value), c = son(e.value);
      if (!c || c === baza) e.value = pulM(Math.round(d.maydon * (q || d.baza))); }
    HIS = shartSatr(); return true;
  }
  function eskirdi() {
    if (HIS === null || shartSatr() === HIS) return;
    var k = g('s3Keyin'), h = g('sHisob'); if (k) k.classList.add('yashirin'); if (h) h.textContent = 'Shart o\'zgardi — qayta hisoblanadi…';
    clearTimeout(HT); HT = setTimeout(function () { jim(function () {
      var v = function (i) { return String((g(i) || {}).value || '').trim(); }, s3 = g('s3');
      if (shartSatr() === HIS && k && !k.classList.contains('yashirin')) return;
      if (!s3 || s3.classList.contains('yashirin') || !v('sTuri') || v('sOy') === '' || !v('sSana') || (son(v('sOy')) && !v('sBirinchi'))) { if (h) h.textContent = 'Shart o\'zgardi. «Hisoblash» tugmasini bosing.'; return; }
      g('sHisobla').click(); }); }, 900);
  }
  function hisobMosmi() {   // ekrandagi hisob hozirgi kataklarnikimi (kechikkan javob ham ushlanadi)
    if (HIS !== shartSatr()) return false;
    var r = ol(function () { return sHisobN; }, null); if (!r || !r.jadval) return true;
    var oy = son(g('sOy').value), O = r.jadval.filter(function (j) { return j.t > 0; }), B = r.jadval.filter(function (j) { return j.t === 0; })[0], q = son((g('sNarxQolda') || {}).value);
    if (O.length !== oy || (q && r.narx !== q)) return false;
    return !oy || (O[0].sana === g('sBirinchi').value && (B ? B.summa : 0) === son(g('sBoshl').value));
  }
  function keyinMumkinmi() {
    if (!dokon() || hisobMosmi()) { QAYTA = 0; return true; }
    if (HIS === shartSatr() && ++QAYTA > 2) { QAYTA = 0; return true; }   // to'siq hech qachon boshi berk ko'cha bo'lmasin (saqlashda server baribir qayta hisoblaydi)
    g('sHisobla').click(); return false;
  }

  // ---------------- 4) qo'lda yozilgan narx boshqa do'konga o'tmasin
  var QN = '';
  function narxTozala() { var n = g('sNarxQolda'), d = dokon(); if (n && n.value && d && QN !== d.id) { n.value = ''; QN = ''; } }

  // ---------------- 5) bron va mijoz ma'lumoti haqida ogohlantirish
  var kunM = function (i) { return String(i || '').split('-').reverse().join('.'); }, tel9 = function (t) { return String(t || '').replace(/\D/g, '').slice(-9); };
  var ismL = function (t) { return ol(function () { return lat(String(t || '')); }, String(t || '').toLowerCase().trim()); };
  function bronMatn() {   // { m: matn, x: ogohlantirishmi }
    var d = dokon(), L = d && d.bron; if (!L || !L.length) return null;
    var mj = ol(function () { return sMijoz; }, null), seniki = function (b) { return mj && ((tel9(b.tel).length === 9 && tel9(b.tel) === tel9(mj.tel)) || ismL(b.fish) === ismL(mj.fish)); };
    var pul = L.filter(function (b) { return b.pul; }).map(function (b) { return '«' + b.pul + '»'; }), P = pul.length ? ' Bron izohida pul yozilgan: ' + pul.join(', ') + '. Olingan bo\'lsa, shartnoma saqlangach to\'lov qilib kiriting.' : '';
    if (L.some(seniki)) return { m: '✓ ' + d.id + ' shu mijozning bronida.' + P, x: 0 };
    var b = L.filter(function (z) { return !z.otdi; })[0] || L[L.length - 1];
    return { m: '🔒 ' + d.id + (b.otdi ? ' bronining muddati ' + kunM(b.tugash) + ' da o\'tgan, lekin yopilmagan: ' : ' bronda: ') + b.fish + (b.otdi ? '' : ', ' + kunM(b.tugash) + ' gacha') + (b.kim ? ' (qo\'ygan: ' + b.kim + ')' : '') + '. Boshqa odamga sotishdan oldin aniqlang.' + P, x: 1 };
  }
  function bronIzoh() { var b = bronMatn(); izoh('aksBronIzoh', g('sDokonKarta'), b ? b.m : '', b && b.x); }
  function mijozKam(x) { if (!x) return []; var b = function (k) { return !String(x[k] || '').trim(); }, bor = { pasport: 'pasport', JSHSHIR: 'jshshir', 'manzil (tuman)': 'tuman', telefon: 'tel' };
    if (x.kam) return x.kam.filter(function (k) { return !bor[k] || b(bor[k]); });
    return Object.keys(bor).filter(function (k) { return b(bor[k]); }); }
  var kamMatn = function (K) { return K.length ? '⚠ Mijoz ma\'lumotida kamchilik bor, shartnoma varag\'ida shunday chiqadi: ' + K.map(function (k) { return bor0(k) ? k + ' yo\'q' : k; }).join(', ') + '. Saqlashdan oldin to\'ldiring.' : ''; };
  var bor0 = function (k) { return !/tugagan|emas/.test(k); };
  function mijozIzoh(x) { izoh('aksMijozIzoh', g('sMijozKarta'), kamMatn(mijozKam(x)), 1); }
  function xulosaQosh() {
    var x = g('sXulosa'), s4 = g('s4'); if (!x || !dokon() || !s4 || s4.classList.contains('yashirin')) return;
    var L = [], b = bronMatn(), q = son((g('sNarxQolda') || {}).value), k = kamMatn(mijozKam(ol(function () { return sMijoz; }, null)));
    if (q) L.push('⚠ 1 m² narxi qo\'lda yozilgan: ' + pulM(q) + ' so\'m.'); if (b && b.x) L.push(b.m); if (k) L.push(k);
    var e = g('aksXulosa'); if (e) e.parentNode.removeChild(e); if (!L.length) return;
    e = document.createElement('div'); e.id = 'aksXulosa'; e.style.cssText = 'margin-top:8px;color:#B42318;font-size:13.5px;line-height:1.45';
    L.forEach(function (m) { var p = document.createElement('div'); p.textContent = m; p.style.marginTop = '4px'; e.appendChild(p); }); x.appendChild(e);
  }

  // ---------------- 6) saqlangach
  var OXIR = null;   // { no, pul }
  function saqlangach() {
    [['sNarxQolda', ''], ['sBkun', '3'], ['sTkun', '25']].forEach(function (z) { if (g(z[0])) g(z[0]).value = z[1]; }); QN = ''; HIS = null; clearTimeout(HT);
    if (typeof birinchiHisobla === 'function') birinchiHisobla();
    izoh('aksMijozIzoh', g('sMijozKarta'), ''); bronIzoh();
    var k = g('sOk'), m = k && /pdfYarat\('(27\/\d+)'/.exec(k.innerHTML); if (!m) return;
    var o = [].filter.call(k.querySelectorAll('.qizil'), function (e) { return /bronida pul|бронида пул/i.test(e.textContent); })[0];
    OXIR = { no: m[1], pul: o ? o.textContent.trim() : '' }; okTugma();
    if (!k.aksKuz) { k.aksKuz = 1; try { new MutationObserver(function () { jim(okTugma); }).observe(k, { childList: true }); } catch (e) { } }
  }
  function okTugma() {   // PDF tayyor bo'lgach oyna qayta yoziladi — tugma va eslatma qaytib qo'yiladi
    var k = g('sOk'); if (!OXIR || !k || k.innerHTML.indexOf(OXIR.no) < 0) return;
    if (OXIR.pul && !/bronida pul|бронида пул/i.test(k.textContent)) { var d = document.createElement('div'); d.className = 'qizil'; d.style.cssText = 'margin:6px 0;font-weight:bold'; d.textContent = OXIR.pul; k.appendChild(d); }
    if (g('aksTolB') || typeof tolovOch !== 'function' || !ol(function () { return ADMIN || HUQUQ.indexOf('tolov') >= 0; }, false)) return;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'aksTolB'; b.className = 'ikkinchi'; b.textContent = '💵 To\'lov kiritish'; var no = OXIR.no;
    b.onclick = function () { jim(function () { tolovgaOt(no); }); }; k.appendChild(b);
  }
  function tolovgaOt(no) {   // yangi shartnoma to'lov ro'yxatida hali yo'q — ro'yxat qayta yuklanadi va shartnoma o'zi tanlanadi
    try { tolovTayyor = false; } catch (e) { } tolovOch(no); var n = 0;
    (function kut() { var L = ol(function () { return SH; }, []) || [], s = L.filter(function (x) { return x.no === no; })[0], t = ol(function () { return tanlangan; }, null);
      if (t) return; if (s && typeof tanla === 'function') { tanla(s); return; } if (++n < 60) setTimeout(kut, 250); })();
  }

  // ---------------- 7) yangi mijoz formasi: yozilgani yo'qolmasin
  var YK = ['yFish', 'yTel', 'yTel2', 'yPsana', 'yPmud', 'yIibv', 'yIibt', 'yMv', 'yMt', 'yMfy', 'yKocha', 'yUy', 'yXon', 'yIzoh'], YS = 'aks_yangi_mijoz', TIK = 0, TIKB = 0;
  var egasi = function () { var t = ol(function () { return KOD0; }, '') || ol(function () { return localStorage.getItem('aks_k'); }, '') || '', h = 7; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return h; };
  function yangiYoz() { var F = {}, bor = 0; YK.forEach(function (i) { var v = (g(i) || {}).value || ''; if (v) { F[i] = v; bor = 1; } });
    try { if (bor) sessionStorage.setItem(YS, JSON.stringify({ k: egasi(), t: Date.now(), f: F })); else sessionStorage.removeItem(YS); } catch (e) { } }
  function yangiUnut() { TIK = 0; izoh('aksYangiIzoh', g('sYangiBtn'), ''); try { sessionStorage.removeItem(YS); } catch (e) { } }
  function yangiTozala() { YK.concat(['yPas', 'yJsh']).forEach(function (i) { if (g(i)) g(i).value = ''; }); yangiUnut(); }
  function yangiTikla() {   // ilova ochilgach bir marta; do'kon kartasidan kelinganda tiklanmaydi (bron mijozi bilan aralashmasin)
    if (TIKB) return; TIKB = 1; var z = null; try { z = JSON.parse(sessionStorage.getItem(YS) || 'null'); } catch (e) { }
    if (!z || !z.f || z.k !== egasi() || Date.now() - z.t > 3 * 3600 * 1000 || ol(function () { return !!stKelgan; }, false) || ol(function () { return !!sMijoz; }, false)) { try { sessionStorage.removeItem(YS); } catch (e) { } return; }
    if (YK.some(function (i) { return !/^y(Iibv|Iibt|Mv|Mt)$/.test(i) && (g(i) || {}).value; })) return;
    YK.forEach(function (i) { var e = g(i); if (!e || !z.f[i]) return; e.value = z.f[i]; if ((i === 'yIibv' || i === 'yMv') && typeof e.onchange === 'function') e.onchange(); });
    g('sYangi').classList.remove('yashirin'); TIK = 1;
    izoh('aksYangiIzoh', g('sYangiBtn'), '✓ Oldin yozganingiz tiklandi. Pasport raqami va JSHSHIR telefonda saqlanmaydi, ularni qayta yozing.');
  }

  // ---------------- ilova funksiyalariga ulanish (nomi bo'yicha chaqiriladi, asli o'zgarmaydi)
  function ula(nom, yasa) { var asl = window[nom]; if (typeof asl !== 'function' || asl.aksShart) return; var y = yasa(asl); y.aksShart = 1; for (var k in asl) if (!(k in y)) y[k] = asl[k]; window[nom] = y; return asl; }
  var jim = function (f) { try { return f(); } catch (e) { try { console.error('aksShartnoma:', e); } catch (x) { } } };

  ula('dokonTanla', function (asl) { return function () { var r = asl.apply(this, arguments); jim(function () { narxTozala(); shartQoy(); turQoy(); bronIzoh(); }); return r; }; });
  ula('qadam', function (asl) { return function (n) { var r = asl.apply(this, arguments);
    jim(function () { if (n === 3 && dokon()) { shartQoy(); turQoy(); }
      if (n === 1 && ol(function () { return !sDokon && !sMijoz; }, false)) { AVTO = null; QOL = null; if (g('sOy')) g('sOy').value = '36'; izoh('aksBoshlIzoh', g('sBoshl'), ''); saqlangach(); } });   // saqlangandan keyin keyingi shartnomaga eski oy o'tmasin
    return r; }; });
  ['dokonRoyxat', 'rejim'].forEach(function (nom) { ula(nom, function (asl) { return function () { var r = asl.apply(this, arguments); jim(bronIzoh); return r; }; }); });
  ula('mijozTanla', function (asl) { return function (x) { var r = asl.apply(this, arguments); jim(function () { yangiUnut(); mijozIzoh(x); bronIzoh(); }); return r; }; });
  ula('shUI', function (asl) { return function () { var r = asl.apply(this, arguments); jim(yangiTikla); return r; }; });
  // do'kon kartasi / tarif → shartnoma: shart eslab qolinadi; bo'sh (0) kelsa eslab turilgani qo'yiladi. Tarif katagi «boshlang'ichsiz» — aniq tanlov
  var TARIF = 0;
  ula('dkKTarif', function (asl) { return function () { TARIF = 1; try { return asl.apply(this, arguments); } finally { TARIF = 0; } }; });
  ula('stShartnomaga', function (asl) { return function (id, b, o) { jim(function () { if (TIK) yangiTozala(); var bb = Math.round(Number(b) || 0), oo = o === 0 ? 0 : (Number(o) || 36); if (bb || oo !== 36 || TARIF) yoz(id, bb, oo); }); return asl.apply(this, arguments); }; });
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

  document.addEventListener('input', function (ev) { var i = ev.target && ev.target.id; if (i === 'sOy' || i === 'sBoshl') jim(formaOzgardi); else if (i === 'dkKb' || i === 'dkKo') jim(kartaOzgardi);
    if (i === 'sNarxQolda') { var d = dokon(); QN = d ? d.id : ''; } if (i === 'sQidir') izoh('aksMijozIzoh', g('sMijozKarta'), '');
    if (SHK.indexOf(i) >= 0) jim(eskirdi); if (i && i !== 'yPas' && i !== 'yJsh' && ev.target.closest('#sYangi')) jim(yangiYoz); });
  document.addEventListener('change', function (ev) { var i = ev.target && ev.target.id; if (i === 'sTuri') jim(turTanlandi);
    if (SHK.indexOf(i) >= 0) jim(eskirdi); if (i && ev.target.closest && ev.target.closest('#sYangi')) jim(yangiYoz); });
  document.addEventListener('click', function (ev) { var t = ev.target; if (!t || !t.closest) return;
    if (t.closest('#prK')) PRBOS = Date.now();
    if (t.closest('#sHisobla')) { if (jim(function () { return hisobOldidan(); }) === false) { ev.preventDefault(); ev.stopPropagation(); return; } }
    else if (t.closest('#s3Keyin')) { if (jim(function () { return keyinMumkinmi(); }) === false) { ev.preventDefault(); ev.stopPropagation(); return; } setTimeout(function () { jim(xulosaQosh); }, 0); }
    else if (t.closest('#s3 .tez button')) setTimeout(function () { jim(formaOzgardi); jim(eskirdi); }, 0);   // tugmaning o'zi kataklarni yozib bo'lgach
  }, true);
}

const SKRIPT = '<script>/* AKS: shartnoma turi va sharti o\'zi qo\'yiladi (22.12.2026) */(' + aksShartnoma.toString() + ')();</script>';
module.exports = { SKRIPT, aksShartnoma };
