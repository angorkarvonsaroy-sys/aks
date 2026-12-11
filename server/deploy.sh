#!/usr/bin/env bash
# AKS TIZIM — yangi kodni o'rnatish. aks-yangila chaqiradi (root sifatida).
# Bir necha marta ishga tushsa ham bor narsani buzmaydi.
set -euo pipefail
trap 'echo "!!! deploy.sh $LINENO-qatorda toxtadi: $BASH_COMMAND"' ERR
REPO=/opt/aks/repo
APP=/opt/aks/app
echo
echo "=== $(date '+%F %T') o'rnatish: $(git -C "$REPO" log -1 --format='%h %s') ==="

command -v rsync >/dev/null || apt-get install -y -q rsync >/dev/null

# 0. 🧪 TUTUN SINOVI (13.11.2026, direktor qarori) — yangi kod O'RNATILISHIDAN OLDIN tekshiriladi (bin/aks-tutun):
#    sahifa skriptlari sintaksisi, server fayllari sintaksisi, har xodim nomidan asosiy o'qish amallari (hech narsa yozilmaydi).
#    Yangi paydo bo'lgan dastur xatosi chiqsa — hech narsa almashtirilmaydi: tizim ESKI versiyada ishlab turaveradi, direktorga Telegram ketadi.
#    Shu versiya qayta-qayta sinalmasin deb /opt/aks/.sinov_yiqildi ga yoziladi (aks-yangila shunga qarab kutadi); keyingi (tuzatilgan) versiya odatdagidek sinaladi.
#    Sinovni chetlab o'tish (faqat ataylab): commit matnida [sinovsiz] yoki qo'lda «aks-yangila sinovsiz». «aks-yangila majburiy» sinovni QAYTA o'tkazadi.
BOSH=$(git -C "$REPO" rev-parse HEAD); YIQ=/opt/aks/.sinov_yiqildi
if [ "${AKS_SINOVSIZ:-}" = "1" ]; then echo "  tutun sinovi: «aks-yangila sinovsiz» — o'tkazib yuborildi"; rm -f "$YIQ"
elif git -C "$REPO" log -1 --format=%B | grep -q '\[sinovsiz\]'; then echo "  tutun sinovi: [sinovsiz] — o'tkazib yuborildi"; rm -f "$YIQ"
else
  TUT=0; bash "$REPO/server/bin/aks-tutun" "$REPO" "$APP" || TUT=$?
  if [ "$TUT" = "2" ]; then
    echo "$BOSH" >"$YIQ"
    echo "!!! TUTUN SINOVI O'TMADI — yangi kod O'RNATILMADI, eski versiya ishlab turibdi ($(cat "$APP/.versiya" 2>/dev/null | cut -c1-7))"
    exit 0
  fi
  rm -f "$YIQ"
fi


# 1. kodni ilova papkasiga ko'chirish (node_modules saqlanadi)
mkdir -p "$APP"
rsync -a --delete --exclude node_modules --exclude package-lock.json --exclude .versiya "$REPO/server/" "$APP/"
chown -R aks:aks "$APP"

# 2. kutubxonalar
cd "$APP"
sudo -u aks -H npm install --omit=dev --no-audit --no-fund --loglevel=error

# 2a0. KO-1 (kirim kassa orderi) varag'i shrifti — DejaVu (11.11.2026). Bo'lmasa fonda o'rnatiladi; o'rnatilguncha varaq Liberation shrifti bilan chiqadi.
if [ ! -d /usr/share/fonts/truetype/dejavu ] || ! ls /usr/share/fonts/truetype/dejavu/DejaVuSerif-Italic.ttf >/dev/null 2>&1; then
  systemctl is-active -q aks-shrift-ornat 2>/dev/null || systemd-run --unit=aks-shrift-ornat --collect --quiet \
    bash -c 'export DEBIAN_FRONTEND=noninteractive; ( apt-get update -q; apt-get install -y -q fonts-dejavu-core fonts-dejavu-extra; fc-cache -f ) >>/var/log/aks-pdf-ornat.log 2>&1' \
    || echo "!!! DejaVu shriftini o'rnatish boshlanmadi"
