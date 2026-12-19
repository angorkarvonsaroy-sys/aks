// AKS TIZIM — xodimlar ilovasiga (Index.html) server qo'shadigan kichik skript (19.12.2026, direktor qarori).
// Index.html serverda qulflangan holda turadi, shuning uchun bu ikki o'zgarish sahifa oxiriga shu yerdan qo'shiladi
// (api/ui.js, HAMMA xodimga — rolidan qat'i nazar). Index.html ning o'zi o'zgarmaydi.
//  1) 💰 Summa kataklari: hisoblagich «Бошланғич тўлов» (dkKb), Прайс «Бошланғич тўлов» (prB), sotuv tanlovi
//     «Қўлидаги пул» (stTb) va «Ойига тўлай олади» (stTo) — yozayotganda 100 000 000 bo'lib ajraladi. Ilovadagi tayyor
//     «pulk» usuli ishlatiladi. Bu kataklarni o'qiydigan kod raqam bo'lmagan belgini o'zi tashlab yuboradi
//     (dkKson, prHisobla) — hisob o'zgarmaydi. Qolgan summa kataklari avvaldan shunday ishlaydi.
//  2) 🔒 Bron oynasi «Мижоз Ф.И.Ш.» (brFish): birinchi harfdan tagida ro'yxat — avval Ташрифлар, keyin mijozlar bazasi
//     (server: api/bron_ism.js · bronIsmTaklif). Tanlansa ism va telefon tushadi.
//  3) 📝 Bronda turgan do'kon uchun «Шартнома тузиш» bosilsa — bron mijozi shartnomaning 1-qadamiga o'zi qo'yiladi:
//     bazada bo'lsa tanlanadi, bo'lmasa «Yangi mijoz» formasiga ismi va telefoni yoziladi.
'use strict';

