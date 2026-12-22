// AKS TIZIM — xodimlar ilovasiga (Index.html) qo'shiladigan 🔍 UMUMIY QIDIRUV va do'kon kartasidagi bron telefoni (22.12.2026, direktor so'rovi).
// Index.html serverda qulflangan — bu skript sahifa oxiriga api/ui.js orqali qo'shiladi, Index.html ning o'zi o'zgarmaydi (ui_qoshimcha.js kabi).
//  1) Tepadagi qidiruv katagi (#qidI) endi hamma joydan topadi: bron, Ташриф, taklif, mijoz. Yozilishi bilan tagida ro'yxat chiqadi.
//     Katak yashirin turgan xodimda (mijozlarga ruxsati yo'q) ochiladi; eski ko'rinishda (kompyuter rejimi yo'q) — menyu tagiga qo'yiladi.
//  2) «Mijozlar» bo'limida: bazada yo'q, lekin bron yoki Ташрифда bor odam ro'yxat tagida chiqadi. «Tashrif» bo'limida — hamma kunlar bo'yicha qidiruv katagi.
//  4) «Ташриф» formasida «O‘» belgisi (telefon klaviaturasi) ismni rad ettirmaydi.
//  3) Do'kon kartasida «Бронда» satri tagida telefon (server faqat ruxsati bor xodimga yuboradi — api/sotuv.js).
// Matnlar lotinda: ilovaning o'z alifbo almashtirgichi (alOgir) kirillga o'zi o'giradi. Server: api/odam_qidir.js · odamQidir.
'use strict';