fi
# 2a. PDF yasash (reyestr PDF): eski tizim kabi Chromium (playwright-core → chromium-headless-shell, /opt/aks/pw) + Liberation shriftlari
#     + pdftotext (sinov uchun). Alohida jarayonda o'rnatiladi — bir necha daqiqa olsa ham kod yangilanishi kutmaydi; bor bo'lsa hech narsa qilinmaydi.
if ! ls -d /opt/aks/pw/chromium_headless_shell-* >/dev/null 2>&1 || ! command -v pdftotext >/dev/null || [ ! -d /usr/share/fonts/truetype/liberation ]; then
  systemctl is-active -q aks-pdf-ornat 2>/dev/null || systemd-run --unit=aks-pdf-ornat --collect --quiet \
    bash -c 'export DEBIAN_FRONTEND=noninteractive PLAYWRIGHT_BROWSERS_PATH=/opt/aks/pw; ( apt-get update -q; apt-get install -y -q fonts-liberation poppler-utils; mkdir -p /opt/aks/pw; cd /opt/aks/app && timeout 900 node node_modules/playwright-core/cli.js install --with-deps chromium-headless-shell; chmod -R a+rX /opt/aks/pw ) >>/var/log/aks-pdf-ornat.log 2>&1' \
    || echo "!!! PDF dasturini o'rnatish boshlanmadi"
fi

