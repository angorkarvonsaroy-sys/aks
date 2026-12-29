// AKS TIZIM — 💬 Hisob-kitob: ovozni matnga aylantirish (29.12.2026). iPhone'da brauzer tanigichi o'zbekchani bilmaydi (Apple ro'yxatida yo'q),
// shuning uchun u yerda oyna ovozni yozib oladi, matnga ElevenLabs aylantiradi. Android'da avvalgidek telefonning o'z tanigichi ishlaydi.
// 🔒 IKKITA QULF: 1) env.ovozOchiq — direktor «ovozim ElevenLabs'ga yuborilsin» deb rozi bo'lgandan keyin yoqiladi; 2) kalit fayli — uni direktor
// oynaning o'zida kiritadi. Ikkalasi bo'lmasa hech qanday ovoz serverdan tashqariga chiqmaydi. Ovoz AKS'da ham, bazada ham saqlanmaydi.
'use strict';
const fs = require('fs');
const env = require('./env');

const MODEL = 'scribe_v2', KALIT_RE = /^sk_[A-Za-z0-9]{20,200}$/;
const MAX = 4 * 1024 * 1024, KUNLIK = 300;   // bitta yozuv — 60 soniyagacha; bir kunda ko'pi bilan shuncha murojaat
const xatoH = (m, kod) => Object.assign(new Error(m), { hk: 1, kod });

function kalitOl() { try { const k = fs.readFileSync(env.ovozKalit, 'utf8').trim(); if (KALIT_RE.test(k)) return k; } catch (e) { } return ''; }
function kalitYoz(k) {
  if (!KALIT_RE.test(k)) return false;
  const t = env.ovozKalit + '.yangi'; fs.writeFileSync(t, k + '\n', { mode: 0o600 }); fs.chmodSync(t, 0o600); fs.renameSync(t, env.ovozKalit); return true;
}
const ochiq = () => !!env.ovozOchiq, bor = () => ochiq() && !!kalitOl();

// data:audio/...;base64,… → { mime, b }; faqat telefon yozadigan turlar, boshi (imzosi) ham tekshiriladi
function ovozTekshir(d) {
  const m = /^data:audio\/(mp4|webm|ogg|wav|x-m4a|aac)(?:;[\w=.,"\- ]+)*;base64,([A-Za-z0-9+/=]+)$/.exec(String(d || '')); if (!m) throw xatoH('Ovoz o\'qilmadi. Yana bir marta gapiring.');
  const b = Buffer.from(m[2], 'base64'); if (b.length < 1500) throw xatoH('Ovoz eshitilmadi. Yana bosib gapiring.'); if (b.length > MAX) throw xatoH('Ovoz juda uzun. Bir daqiqadan qisqa gapiring.');
  const bosh = b.toString('latin1', 0, 12);
  if (!(bosh.slice(4, 8) === 'ftyp' || bosh.startsWith('\x1a\x45\xdf\xa3') || bosh.startsWith('OggS') || bosh.startsWith('RIFF') || b[0] === 0xFF)) throw xatoH('Bu fayl ovoz emas.');
  return { mime: 'audio/' + m[1], kengaytma: { mp4: 'mp4', 'x-m4a': 'm4a', webm: 'webm', ogg: 'ogg', wav: 'wav', aac: 'aac' }[m[1]], b };
}

async function yubor(k, o) {
  const f = new FormData();
  f.append('model_id', MODEL); f.append('language_code', 'uz'); f.append('tag_audio_events', 'false'); f.append('timestamps_granularity', 'none');
  f.append('file', new Blob([o.b], { type: o.mime }), 'ovoz.' + o.kengaytma);
  let r; try { r = await fetch(env.ovozUrl + '/v1/speech-to-text', { method: 'POST', headers: { 'xi-api-key': k }, body: f, signal: AbortSignal.timeout(40000) }); }
  catch (e) { throw xatoH('Ovoz xizmati bilan aloqa bo\'lmadi. Yana urinib ko\'ring.'); }
  if (!r.ok) {
    let t = ''; try { t = await r.text(); } catch (e) { }
    console.error('hk ovoz:', r.status, t.replace(/sk_\S+/g, '***').slice(0, 200));
    throw xatoH(/quota|credit/i.test(t) ? 'ElevenLabs krediti tugagan.' : r.status === 401 || r.status === 403 ? 'ElevenLabs kaliti noto\'g\'ri yoki unga ovozni matnga aylantirish ruxsati berilmagan.' : r.status === 429 ? 'Hozir so\'rovlar ko\'p, birozdan keyin urinib ko\'ring.' : 'Ovoz matnga aylanmadi (' + r.status + '). Yana urinib ko\'ring.', r.status);
  }
  const j = await r.json(); return String((j && j.text) || '').replace(/\s+/g, ' ').trim().slice(0, 1900);
}
async function matnga(d) {
  if (!bor()) throw xatoH('iPhone\'da ovozli yozish hali ulanmagan. Hozircha qo\'lda yozing.');
  const o = ovozTekshir(d), { redis } = require('./db'), kun = 'hk_ovoz:' + new Date().toISOString().slice(0, 10), n = await redis.incr(kun); if (n === 1) await redis.expire(kun, 172800);
  if (n > KUNLIK) throw xatoH('Bugungi ovozli yozish chegarasi tugadi.');
  const t = await yubor(kalitOl(), o); if (!t) throw xatoH('Ovoz eshitilmadi. Yana bosib gapiring.'); return t;
}
// kalit ishlaydimi: bir soniyalik bo'sh (jim) ovoz yuboriladi — unda hech kimning gapi yo'q
function jim() { const n = 16000, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(16000, 24); b.writeUInt32LE(32000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); return b; }
const kalitSina = k => yubor(k, { mime: 'audio/wav', kengaytma: 'wav', b: jim() });

module.exports = { bor, ochiq, matnga, kalitYoz, kalitSina, ovozTekshir, KALIT_RE };
