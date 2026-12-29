// AKS TIZIM — sozlamalarni /opt/aks/.env dan o'qish (sirlar faqat serverda turadi, GitHub'ga tushmaydi)
'use strict';
const fs = require('fs');

function oqi(fayl) {
  const natija = {};
  let matn = '';
  try { matn = fs.readFileSync(fayl, 'utf8'); } catch (e) { return natija; }
  for (const qator of matn.split(/\r?\n/)) {
    const m = qator.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    natija[m[1]] = v;
  }
  return natija;
}

const fayl = process.env.AKS_ENV || '/opt/aks/.env';
const E = Object.assign({}, oqi(fayl), process.env);

module.exports = {
  db: {
    host: E.DB_HOST || '127.0.0.1',
    port: Number(E.DB_PORT || 5432),
    database: E.DB_NAME || 'aks_tizim',
    user: E.DB_USER || 'aks',
    password: E.DB_PASS || undefined,
  },
  googleKey: E.GOOGLE_KEY || '/opt/aks/google-key.json',
  hujjatPapka: E.HUJJAT_PAPKA || '/opt/aks/hujjat',      // skanlar serverda (Drive'ga fonda ko'chadi)
  // 02.11.2026: arxiv — direktor Drive'idagi «AKS TIZIM / AKS ARXIV» (rclone, direktor hisobi, drive.file). Ulanish kaliti faqat serverda (/opt/aks/rclone.conf)
  rcloneKonf: E.RCLONE_KONF || '/opt/aks/rclone.conf',
  arxivPapka: E.ARXIV_PAPKA || '1xJGD7CpL5qdHoTEvPfikmedl58FpOkGC',
  redisUrl: E.REDIS_URL || 'redis://127.0.0.1:6379',
  appPort: Number(E.APP_PORT || 3000),
  // Eski tizim (Apps Script) ko'prigi: serverda hali yozilmagan amallar o'sha yerga yuboriladi. Bo'sh bo'lsa — ko'prik yo'q.
  bridgeUrl: E.BRIDGE_URL || '',
  bridgeSecret: E.BRIDGE_SECRET || '',
  // Xodimlar ilovasi (Index.html) — faqat serverda turadi, GitHub'ga qo'yilmaydi
  uiFayl: E.UI_FAYL || '/opt/aks/private/Index.html',
  xaritaFayl: E.XARITA_FAYL || '/opt/aks/private/Xarita.html',
  osonFayl: E.OSON_FAYL || '/opt/aks/private/Oson.html',   // 11.12.2026: undiruvchining oson oynasi (sinov) — yopiq/Oson.html.age dan ochiladi
  // 24.12.2026: 💬 Hisob-kitob oynasidagi Claude — kalit FAQAT serverdagi shu faylda (direktor oynaning o'zida kiritadi); CLAUDE_URL — faqat sinov uchun
  claudeKalit: E.CLAUDE_KALIT || '/opt/aks/private/claude.key',
  claudeModel: E.CLAUDE_MODEL || 'claude-opus-5-6',
  claudeUrl: E.CLAUDE_URL || '',
  // 29.12.2026: 🎤 iPhone ovozi (lib/hk_ovoz.js). Direktor rozi bo'ldi (29.12.2026): FAQAT iPhone'dagi ovoz ElevenLabs'ga yuboriladi, Samsung'dagisi emas. OVOZ_OCHIQ=0 — o'chirib qo'yish; qolgan OVOZ_* — sinov uchun
  ovozOchiq: E.OVOZ_OCHIQ !== '0',
  ovozKalit: E.OVOZ_KALIT || '/opt/aks/private/ovoz.key',
  ovozUrl: E.OVOZ_URL || 'https://api.elevenlabs.io',
  // 1-kompaniya (Angor Karvon Saroy) jadvali; boshqa kompaniyalar bazadagi kompaniyalar jadvalidan olinadi
  // Telegram bot kaliti (23.10.2026 reja, 1-qadam): faqat /opt/aks/.env da (TG_TOKEN=…); bo'sh bo'lsa — Telegram avvalgidek Koprik orqali. TG_GURUH — hisobot guruhi chat ID.
  tgToken: E.TG_TOKEN || '',
  tgGuruh: E.TG_GURUH || '',
  ilovaUrl: E.ILOVA_URL || 'https://aks-tizim.uz/',   // Telegram tugmalaridagi havola (devonDirShaxsiy_: ILOVA_URL?k=<kod>)
  aksBazaId: E.AKS_BAZA_ID || '1qqBgS99WeIVEq_BwQ4-qdUWpRoGAKJpUum86aCDSJJE',
};