# 3. baza tuzilmasi (har fayl qayta-qayta ishga tushsa bo'ladi)
for f in "$APP"/sql/*.sql; do
  echo "  baza: $(basename "$f")"
  sudo -u postgres psql -X -q -v ON_ERROR_STOP=1 -d aks_tizim -f "$f"
done

# 4. buyruqlar va taymerlar
install -m 755 "$APP/bin/aks-yangila" /usr/local/bin/aks-yangila
install -m 755 "$APP/bin/aks-holat"   /usr/local/bin/aks-holat
install -m 755 "$APP/bin/aks-kozgu"   /usr/local/bin/aks-kozgu
install -m 755 "$APP/bin/aks-bugun"   /usr/local/bin/aks-bugun
install -m 755 "$APP/bin/aks-arxiv"   /usr/local/bin/aks-arxiv
install -m 755 "$APP/bin/aks-solishtir" /usr/local/bin/aks-solishtir
install -m 755 "$APP/bin/aks-yurist"  /usr/local/bin/aks-yurist
install -m 755 "$APP/bin/aks-skan"    /usr/local/bin/aks-skan
install -m 755 "$APP/bin/aks-yozuv-sinov" /usr/local/bin/aks-yozuv-sinov
install -m 755 "$APP/bin/aks-xodim"   /usr/local/bin/aks-xodim
install -m 755 "$APP/bin/aks-korinish" /usr/local/bin/aks-korinish
install -m 755 "$APP/bin/aks-sana"     /usr/local/bin/aks-sana
install -m 755 "$APP/bin/aks-eski-havola" /usr/local/bin/aks-eski-havola
install -m 755 "$APP/bin/aks-olchov"   /usr/local/bin/aks-olchov
install -m 755 "$APP/bin/aks-vaqt"     /usr/local/bin/aks-vaqt
install -m 755 "$APP/bin/aks-ijro-qaror" /usr/local/bin/aks-ijro-qaror
install -m 755 "$APP/bin/aks-raqam-tikla" /usr/local/bin/aks-raqam-tikla
install -m 755 "$APP/bin/aks-manzil-tikla" /usr/local/bin/aks-manzil-tikla
install -m 755 "$APP/bin/aks-baza" /usr/local/bin/aks-baza
install -m 755 "$APP/bin/aks-ikki-tayyor" /usr/local/bin/aks-ikki-tayyor
install -m 755 "$APP/bin/aks-zaxira-tashqi" /usr/local/bin/aks-zaxira-tashqi
install -m 755 "$APP/bin/aks-koprik" /usr/local/bin/aks-koprik
install -m 755 "$APP/bin/aks-tg" /usr/local/bin/aks-tg
install -m 755 "$APP/bin/aks-tg-kirish" /usr/local/bin/aks-tg-kirish
install -m 755 "$APP/bin/aks-tasdiq-qaror" /usr/local/bin/aks-tasdiq-qaror
install -m 755 "$APP/bin/aks-avto-isbot" /usr/local/bin/aks-avto-isbot
install -m 755 "$APP/bin/aks-bayroq" /usr/local/bin/aks-bayroq
install -m 755 "$APP/bin/aks-inventar" /usr/local/bin/aks-inventar
install -m 755 "$APP/bin/aks-tasischi" /usr/local/bin/aks-tasischi
install -m 755 "$APP/bin/aks-qisqa" /usr/local/bin/aks-qisqa
install -m 755 "$APP/bin/aks-sayt" /usr/local/bin/aks-sayt
install -m 755 "$APP/bin/aks-index-kalit" /usr/local/bin/aks-index-kalit
install -m 755 "$APP/bin/aks-pochta" /usr/local/bin/aks-pochta
install -m 755 "$APP/bin/aks-xodimlar" /usr/local/bin/aks-xodimlar
install -m 755 "$APP/bin/aks-mijoz-bot" /usr/local/bin/aks-mijoz-bot
install -m 755 "$APP/bin/aks-tutun" /usr/local/bin/aks-tutun
cp "$APP"/systemd/*.service "$APP"/systemd/*.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable -q --now aks-yangila.timer aks-kozgu.timer aks-skan.timer aks-sana.timer aks-zaxira.timer

# 4a. skanlar papkasi (serverdagi nusxa)
mkdir -p /opt/aks/hujjat && chown aks:aks /opt/aks/hujjat && chmod 750 /opt/aks/hujjat

# 4b. Nginx: katta skan (25 MB → base64 34 MB) o'tsin, eski tizim javobini 5 daqiqagacha kutsin
cat > /etc/nginx/conf.d/aks-yuklash.conf <<'NG'
client_max_body_size 64m;
proxy_read_timeout 300s;
proxy_send_timeout 300s;
NG
nginx -t -q && systemctl reload nginx || echo "!!! nginx sozlamasi qabul qilinmadi"

# 5. ko'zguni darhol bir marta yurgizish (kutmasdan)
systemctl start --no-block aks-kozgu.service

# 6. ilova serveri (pm2, aks foydalanuvchisi) — yangi kod bilan qayta yuklanadi
mkdir -p /opt/aks/private && chown -R aks:aks /opt/aks/private && chmod 750 /opt/aks/private
# 6a. 🔐 ilova sahifalari (Index.html, Xarita.html, Oson.html — 11.12.2026: undiruvchining oson oynasi, sinov) — ochiq omborda faqat QULFLANGAN holda (yopiq/<nom>.html.age, 01.11.2026).
#     Kalit faqat serverda: /opt/aks/index.key (aks-index-kalit yasaydi). Kalit yoki fayl yo'q bo'lsa — hech narsa qilinmaydi.
#     Fayl o'zgargan bo'lsagina almashtiriladi; oldingisi <nom>.html.oldingi bo'lib qoladi. Server qayta yuklanishi shart emas.
for f in Index Xarita Oson; do
  ENC="$REPO/yopiq/$f.html.age"; DST="/opt/aks/private/$f.html"
  { [ -f "$ENC" ] && [ -f /opt/aks/index.key ] && command -v age >/dev/null; } || continue
  TMP=$(mktemp)
  if age -d -i /opt/aks/index.key -o "$TMP" "$ENC" 2>/dev/null && [ -s "$TMP" ]; then
    if ! cmp -s "$TMP" "$DST"; then
      if [ -f "$DST" ]; then cp -p "$DST" "$DST.oldingi"; fi
      cat "$TMP" > "$DST"; chown aks:aks "$DST"; chmod 640 "$DST"
      echo "  $f.html: yangilandi (md5 $(md5sum < "$DST" | cut -c1-32))"
    else echo "  $f.html: ochildi, serverdagisi bilan bir xil (md5 $(md5sum < "$DST" | cut -c1-32))"; fi
  else echo "  !!! $f.html.age ochilmadi (kalit mos emasmi?)"; fi
  rm -f "$TMP"
done
git -C "$REPO" rev-parse HEAD >"$APP/.versiya"
chown aks:aks "$APP/.versiya"
sudo -u aks -H bash -c "cd $APP && pm2 startOrReload ecosystem.config.js --update-env >/dev/null && pm2 save >/dev/null"
sleep 2
if curl -fsS -m 5 http://127.0.0.1:3000/api/holat >/dev/null; then echo "  api: ishlayapti"; else echo "  !!! api javob bermayapti"; sudo -u aks -H pm2 logs aks-api --lines 20 --nostream || true; rm -f "$APP/.versiya"; exit 1; fi
# pm2 server qayta yonganda o'zi ko'tarilsin (bir marta ro'yxatdan o'tadi)
systemctl is-enabled -q pm2-aks 2>/dev/null || { env PATH=$PATH:/usr/bin pm2 startup systemd -u aks --hp /home/aks >/dev/null 2>&1 || true; }
echo "=== o'rnatildi: $(cat "$APP/.versiya" | cut -c1-7) ==="