function aksQidiruv() {
  var g = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var telF = function (t) { var d = String(t || ''); return d.length === 9 ? d.replace(/^(\d{2})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3 $4') : d; };
  var telA = function (t) { var d = String(t || ''); return '<a class="aqTel" href="tel:' + (d.length === 9 ? '+998' : '') + esc(d) + '">📞 ' + esc(telF(d)) + '</a>'; };
  var dmy = function (s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : String(s || ''); };
  var ol = function (f, y) { try { return f(); } catch (e) { return y; } };   // Index.html dagi o'zgaruvchi (const/let) — bo'lmasa zaxira qiymat
  var kod = function () { return ol(function () { return KOD; }, ''); };
  var H = ol(function () { return HUQUQ; }, []).map(function (h) { return String(h).trim(); });
  var ADM = ol(function () { return ADMIN; }, false), YUR = ol(function () { return FAQAT_YURIST; }, false), MJB = ol(function () { return MJ_HUQ; }, false);
  var bor = function (h) { return ADM || H.indexOf(h) >= 0; };
  var TASH = bor('tashrif'), DKB = TASH || bor('shartnoma') || bor('xarita') || bor('xarita_moliya');
  var RUX = !YUR && (MJB || DKB);

  var css = document.createElement('style');
  css.textContent = '#aqPanel{display:none;position:fixed;z-index:65;background:#fff;color:#1D2939;border:1px solid #D0D5DD;border-radius:12px;box-shadow:0 12px 32px rgba(16,24,40,.22);overflow:auto;-webkit-overflow-scrolling:touch;padding:4px 14px 10px;font-size:14px}'
    + '.aqBosh{display:flex;align-items:center;justify-content:space-between;gap:10px;position:sticky;top:0;background:#fff;padding:8px 0;font-size:12.5px;color:#667085;border-bottom:1px solid #EAECF0}'
    + '.aqBosh button{width:auto;margin:0;padding:6px 12px;border:1px solid #D0D5DD;border-radius:8px;background:#fff;color:#344054;font-size:13px;cursor:pointer}'
    + '.aqOdam{padding:11px 0;border-bottom:1px solid #EAECF0}.aqOdam:last-child{border-bottom:0}.aqOdam>b{font-size:15px}'
    + '.aqTeg{font-size:11px;color:#B54708;background:#FEF0C7;border-radius:6px;padding:1px 7px;margin-left:6px;white-space:nowrap}'
    + '.aqTellar{margin:7px 0 2px;display:flex;flex-wrap:wrap;gap:7px;font-size:13px;color:#667085}'
    + '.aqTel{display:inline-block;padding:7px 13px;border-radius:16px;background:#ECFDF3;color:#067647;text-decoration:none;font-weight:700;font-size:15px;white-space:nowrap}'
    + '.aqJoy{display:flex;align-items:center;gap:8px;margin-top:7px;padding:8px 10px;border-radius:8px;background:#F9FAFB;font-size:13px;line-height:1.4}'
    + '.aqJoy span{flex:1;min-width:0}.aqJoy[data-och]{cursor:pointer;background:#EEF3F8}.aqJoy[data-och]::after{content:"›";font-size:20px;line-height:1;color:#1F4E78}'
    + '.aqXabar{padding:14px 0;color:#667085;line-height:1.5}.aqXabar.x{color:#B42318}'
    + '#aqQator{display:flex;align-items:center;gap:8px;background:#fff;border-bottom:1px solid #E4E7EC;padding:8px 12px}#aqQator input{flex:1;min-width:0;padding:10px 12px;font-size:16px}'
    + '#aqMijoz,#aqTashrifN{padding:0 2px}#aqMijoz:not(:empty){margin-top:14px;border-top:1px solid #EAECF0}'
    // telefonda sarlavha ikki qatorga bo'linadi: qidiruv va tugmalar tepada, «Bugun / Hafta / Oy» tagida. Avval hammasi bir qatorga siqilib, katakdan faqat 🔍 qolardi (22.12.2026, direktor rasmi)
    + '@media(max-width:640px){body.yangi header{flex-wrap:wrap!important}body.yangi #qid{flex:1 1 130px!important;min-width:130px!important}body.yangi #qid input{min-width:0}body.yangi #bdavr{flex:1 0 100%;order:9}}'
    + '@media print{#aqPanel,#aqQator{display:none!important}}';
  document.head.appendChild(css);

  // ---------------- natijani chizish
  function joyHtml(j) {
    var t, och = '';
    if (j.tur === 'bron') { t = '🔒 <b>Bron</b> · ' + esc(j.dokon) + ' do\'kon · ' + (j.holati === 'Faol' ? esc(dmy(j.tugash)) + ' gacha' : j.holati === 'Muddati o\'tdi' ? 'muddati ' + esc(dmy(j.tugash)) + ' da tugagan' : esc(dmy(j.sana)) + ' · ' + esc(j.holati))
        + (j.kim ? ' · qo\'ygan: ' + esc(j.kim) : '');
      if (DKB && j.dokon && typeof window.dkKartaOch === 'function') och = 'dokon'; }
    else if (j.tur === 'tashrif') { t = (j.telefonda ? '📞' : '🚶') + ' <b>Tashrif</b> · ' + esc(dmy(j.sana)) + (j.maqsad ? ' · ' + esc(j.maqsad) : '') + (j.soni > 1 ? ' · jami ' + j.soni + ' marta' : '');
      if (TASH && j.sana && g('tDan') && typeof window.tDavrKor === 'function') och = 'tashrif'; }
    else if (j.tur === 'taklif') { t = '📄 <b>Taklif</b> · ' + esc(dmy(j.sana)) + (j.dokon ? ' · ' + esc(j.dokon) + ' do\'kon' : '');
      if (DKB && j.dokon && typeof window.dkKartaOch === 'function') och = 'dokon'; }
    else { t = '👤 <b>Mijoz</b> · ID ' + esc(j.id) + (j.shartnomalar.length ? ' · ' + esc(j.shartnomalar.join(', ')) : ' · shartnoma yo\'q') + (j.dokonlar.length ? ' · ' + esc(j.dokonlar.join(', ')) : '');
      if (MJB && typeof window.mijozOch === 'function') och = 'mijoz'; }
    return '<div class="aqJoy"' + (och ? ' role="button" tabindex="0" data-och="' + och + '" data-v="' + esc(och === 'dokon' ? j.dokon : och === 'tashrif' ? j.sana : j.id) + '"' : '') + '><span>' + t + '</span></div>';
  }
  function odamHtml(o) {
    var tl = o.tellar.length ? o.tellar.map(telA).join('') : o.telYopiq ? 'Telefon raqami bronni qo\'ygan xodimda' : 'Telefon raqami yozilmagan';
    return '<div class="aqOdam"><b>' + esc(o.fish || '—') + '</b>' + (o.taxmin ? '<span class="aqTeg">o\'xshash ism</span>' : '') + '<div class="aqTellar">' + tl + '</div>' + o.joylar.map(joyHtml).join('') + '</div>';
  }
  function yopil() { SO++; var p = g('aqPanel'); if (p) p.style.display = 'none'; }
  function navBos(k) { var i = ol(function () { return BOLIMLAR.findIndex(function (x) { return x[0] === k; }); }, -1), b = document.querySelectorAll('nav button')[i]; if (b && !b.disabled) { b.click(); return true; } return false; }
  function och(tur, v) {
    yopil();
    if (tur === 'dokon') { window.dkKartaOch(v); return; }
    if (tur === 'mijoz') { if (typeof window.yonOch === 'function' && document.body.classList.contains('yangi')) window.yonOch('mijoz'); else navBos('mijoz'); window.mijozOch(v); return; }
    // tashrif: o'sha kunning ro'yxati. Bo'lim birinchi ochilganda bugungi ro'yxat yuklanadi — u tugagach sana qo'yiladi
    if (!navBos('tashrif')) return;
    var n = 0; (function kut() {
      if (/Yuklanmoqda|Юкланмоқда/.test((g('tBugun') || {}).textContent || '') && n++ < 40) { setTimeout(kut, 250); return; }
      var b = document.querySelector('#tDavr button[data-d="kun"]'); if (b) b.click();
      g('tDan').value = v; window.tDavrKor(); if (g('tBugunNom') && g('tBugunNom').scrollIntoView) g('tBugunNom').scrollIntoView({ block: 'center' });
    })();
  }
  function bosildi(ev) { if (ev.target.closest && ev.target.closest('a')) return; var d = ev.target.closest && ev.target.closest('.aqJoy[data-och]');
    if (!d || (ev.type === 'keydown' && ev.key !== 'Enter')) return; och(d.getAttribute('data-och'), d.getAttribute('data-v')); }
  function ula(e) { e.addEventListener('click', bosildi); e.addEventListener('keydown', bosildi); }

  // ---------------- serverdan so'rash
  function sora(q, tayyor, xato) { google.script.run.withSuccessHandler(tayyor).withFailureHandler(function (e) { xato(e && e.message ? e.message : String(e)); }).odamQidir(kod(), q); }
  var yetarli = function (q) { return q.replace(/[\s+()\-]/g, '').length >= 2; };

  // ---------------- 1) tepadagi katak va uning ro'yxati
  var SO = 0, TM = 0;
  function panel() {
    var p = g('aqPanel'); if (p) return p;
    p = document.createElement('div'); p.id = 'aqPanel'; document.body.appendChild(p); ula(p);
    p.addEventListener('click', function (ev) { if (ev.target.closest && ev.target.closest('[data-yop]')) yopil(); });
    return p;
  }
  function panelJoy(inp) {   // katak tagida; telefonda — butun en bo'ylab, pastki menyugacha
    var p = panel(), r = inp.getBoundingClientRect(), tor = window.innerWidth <= 640, top = Math.max(8, Math.round(r.bottom + 8));
    var en = tor ? window.innerWidth - 16 : Math.min(640, window.innerWidth - 32), chap = tor ? 8 : Math.max(16, Math.min(Math.round(r.left), window.innerWidth - en - 16));
    p.style.top = top + 'px'; p.style.left = chap + 'px'; p.style.width = en + 'px'; p.style.boxSizing = 'border-box';
    p.style.maxHeight = Math.max(180, window.innerHeight - top - (tor ? 76 : 24)) + 'px'; p.style.display = 'block';
  }
  var bosh = function (m) { return '<div class="aqBosh"><span>' + m + '</span><button type="button" data-yop="1">✕ Yopish</button></div>'; };
  function izla(inp) {
    clearTimeout(TM); var q = inp.value.replace(/\s+/g, ' ').trim(); if (!yetarli(q)) { yopil(); return; }
    var my = ++SO, p = panel();
    if (p.style.display !== 'block') p.innerHTML = bosh('Qidirilmoqda…'); panelJoy(inp);
    sora(q, function (r) { if (my !== SO) return;
      p.innerHTML = r.royxat.length ? bosh(r.jami > r.royxat.length ? r.jami + ' kishi topildi, birinchi ' + r.royxat.length + ' tasi — aniqroq yozing' : r.jami + ' kishi topildi') + r.royxat.map(odamHtml).join('')
        : bosh('Topilmadi') + '<div class="aqXabar">Bu ism yoki raqam siz ko\'ra oladigan joylarda yo\'q. Familiyaning o\'zini yoki telefonning oxirgi 4 raqamini yozib ko\'ring.</div>';
      p.scrollTop = 0; panelJoy(inp);
    }, function (m) { if (my !== SO) return; p.innerHTML = bosh('Qidiruv ishlamadi') + '<div class="aqXabar x">' + esc(m) + '</div>'; });
  }
  function tepaKatak() {
    var inp = g('qidI'), qid = g('qid');
    if (!(inp && qid && document.body.classList.contains('yangi'))) {   // eski ko'rinish: menyu tagida alohida qator
      var nav = document.querySelector('nav'); if (!nav || !nav.parentNode) return;
      var d = document.createElement('div'); d.id = 'aqQator'; d.innerHTML = '🔍 <input id="aqI" autocomplete="off">'; nav.parentNode.insertBefore(d, nav.nextSibling); inp = g('aqI');
    } else qid.style.display = 'flex';
    inp.setAttribute('placeholder', 'Ism, telefon, do\'kon…'); inp.setAttribute('enterkeyhint', 'search');
    inp.addEventListener('input', function () { clearTimeout(TM); if (!yetarli(inp.value)) { yopil(); return; } TM = setTimeout(function () { izla(inp); }, 300); });
    inp.addEventListener('focus', function () { if (yetarli(inp.value)) izla(inp); });
    // Enter: avval «Mijozlar» bo'limiga o'tkazib yuborardi (u yerda faqat baza) — endi shu ro'yxatning o'zi. Hodisa Index.html dagi eski ishlovchidan oldin ushlanadi
    window.addEventListener('keydown', function (e) { if (e.target !== inp) return; if (e.key === 'Escape') { yopil(); return; } if (e.key !== 'Enter') return; e.stopImmediatePropagation(); e.preventDefault(); izla(inp); }, true);
    document.addEventListener('mousedown', function (e) { var p = g('aqPanel'); if (p && p.style.display === 'block' && !p.contains(e.target) && e.target !== inp) yopil(); });
    window.addEventListener('resize', function () { var p = g('aqPanel'); if (p && p.style.display === 'block') panelJoy(inp); });
  }

  // ---------------- 2) bo'limlar ichida: natija katakning o'z joyida chiqadi
  function ichki(inp, n, saralash, sarlavha, yoqMatn) {
    var so = 0, tm = 0; ula(n);
    inp.addEventListener('input', function () { clearTimeout(tm); var my = ++so, q = inp.value.replace(/\s+/g, ' ').trim(); n.innerHTML = '';
      if (!yetarli(q)) return;
      tm = setTimeout(function () { sora(q, function (r) { if (my !== so) return; var L = r.royxat.filter(saralash);
        n.innerHTML = L.length ? '<div class="aqXabar">' + sarlavha + '</div>' + L.map(odamHtml).join('') : yoqMatn ? '<div class="aqXabar">' + yoqMatn + '</div>' : '';
      }, function (m) { if (my === so && yoqMatn) n.innerHTML = '<div class="aqXabar x">' + esc(m) + '</div>'; }); }, 400); });
  }
  function mijozlarda() {
    var inp = g('mjQidir'), k = g('mjNatija'); if (!inp || !k || !DKB) return;
    var n = document.createElement('div'); n.id = 'aqMijoz'; k.parentNode.insertBefore(n, k.nextSibling);
    ichki(inp, n, function (o) { return !o.joylar.some(function (j) { return j.tur === 'mijoz'; }); }, 'Shartnomasi yo\'q, lekin bron, tashrif yoki taklifda bor:', '');
  }
  function tashrifda() {
    var d = g('tDavr'); if (!d || !TASH) return;
    var q = document.createElement('div'); q.style.margin = '0 0 12px'; q.innerHTML = '<input id="aqTashrif" autocomplete="off" placeholder="🔍 Hamma kunlardan qidirish: ism yoki telefon"><div id="aqTashrifN"></div>';
    d.parentNode.insertBefore(q, d);
    ichki(g('aqTashrif'), g('aqTashrifN'), function () { return true; }, 'Topildi:', 'Topilmadi. Familiyaning o\'zini yoki telefonning oxirgi 4 raqamini yozib ko\'ring.');
  }

  // ---------------- 3) do'kon kartasi: bron telefoni
  function kartaTel(r) {
    var b = r && r.d && r.d.bron, e = g('dkK'); if (!b || !e) return;
    var Q = e.querySelectorAll('.dkKqator'), q = null;
    for (var i = 0; i < Q.length; i++) { var s0 = Q[i].querySelector('span'); if (s0 && /^\s*(Бронда|Bronda)\s*$/.test(s0.textContent)) q = Q[i]; }
    if (!q || g('aqBronTel')) return;
    var T = b.tellar || [];
    q.insertAdjacentHTML('afterend', '<div class="dkKqator" id="aqBronTel"><span>Телефон</span><span>' + (T.length ? T.map(telA).join(' ') : b.telYopiq ? 'бронни қўйган ходимда' + (b.kim ? ': ' + esc(b.kim) : '') : 'ёзилмаган') + '</span></div>');
  }
  function kartaUla() {
    var asl = window.dkKartaChiz; if (typeof asl !== 'function' || asl.aksTel) return;
    window.dkKartaChiz = function (r) { var n = asl.apply(this, arguments); try { kartaTel(r); } catch (e) { } return n; };
    window.dkKartaChiz.aksTel = 1;
  }

  // ---------------- 4) «Ташриф» formasidagi ism tekshiruvi: telefon klaviaturasi «O‘» ni boshqa belgi (U+2018) bilan yozadi — oddiy «'» ga keltiriladi (serverda: kassa.js belgiTog)
  function ismUla() {
    var asl = window.ismXato; if (typeof asl !== 'function' || asl.aksBelgi) return;
    window.ismXato = function (s) { return asl.call(this, String(s == null ? '' : s).replace(/[\u2018\u201B\u02B9\u02BD\u02C8\u00B4\u2032\uFF07]/g, "'")); };
    window.ismXato.aksBelgi = 1;
  }

  try { kartaUla(); } catch (e) { }
  try { ismUla(); } catch (e) { }
  if (!RUX) return;
  [tepaKatak, mijozlarda, tashrifda].forEach(function (f) { try { f(); } catch (e) { console.error('aksQidiruv:', e); } });
}

const SKRIPT = '<script>/* AKS: umumiy qidiruv, bron telefoni (22.12.2026) */(' + aksQidiruv.toString() + ')();</script>';
module.exports = { SKRIPT, aksQidiruv };
