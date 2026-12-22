// AKS TIZIM — 🏦 «Bankka to'lov varag'i» tugmasi (22.12.2026, direktor so'rovi).
// Index.html serverda qulflangan — bu skript sahifa oxiriga api/ui.js orqali qo'shiladi (ui_qoshimcha.js, ui_shartnoma.js kabi).
//  0) SARLAVHA TAGIDA katta tugma: bosh sahifa, «To'lov kiritish» va «Mijozlar» da (direktor tugmani mijoz kartasi ichidan topolmadi). Bosilsa mijoz shu oynaning
//     o'zida tanlanadi — ism, shartnoma yoki do'kon bo'yicha qidiruv; yozilmagan paytda oxirgi tuzilgan shartnomalar turadi.
//     Bo'lim ichida emas, <main> ning birinchi bolasi: ilova bosh sahifani qayta chizsa ham o'chmaydi. Baribir ko'rinmay qolsa — pastki chetda suzib turadi (joyla).
//  Tugma yana: 1) mijoz kartasida har bir «💵 To'lov» tugmasi yonida; 2) «To'lov kiritish» da tanlangan shartnoma ostida; 3) to'lov saqlangach yashil qutida.
//  Bosilsa: summa so'raladi (o'zi 100 000 000 bo'lib ajraladi) → server PDF beradi (api/bank_varaq.js) → «Yuborish» (telefonning ulashish oynasi, Telegram) / «Yuklab olish».
//  Faqat «tolov» huquqi borga (buni server hal qiladi — api/ui.js skriptni boshqalarga qo'shmaydi) va faqat sotuv shartnomasida (27/…). Bazaga hech narsa yozilmaydi.
// Matnlar lotinda: ilovaning alifbo almashtirgichi (alOgir) kirillga o'zi o'giradi.
'use strict';

