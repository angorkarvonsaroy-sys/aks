-- AKS TIZIM — 011: 💬 HISOB-KITOB oynasi (24.12.2026, direktor so'rovi): direktor va buxgalterning o'zaro pul oldi-berdisi.
-- QOIDA: bu jadvallarga faqat QO'SHILADI. O'zgartirish va o'chirish trigger bilan yopiq — yozuvni hech kim yashira olmaydi;
-- xato yozuv alohida «tuzatish» qatori bilan to'g'rilanadi. Holat (tasdiq / rad / qaytarib olingan) ham alohida qator — hk_qaror.
-- Bitta yozuvga bitta qaror (UNIQUE): ikki telefon bir paytda bossa ham birinchisi qoladi.
SET client_min_messages = warning;
SET ROLE aks;

CREATE TABLE IF NOT EXISTS hk_xabar (          -- yozishma: odamlar va Claude javoblari
  id          bigserial PRIMARY KEY,
  kompaniya_id int NOT NULL DEFAULT 1,
  xona        text NOT NULL,                   -- «x<xodim_id>» — haqiqiy hisob, «sinov-<n>» — sinov
  kim         text NOT NULL CHECK (kim IN ('d','b','c','t')),   -- d direktor, b buxgalter, c Claude/dastur javobi, t tizim
  xodim_id    text, fish text,
  matn        text NOT NULL DEFAULT '',
  usul        text NOT NULL DEFAULT 'yozma',   -- yozma | ovoz | qolda | tizim
  javob_id    bigint,                          -- Claude qaysi xabarga javob berdi
  tashqi_id   text,                            -- telefon bergan raqam: aloqa uzilib qayta yuborilsa ikki marta yozilmasin
  vaqt        timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS hk_xabar_tashqi ON hk_xabar (xona, tashqi_id) WHERE tashqi_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS hk_xabar_xona ON hk_xabar (xona, id);

CREATE TABLE IF NOT EXISTS hk_tahlil (         -- xabar o'qib chiqildi (bir marta)
  xabar_id    bigint PRIMARY KEY REFERENCES hk_xabar(id),
  turi        text NOT NULL,                   -- yozuv | topshiriq | savol | gap
  manba       text NOT NULL,                   -- claude | oddiy | qolda
  izoh        text NOT NULL DEFAULT '',
  vaqt        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hk_yozuv (          -- pul yozuvi
  id          bigserial PRIMARY KEY,
  kompaniya_id int NOT NULL DEFAULT 1,
  xona        text NOT NULL,
  xabar_id    bigint NOT NULL REFERENCES hk_xabar(id),
  kim         text NOT NULL CHECK (kim IN ('d','b')),            -- kim yozdi (ikkinchi tomon tasdiqlaydi)
  xodim_id    text, fish text,
  tur         text NOT NULL CHECK (tur IN ('d_b','b_d','kirim','chiqim','kochir','bosh_b','bosh_d','noaniq')),
  tiyin       bigint NOT NULL CHECK (tiyin > 0),                 -- summa × 100 (butun son — yaxlitlash xatosi bo'lmaydi)
  valyuta     text NOT NULL DEFAULT 'UZS' CHECK (valyuta IN ('UZS','USD')),
  tomon       text NOT NULL DEFAULT '',        -- kimdan olindi / kimga berildi (uchinchi tomon)
  egasi       text NOT NULL DEFAULT '',        -- kimning puli
  egasi2      text NOT NULL DEFAULT '',        -- «kochir»: endi kimning puli
  nima        text NOT NULL DEFAULT '',
  shakl       text NOT NULL DEFAULT '',        -- naqd | karta | bank
  sana        date NOT NULL,
  reja        boolean NOT NULL DEFAULT false,  -- topshiriq: pul hali berilmagan, hisobga kirmaydi
  reja_id     bigint REFERENCES hk_yozuv(id),  -- shu topshiriq bajarilgani
  storno_id   bigint REFERENCES hk_yozuv(id),  -- shu yozuvni bekor qiladi (ta'siri teskari)
  juft        bigint,                          -- tuzatishda bekor + yangi yozuv birga tasdiqlanadi (birinchisining raqami)
  usul        text NOT NULL DEFAULT 'oddiy',   -- claude | oddiy | qolda
  shubha      text NOT NULL DEFAULT '',        -- tekshirish kerak bo'lsa — sababi
  vaqt        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS hk_yozuv_xona ON hk_yozuv (xona, id);
CREATE INDEX IF NOT EXISTS hk_yozuv_xabar ON hk_yozuv (xabar_id);

CREATE TABLE IF NOT EXISTS hk_qaror (
  yozuv_id    bigint PRIMARY KEY REFERENCES hk_yozuv(id),
  qaror       text NOT NULL CHECK (qaror IN ('tasdiq','rad','qaytdi','bajarildi','aniqlandi')),
  kim         text NOT NULL CHECK (kim IN ('d','b')),
  xodim_id    text, fish text,
  sabab       text NOT NULL DEFAULT '',
  vaqt        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hk_fayl (           -- kvitansiya rasmi (telefonda kichraytirilgan); bazada — kundalik zaxiraga o'zi kiradi
  id          bigserial PRIMARY KEY,
  xona        text NOT NULL,
  xabar_id    bigint NOT NULL REFERENCES hk_xabar(id),
  mime        text NOT NULL,
  baytlar     bytea NOT NULL,
  vaqt        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS hk_fayl_xabar ON hk_fayl (xabar_id);

CREATE TABLE IF NOT EXISTS hk_sarf (           -- Claude API sarfi (oylik kredit nazorati)
  id          bigserial PRIMARY KEY,
  model       text NOT NULL, kirish int NOT NULL DEFAULT 0, kesh_yozdi int NOT NULL DEFAULT 0, kesh_oqidi int NOT NULL DEFAULT 0, chiqish int NOT NULL DEFAULT 0,
  vaqt        timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION hk_faqat_qoshiladi() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Hisob-kitob yozuvi o''zgartirilmaydi va o''chirilmaydi (%).', TG_TABLE_NAME; END $$;

DO $$ DECLARE j text; BEGIN
  FOREACH j IN ARRAY ARRAY['hk_xabar','hk_tahlil','hk_yozuv','hk_qaror','hk_fayl'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS hk_himoya ON %I', j);
    EXECUTE format('CREATE TRIGGER hk_himoya BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION hk_faqat_qoshiladi()', j);
    EXECUTE format('DROP TRIGGER IF EXISTS hk_himoya_t ON %I', j);
    EXECUTE format('CREATE TRIGGER hk_himoya_t BEFORE TRUNCATE ON %I FOR EACH STATEMENT EXECUTE FUNCTION hk_faqat_qoshiladi()', j);
  END LOOP;
END $$;

RESET ROLE;