function aksQoshimcha() {
  var PUL = ['dkKb', 'prB', 'stTb', 'stTo'];
  var g = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var tel9 = function (t) { return String(t || '').replace(/\D/g, '').slice(-9); };
  var telF = function (t) { var d = tel9(t); return d.length === 9 ? d.replace(/^(\d{2})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3 $4') : String(t || ''); };
  var dmy = function (s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : String(s || ''); };
  var latF = function (s) { try { if (typeof lat === 'function') return lat(String(s || '')); } catch (e) { } return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim(); };
  var kod = function () { try { return typeof KOD !== 'undefined' ? KOD : ''; } catch (e) { return ''; } };

  // 1) summa kataklari
  function pulQoy() {
    for (var i = 0; i < PUL.length; i++) {
      var e = g(PUL[i]); if (!e || e.getAttribute('data-aks-pul')) continue;
      e.setAttribute('data-aks-pul', '1'); e.classList.add('pulk'); e.setAttribute('inputmode', 'numeric');
      try { if (e.value && typeof pulB === 'function') { var y = pulB(e.value); if (y !== e.value) e.value = y; } } catch (x) { }
    }
  }

  // 2) bron oynasida ism tavsiyasi
  var TM = 0, SO = 0;
  function bronQoy() {
    var f = g('brFish'); if (!f || f.getAttribute('data-aks-ism')) return;
    f.setAttribute('data-aks-ism', '1'); f.setAttribute('autocomplete', 'off');
    var n = document.createElement('div'); n.className = 'natija'; n.id = 'brNatija'; n.style.display = 'none';
    f.parentNode.insertBefore(n, f.nextSibling);
    f.addEventListener('input', function () { clearTimeout(TM); var q = f.value.replace(/\s+/g, ' ').trim();
      if (!q) { SO++; n.style.display = 'none'; n.innerHTML = ''; return; }
      TM = setTimeout(function () { izla(q, f, n); }, 250); });
    f.addEventListener('keydown', function (e) { if (e.key === 'Escape') n.style.display = 'none'; });
    f.addEventListener('blur', function () { setTimeout(function () { n.style.display = 'none'; }, 200); });
  }
  function izla(q, f, n) {
    var my = ++SO;
    if (!(window.google && google.script && google.script.run)) return;
    google.script.run.withSuccessHandler(function (r) {
      if (my !== SO || !document.body.contains(f)) return;
      var L = (r && r.royxat) || [];
      if (!L.length) { n.innerHTML = '<div><small>Рўйхатда топилмади — исмни тўлиқ ёзинг</small></div>'; n.style.display = 'block'; return; }
      n.innerHTML = L.map(function (x, i) {
        return '<div data-i="' + i + '">' + (x.manba === 'tashrif'
          ? '<span class="teg">Ташриф' + (x.sana ? ' · ' + esc(dmy(x.sana)) : '') + '</span>'
          : '<span class="teg kok">Мижоз · ID ' + esc(x.mid) + '</span>')
          + ' <b>' + esc(x.fish) + '</b><br><small>' + esc(x.tel ? telF(x.tel) : 'телефон йўқ')
          + (x.maqsad ? ' · ' + esc(x.maqsad) : '') + (x.dokonlar && x.dokonlar.length ? ' · ' + esc(x.dokonlar.join(', ')) : '') + '</small></div>';
      }).join('');
      n.style.display = 'block';
      var D = n.querySelectorAll('div[data-i]');
      for (var k = 0; k < D.length; k++) (function (d) {
        d.style.cursor = 'pointer';
        d.addEventListener('mousedown', function (ev) { ev.preventDefault(); });   // tanlashdan oldin katak fokusni yo'qotmasin
        d.addEventListener('click', function () { var x = L[+d.getAttribute('data-i')]; if (!x) return;
          SO++; f.value = x.fish; var t = g('brTel'); if (t && x.tel) t.value = telF(x.tel);
          n.style.display = 'none'; n.innerHTML = ''; });
      })(D[k]);
    }).withFailureHandler(function (e) {
      if (my !== SO) return; n.innerHTML = '<div><small>⚠ ' + esc(e && e.message ? e.message : e) + '</small></div>'; n.style.display = 'block';
    }).bronIsmTaklif(kod(), q);
  }

  // 3) bron → shartnoma: bron mijozi shartnomaning 1-qadamiga
  function bronTop(dk) {
    dk = String(dk || '').trim().toUpperCase(); if (!dk) return null;
    try { if (typeof DKK !== 'undefined' && DKK && DKK.d && String(DKK.d.id).toUpperCase() === dk && DKK.d.bron && DKK.d.bron.fish) return DKK.d.bron; } catch (e) { }
    try { if (typeof ST !== 'undefined' && ST && ST.bron) { for (var i = 0; i < ST.bron.length; i++) { var b = ST.bron[i];
      if (String(b.dokon).toUpperCase() === dk && (b.holati === 'Faol' || b.holati === 'Muddati o\'tdi') && b.fish) return b; } } } catch (e) { }
    return null;
  }
  var KUT = null;
  function xabar(m) { try { if (typeof sOk === 'function') sOk('sOk', m); } catch (e) { } }
  function kutQoy() {
    if (!KUT) return; KUT.n++;
    var tayyor = false;
    try { tayyor = (typeof stKelgan === 'undefined' || !stKelgan) && typeof SD !== 'undefined' && SD && SD.mijozlar && !!g('sQidir'); } catch (e) { }
    if (!tayyor) { if (KUT.n < 80) setTimeout(kutQoy, 250); else KUT = null; return; }
    var k = KUT; KUT = null;
    try { if (typeof sMijoz !== 'undefined' && sMijoz) return; } catch (e) { }
    var t9 = tel9(k.tel), ln = latF(k.fish), M = SD.mijozlar || [], TS = SD.tashriflar || [];
    var mt = t9.length === 9 ? M.filter(function (x) { return tel9(x.tel) === t9; }) : [];
    var m = null;
    for (var i = 0; i < mt.length; i++) if (latF(mt[i].fish) === ln) { m = mt[i]; break; }
    if (!m && mt.length === 1) m = mt[0];
    if (!m) { var nm = M.filter(function (x) { return latF(x.fish) === ln; }); if (nm.length === 1 && ln.split(' ').length >= 2) m = nm[0]; }
    if (m && typeof mijozTanla === 'function') { mijozTanla(m); xabar('🔒 Бронда турган мижоз қўйилди: ' + m.fish + ' (ID ' + m.id + '). Текшириб, давом этинг.'); return; }
    var t = null; for (var j = 0; j < TS.length; j++) if (t9.length === 9 && tel9(TS[j].tel) === t9) { t = TS[j]; break; }
    var q = g('sQidir'); if (q) q.value = k.fish;
    var y = g('sYangi'); if (y) y.classList.remove('yashirin');
    if (g('yFish')) g('yFish').value = String(k.fish).toUpperCase();
    if (g('yTel') && t9.length === 9) g('yTel').value = telF(t9);
    if (t && g('yIzoh') && !g('yIzoh').value) g('yIzoh').value = 'Tashrifdan: ' + t.soni + ' marta kelgan, oxirgisi ' + t.sana;
    xabar('🔒 Бронда турган мижоз базада йўқ — исми ва телефони «Янги мижоз» формасига ёзилди. Паспорт маълумотларини тўлдиринг.');
  }
  function shartnomaUla() {
    if (typeof window.stShartnomaga !== 'function' || window.stShartnomaga.aksBron) return;
    var asl = window.stShartnomaga;
    var yangi = function (dokonId) {
      var b = bronTop(dokonId), r = asl.apply(this, arguments);
      if (b) { KUT = { fish: b.fish, tel: b.tel, n: 0 }; setTimeout(kutQoy, 300); }
      return r;
    };
    yangi.aksBron = 1; window.stShartnomaga = yangi;
  }

  function hammasi() { try { pulQoy(); } catch (e) { } try { bronQoy(); } catch (e) { } }
  try { shartnomaUla(); } catch (e) { }
  hammasi();
  try { new MutationObserver(hammasi).observe(document.body, { childList: true, subtree: true }); } catch (e) { }
}

const SKRIPT = '<script>/* AKS: summa kataklari, bron ismi (19.12.2026) */(' + aksQoshimcha.toString() + ')();</script>';
module.exports = { SKRIPT, aksQoshimcha };