function aksBank() {
  var g = function (id) { return document.getElementById(id); };
  var ol = function (f, y) { try { return f(); } catch (e) { return y; } };
  var son = function (v) { return String(v == null ? '' : v).replace(/\D/g, '').replace(/^0+/, ''); };
  var pulM = function (v) { return son(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); };
  var NOM = '🏦 Bankka to\'lov varag\'i', SOTUV = /tolovOch\('(27\/[^']+)'/;   // ijara (IJ-27/…) emas

  var css = document.createElement('style');
  css.textContent = '#bvFon{position:fixed;inset:0;z-index:90;background:rgba(0,0,0,.45);display:none;align-items:center;justify-content:center;padding:16px}'
    + '#bvOyna{background:#fff;color:#1D2939;border-radius:14px;width:100%;max-width:430px;max-height:calc(100vh - 32px);overflow:auto;padding:18px 16px}'
    + '#bvOyna .bvH{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}#bvOyna .bvH b{font-size:18px;line-height:1.3}'
    + '#bvOyna button{width:100%;margin:12px 0 0;padding:14px;border-radius:10px;font-size:16px;font-weight:bold;cursor:pointer;border:1px solid #1F4E78;background:#fff;color:#1F4E78}'
    + '#bvOyna button.bvA{background:#0B3D2E;border-color:#0B3D2E;color:#fff}#bvOyna button:disabled{opacity:.6}'
    + '#bvOyna .bvH button{width:auto;margin:0;padding:6px 12px;font-size:16px;border-color:#D0D5DD;color:#344054}'
    + '#bvOyna label{display:block;margin:14px 0 6px;font-size:14px;color:#475467}#bvSumma{width:100%;box-sizing:border-box;padding:14px 12px;font-size:22px;font-weight:bold;border:1px solid #98A2B3;border-radius:10px}'
    + '#bvM{margin-top:12px;font-size:14px;line-height:1.45}#bvM .x{color:#B42318}#bvM .t{background:#F9FAFB;border-radius:8px;padding:10px 12px;margin-top:8px}'
    + '#bvQ input{width:100%;box-sizing:border-box;padding:13px 12px;font-size:17px;border:1px solid #98A2B3;border-radius:10px}#bvQ small{color:#667085}'
    + '#bvOyna #bvL button{text-align:left;margin:8px 0 0;padding:11px 12px;font-size:15px;font-weight:normal;line-height:1.4;border-color:#D0D5DD;color:#1D2939}'
    + '#bvOyna button#bvB{width:auto;margin:8px 0 0;padding:7px 12px;font-size:13px;font-weight:normal;border-color:#D0D5DD}'
    + '.bvKir{display:block;width:100%;margin:0 0 14px;padding:16px;border:0;border-radius:12px;background:#0B3D2E;color:#fff;font-size:17px;font-weight:bold;cursor:pointer}'
    + '.bvKir.bvSuz{position:fixed;left:12px;right:12px;bottom:84px;width:auto;margin:0;z-index:60;box-shadow:0 4px 16px rgba(0,0,0,.3)}'
    + '@media print{.bvKir,#bvFon{display:none!important}}';
  document.head.appendChild(css);

  var H = null, SO = 0;   // H: { no, r (server javobi), fayl }
  function oynaYasa() {
    var f = g('bvFon'); if (f) return f;
    f = document.createElement('div'); f.id = 'bvFon';
    f.innerHTML = '<div id="bvOyna" role="dialog" aria-modal="true"><div class="bvH"><b>' + NOM + '<br><span id="bvNo" style="font-size:14px;color:#667085"></span></b><button type="button" id="bvX" aria-label="Yopish">✕</button></div>'
      + '<div id="bvQ"><label for="bvI">Kim uchun? Ism, shartnoma yoki do\'kon</label><input id="bvI" autocomplete="off" placeholder="Masalan: Karimov"><div id="bvL"></div></div>'
      + '<div id="bvS"><button type="button" id="bvB">‹ Boshqa mijoz</button><label for="bvSumma">Bankka topshiriladigan summa, so\'m</label><input id="bvSumma" inputmode="numeric" autocomplete="off" placeholder="0">'
      + '<div id="bvM"></div><button type="button" class="bvA" id="bvT">PDF tayyorlash</button><button type="button" class="bvA" id="bvY">📤 Yuborish (Telegram)</button><button type="button" id="bvO">⬇ Yuklab olish</button></div></div>';
    document.body.appendChild(f);
    f.addEventListener('mousedown', function (e) { if (e.target === f) yop(); });
    g('bvX').onclick = yop; g('bvT').onclick = tayyorla; g('bvY').onclick = yubor; g('bvO').onclick = yukla;
    g('bvB').onclick = function () { och(); }; g('bvI').addEventListener('input', royxat);
    var i = g('bvSumma');
    i.addEventListener('input', function () {   // o'ngdan sanalgan raqamlar soni bo'yicha kursor joyida qoladi
      var o = i.value.slice(i.selectionStart).replace(/\D/g, '').length, v = pulM(i.value); if (v !== i.value) i.value = v;
      var k = v.length; while (k > 0 && v.slice(k).replace(/\D/g, '').length < o) k--; try { i.setSelectionRange(k, k); } catch (e) { }
      if (H) { H.r = null; H.fayl = null; SO++; } holat(); });
    i.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); tayyorla(); } else if (e.key === 'Escape') yop(); });
    g('bvI').addEventListener('keydown', function (e) { if (e.key === 'Escape') yop(); });
    return f;
  }
  function yop() { SO++; H = null; var f = g('bvFon'); if (f) f.style.display = 'none'; }
  function qator(m, k) { var d = document.createElement('div'); d.className = k; d.textContent = m; g('bvM').appendChild(d); }
  function holat(kutmoqda, xato) {
    var r = H && H.r, t = g('bvT'); g('bvM').innerHTML = '';
    t.style.display = r ? 'none' : ''; t.disabled = !!kutmoqda; t.textContent = kutmoqda ? 'Tayyorlanmoqda…' : 'PDF tayyorlash';
    g('bvY').style.display = r && ulashsa() ? '' : 'none'; g('bvO').style.display = r ? '' : 'none';
    if (xato) qator(xato, 'x'); if (!r) return;
    qator('✅ PDF tayyor: ' + pulM(r.summa) + ' so\'m', 'k'); (r.ogoh || []).forEach(function (o) { qator('⚠ ' + o, 'x'); }); qator(r.maqsad, 't');
  }
  function fayl() {
    if (!H || !H.r) return null; if (H.fayl) return H.fayl;
    var b = atob(H.r.b64), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
    return (H.fayl = new File([a], H.r.nom, { type: 'application/pdf' }));
  }
  function ulashsa() { return ol(function () { var f = fayl(); return !!(f && navigator.share && navigator.canShare && navigator.canShare({ files: [f] })); }, false); }
  function tayyorla() {
    if (!H || g('bvT').disabled) return; var v = son(g('bvSumma').value); if (!v) { holat(0, 'Summani yozing.'); g('bvSumma').focus(); return; }
    var my = ++SO; holat(1);
    google.script.run.withSuccessHandler(function (r) { if (my !== SO || !H) return; H.r = r; H.fayl = null; try { g('bvSumma').blur(); } catch (e) { } holat(); })
      .withFailureHandler(function (e) { if (my === SO) holat(0, e && e.message ? e.message : String(e)); }).bankVaraq(ol(function () { return KOD; }, ''), { no: H.no, summa: v });
  }
  function yubor() {   // faqat fayl ulashiladi: matn ham qo'shilsa, ba'zi telefonda Telegram fayl o'rniga matnni oladi
    var f = fayl(); if (!f) return;
    navigator.share({ files: [f] }).catch(function (e) { if (e && e.name === 'AbortError') return; g('bvY').style.display = 'none'; qator('Ulashish oynasi ochilmadi. «Yuklab olish» ni bosing, keyin faylni Telegramdan yuboring.', 'x'); });
  }
  function yukla() {
    var f = fayl(); if (!f) return; var a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
  }
  // och('27/…', summa) — shartnoma ma'lum; och() — avval mijoz tanlanadi (tanlasa — nomi bilan)
  function och(no, summa, nomi) {
    oynaYasa(); SO++; H = no ? { no: no, r: null, fayl: null } : null; g('bvNo').textContent = no ? no + (nomi ? ' · ' + nomi : '') : '';
    g('bvQ').style.display = no ? 'none' : ''; g('bvS').style.display = no ? '' : 'none'; g('bvB').style.display = nomi ? '' : 'none'; g('bvFon').style.display = 'flex'; g('bvOyna').scrollTop = 0;
    if (no) { g('bvSumma').value = pulM(summa || ''); holat(); g('bvSumma').focus(); return; }
    g('bvI').value = ''; royxat(); yukLR();
  }
  var LR = null, LX = '';   // sotuv shartnomalari (server: shartnomalar — faqat shu xodimga ko'rinadiganlari)
  function yukLR() {
    LX = ''; google.script.run.withSuccessHandler(function (r) { LR = r || []; if (!H) royxat(); })
      .withFailureHandler(function (e) { LX = e && e.message ? e.message : String(e); if (!H) royxat(); }).shartnomalar(ol(function () { return KOD; }, ''));
  }
  var oddiy = function (t) { return ol(function () { return lat(String(t || '')); }, String(t || '').toLowerCase()); };
  function royxat() {
    var n = g('bvL'), q = oddiy(g('bvI').value), L = LR; n.innerHTML = '';
    var yoz = function (m) { var d = document.createElement('small'); d.style.cssText = 'display:block;margin-top:10px'; d.textContent = m; n.appendChild(d); };
    if (!L) { yoz(LX || 'Yuklanmoqda…'); return; }
    var raq = function (x) { return Number(String(x.no).split('/')[1]) || 0; };
    L = L.filter(function (x) { return /^27\//.test(x.no) && x.fish && !/bekor/i.test(x.holati || ''); });
    if (q) L = L.filter(function (x) { var h = oddiy(x.no + ' ' + x.fish + ' ' + x.dokon); return q.split(' ').every(function (s) { return h.indexOf(s) >= 0; }); });
    L = L.sort(function (a, b) { return raq(b) - raq(a); }).slice(0, q ? 12 : 5);
    yoz(!L.length ? 'Topilmadi. Familiyasini yoki shartnoma raqamini yozib ko\'ring.' : q ? 'Mijozni bosing:' : 'Oxirgi shartnomalar:');
    L.forEach(function (x) { var b = document.createElement('button'), f = document.createElement('b'), k = document.createElement('div'); b.type = 'button'; f.textContent = x.fish; k.textContent = x.no + ' · ' + x.dokon; k.style.color = '#667085';
      b.setAttribute('data-bv', x.no); b.appendChild(f); b.appendChild(k); b.onclick = function () { och(x.no, '', x.fish); }; n.appendChild(b); });
  }
  // Katta tugma. Yashiriladigan bo'limlar nomma-nom: ro'yxatda yo'q (yangi) bo'lim ochilsa tugma qoladi — adashib yashirinib qolgandan ko'ra ortiqcha turgani yaxshi.
  var YASHIR = ['qadam', 'nazorat', 'ijro', 'topshiriq', 'devon', 'direktor', 'tashrif', 'shartnoma', 'hisobot', 'hujjat', 'taminot', 'xat', 'undiruv', 'yurist', 'sotuv'];
  var KT = document.createElement('button'); KT.type = 'button'; KT.className = 'bvKir'; KT.textContent = NOM; KT.onclick = function () { och(); };
  var korinadi = function (e) { return !!(e && e.getClientRects().length); };
  function joyla() {
    var m = document.querySelector('main') || document.body; if (KT.parentNode !== m || m.firstElementChild !== KT) m.insertBefore(KT, m.firstChild);
    var yop = YASHIR.some(function (i) { return korinadi(g('bolim-' + i)); }); if ((KT.style.display === 'none') !== yop) KT.style.display = yop ? 'none' : '';
    if (yop) return;
    KT.classList.remove('bvSuz'); var r = KT.getBoundingClientRect(); if (r.width < 120 || r.height < 30 || r.left < -5 || r.right > window.innerWidth + 5) KT.classList.add('bvSuz');
  }

  function tugma(no, sinf, summaOl) {
    var b = document.createElement('button'); b.type = 'button'; b.className = sinf; b.setAttribute('data-aks-bank', no); b.textContent = NOM;
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); och(no, summaOl ? summaOl() : ''); }); return b;
  }
  function mijozda(k) {   // «💵 To'lov» tugmalari yoniga
    [].forEach.call(k.querySelectorAll('button[onclick*="tolovOch("]'), function (t) {
      var m = SOTUV.exec(t.getAttribute('onclick')); if (!m || (t.nextElementSibling && t.nextElementSibling.hasAttribute('data-aks-bank'))) return;
      var s = ol(function () { return MJ.shartnomalar.filter(function (x) { return x.no === m[1]; })[0]; }, null); if (s && /bekor/i.test(s.holati || '')) return;
      t.parentNode.insertBefore(tugma(m[1], t.className), t.nextSibling); });
  }
  function tolovda(k) {   // tanlangan shartnoma kartasi ostida; «Summa» yozilgan bo'lsa — o'sha qo'yiladi
    var s = ol(function () { return tanlangan; }, null); if (!s || !/^27\//.test(s.no) || /bekor/i.test(s.holati || '') || k.querySelector('[data-aks-bank]') || !k.firstChild) return;
    k.appendChild(tugma(s.no, 'ikkinchi', function () { return (g('summa') || {}).value; }));
  }
  function saqlangach(k) {   // «✅ Saqlandi: 27/…»
    if (k.querySelector('[data-aks-bank]')) return; var b = k.querySelector('b'), m = b && /^27\/\S+$/.exec(b.textContent.trim()); if (!m || !/Saqlandi|Сақланди/.test(k.textContent)) return;
    var t = tugma(m[0], 'ikkinchi'); t.style.cssText = 'width:auto;margin:8px 0 0;padding:9px 16px;font-weight:bold;display:block'; k.appendChild(t);
  }
  [['mjKarta', mijozda], ['karta', tolovda], ['ok', saqlangach]].forEach(function (z) {
    var k = g(z[0]); if (!k) return; var f = function () { try { z[1](k); } catch (e) { try { console.error('aksBank:', e); } catch (x) { } } };
    f(); try { new MutationObserver(f).observe(k, { childList: true, subtree: true }); } catch (e) { } });
  var tek = function () { try { joyla(); } catch (e) { } }; tek(); setInterval(tek, 1500); document.addEventListener('click', function () { setTimeout(tek, 60); }, true);
  window.aksBankOch = och;
}

const SKRIPT = '<script>/* AKS: bankka to\'lov varag\'i (22.12.2026) */(' + aksBank.toString() + ')();</script>';
module.exports = { SKRIPT, aksBank };
