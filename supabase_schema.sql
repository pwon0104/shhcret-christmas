-- 쉿크릿 크리스마스 (Shh-cret Christmas) Supabase 데이터베이스 스키마
-- Supabase 대시보드 -> SQL Editor -> New query 에 전체를 복사해서 붙여넣고 Run 을 눌러주세요.

CREATE TABLE IF NOT EXISTS app_config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS members (
  name TEXT PRIMARY KEY,
  pin_hash TEXT,
  baby_photo_url TEXT DEFAULT '',
  has_drawn INTEGER DEFAULT 0,
  slot_stage INTEGER DEFAULT 1,
  revealed_json TEXT DEFAULT '{"me":false,"partner":false,"mission":false}',
  own_mission_completed INTEGER DEFAULT 0,
  secret_submitted INTEGER DEFAULT 0,
  partner_mission_guess TEXT DEFAULT '',
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS assignments (
  member_name TEXT PRIMARY KEY,
  char_id INTEGER NOT NULL,
  char_name TEXT NOT NULL,
  partner_char_name TEXT NOT NULL,
  partner_real_name TEXT NOT NULL,
  mission TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id BIGSERIAL PRIMARY KEY,
  date_label TEXT NOT NULL,
  time_label TEXT NOT NULL,
  nick TEXT NOT NULL,
  text TEXT NOT NULL,
  reply_to_json TEXT,
  reactions_json TEXT DEFAULT '{}',
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS letters (
  id BIGSERIAL PRIMARY KEY,
  from_user TEXT NOT NULL,
  to_user TEXT NOT NULL,
  day_label TEXT NOT NULL,
  logical_day INTEGER NOT NULL,
  paper_id INTEGER NOT NULL,
  font_id INTEGER NOT NULL,
  text TEXT NOT NULL,
  read_by_partner INTEGER DEFAULT 0,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS attendance (
  member_name TEXT NOT NULL,
  logical_day INTEGER NOT NULL,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (member_name, logical_day)
);

CREATE TABLE IF NOT EXISTS deductions (
  owner_name TEXT NOT NULL,
  target_nick TEXT NOT NULL,
  memo TEXT DEFAULT '',
  marks_json TEXT DEFAULT '{}',
  final_guess TEXT DEFAULT '',
  PRIMARY KEY (owner_name, target_nick)
);
