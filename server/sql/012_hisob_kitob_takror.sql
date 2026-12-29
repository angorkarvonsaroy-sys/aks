-- AKS TIZIM — 012: 💬 HISOB-KITOB, takror savoli (29.12.2026, direktor so'rovi).
-- Yangi gap bor yozuvga o'xshasa, u hk_yozuv'ga TUSHMAYDI: shu yerda ushlab turiladi va yozgan odamdan so'raladi.
-- Javob ham alohida qator: «takror» — hech narsa qo'shilmaydi, «alohida» — ushlab turilgani hk_yozuv'ga tushadi. Bu yerda ham faqat QO'SHILADI (011'dagi himoya).
SET client_min_messages = warning;
SET ROLE aks;

CREATE TABLE IF NOT EXISTS hk_takror (
  id          bigserial PRIMARY KEY,
  xona        text NOT NULL,
  xabar_id    bigint NOT NULL UNIQUE REFERENCES hk_xabar(id),   -- qaysi gapdan chiqdi (bir gapga bitta savol)
  kim         text NOT NULL CHECK (kim IN ('d','b')),           -- kim yozgan — faqat o'zi javob beradi
  yozuvlar    jsonb NOT NULL,                                   -- ushlab turilgan yozuv(lar): hk_yozuv maydonlari
  eski        bigint[] NOT NULL,                                -- qaysi yozuv(lar)ga o'xshadi
  vaqt        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS hk_takror_xona ON hk_takror (xona, id);

CREATE TABLE IF NOT EXISTS hk_takror_javob (   -- bitta savolga bitta javob: ikki marta bosilsa ham birinchisi qoladi
  takror_id   bigint PRIMARY KEY REFERENCES hk_takror(id),
  javob       text NOT NULL CHECK (javob IN ('takror','alohida')),
  xodim_id    text, fish text,
  vaqt        timestamptz NOT NULL DEFAULT now()
);

DO $$ DECLARE j text; BEGIN
  FOREACH j IN ARRAY ARRAY['hk_takror','hk_takror_javob'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS hk_himoya ON %I', j);
    EXECUTE format('CREATE TRIGGER hk_himoya BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION hk_faqat_qoshiladi()', j);
    EXECUTE format('DROP TRIGGER IF EXISTS hk_himoya_t ON %I', j);
    EXECUTE format('CREATE TRIGGER hk_himoya_t BEFORE TRUNCATE ON %I FOR EACH STATEMENT EXECUTE FUNCTION hk_faqat_qoshiladi()', j);
  END LOOP;
END $$;

RESET ROLE;
