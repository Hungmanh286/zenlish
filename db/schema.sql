-- Schema DB học TOEIC (SQLite >= 3.37 vì dùng bảng STRICT).
-- Thiết kế và lý do: docs/decisions/0001-database.md
--
-- Chạy lại nhiều lần được: mọi lệnh đều "IF NOT EXISTS".
-- Khoá ngoại (REFERENCES) chỉ được SQLite kiểm tra khi mỗi kết nối bật
-- "PRAGMA foreign_keys = ON" — tools/db/build.py làm việc đó.
--
-- Quy ước:
--   * STRICT: SQLite kiểm tra đúng kiểu dữ liệu (mặc định SQLite rất dễ dãi).
--   * id dạng chữ (TEXT) cho nội dung: đọc là hiểu, và nhập lại không đổi id.
--   * Cột *_json: chuỗi JSON, CHECK json_valid() chặn JSON hỏng.
--   * Thời gian lưu TEXT dạng ISO 8601 ('2026-12-24 08:00:00'), giờ UTC.

------------------------------------------------------------------------
-- 1. Khung khoá học
------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS courses (
  id    TEXT PRIMARY KEY,                 -- 'sub-2026'
  title TEXT NOT NULL                     -- 'Submarine TOEIC 2026'
) STRICT;

CREATE TABLE IF NOT EXISTS lessons (
  id         TEXT PRIMARY KEY,            -- 'LC-L3', 'RC-L12'
  course_id  TEXT NOT NULL REFERENCES courses(id),
  skill      TEXT NOT NULL CHECK (skill IN ('LC', 'RC')),
  number     INTEGER NOT NULL,
  title      TEXT NOT NULL,
  parts_json TEXT NOT NULL CHECK (json_valid(parts_json)),   -- vd '[3]', '[5,6]'
  UNIQUE (course_id, skill, number)
) STRICT;

------------------------------------------------------------------------
-- 2. File media (audio, video, ảnh, pdf, slide)
------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS media_files (
  id            TEXT PRIMARY KEY,         -- đường dẫn web mà frontend dùng, vd '/lc/L3-EX-g62.jpg'
  kind          TEXT NOT NULL CHECK (kind IN ('audio', 'video', 'image', 'pdf', 'slide')),
  local_path    TEXT NOT NULL,            -- file trên đĩa, tính từ gốc repo
  drive_file_id TEXT UNIQUE,              -- NULL nếu không lấy từ Drive (vd ảnh cắt từ giáo trình)
  drive_path    TEXT,                     -- đường dẫn thư mục trên Drive, để người đọc tra lại
  size_bytes    INTEGER,
  duration_sec  REAL,
  status        TEXT NOT NULL DEFAULT 'ok' CHECK (status IN ('ok', 'broken', 'missing'))
) STRICT;

------------------------------------------------------------------------
-- 3. Ngân hàng câu hỏi
--    Câu hỏi KHÔNG thuộc riêng bộ đề nào. Bộ đề chỉ "trỏ tới" câu hỏi qua
--    bảng set_questions, nên một câu dùng ở nhiều bộ vẫn chỉ lưu 1 lần.
------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS question_sets (
  id            TEXT PRIMARY KEY,         -- 'L3-EX', 'BTVN10'
  course_id     TEXT NOT NULL REFERENCES courses(id),
  lesson_id     TEXT REFERENCES lessons(id),        -- NULL nếu không thuộc lesson nào (vd Demo Test)
  skill         TEXT NOT NULL CHECK (skill IN ('LC', 'RC')),
  kind          TEXT NOT NULL CHECK (kind IN ('warmup', 'practice', 'actual_test', 'homework', 'demo_test')),
  number        INTEGER,                  -- số thứ tự BTVN (10 trong 'BTVN 10'); NULL nếu không có
  title         TEXT NOT NULL,
  parts_json    TEXT NOT NULL CHECK (json_valid(parts_json)),
  full_audio_id TEXT REFERENCES media_files(id),    -- file nghe cả bộ, nếu có
  source        TEXT NOT NULL             -- dữ liệu lấy từ đâu: 'lcBook', 'drive-rc-pdf', ...
) STRICT;

-- Phần đề dùng chung cho nhiều câu: đoạn hội thoại Part 3, bài nói Part 4,
-- đoạn văn Part 6/7. Mỗi câu hỏi trỏ về nhóm của nó qua questions.group_id.
CREATE TABLE IF NOT EXISTS question_groups (
  id              TEXT PRIMARY KEY,       -- '<bộ đề>-G<câu đầu>', vd 'L3-EX-G32'
  part            INTEGER NOT NULL CHECK (part BETWEEN 1 AND 7),
  -- LC: các lượt nói, giống kiểu Turn[] trong src/data/lcTypes.ts:
  --   [{"gender":"W","accent":"Br","runs":[{"t":"...","b":true}]}]   (b = đoạn in đậm chứa đáp án)
  transcript_json TEXT CHECK (transcript_json IS NULL OR json_valid(transcript_json)),
  -- RC: [{"title": câu dẫn "Questions 131-134 refer to ...", "body": đoạn văn,
  --       "notes": ["Dạng văn bản: ...", ...] (Part 6), "test": 2 (file nhiều đề)}]
  --   Part 6: chỗ trống viết '___131___'. Part 7 đoạn đôi/ba hiện gộp 1 phần tử
  --   (chưa tách được ranh giới văn bản; bản dịch có ghi "VĂN BẢN 1/2/3").
  passages_json   TEXT CHECK (passages_json IS NULL OR json_valid(passages_json)),
  translation_vi  TEXT,
  audio_id        TEXT REFERENCES media_files(id),
  image_id        TEXT REFERENCES media_files(id)
) STRICT;

CREATE TABLE IF NOT EXISTS questions (
  id             TEXT PRIMARY KEY,        -- 'L3-EX-62' (giữ nguyên id của lcBook.json)
  part           INTEGER NOT NULL CHECK (part BETWEEN 1 AND 7),
  group_id       TEXT REFERENCES question_groups(id),  -- NULL với câu đứng riêng (Part 1, 2, 5)
  stem           TEXT,                    -- nội dung câu hỏi; Part 1 không có
  stem_vi        TEXT,
  correct        TEXT CHECK (correct IN ('A', 'B', 'C', 'D')),   -- NULL = chưa có đáp án
  explanation_md TEXT,                    -- lời giải (Markdown; giữ nguyên xuống dòng khi hiển thị)
  audio_id       TEXT REFERENCES media_files(id),
  image_id       TEXT REFERENCES media_files(id),   -- ảnh Part 1, biểu đồ "Look at the graphic"
  video_id       TEXT REFERENCES media_files(id),   -- video chữa bài
  source_test    TEXT,                    -- đề gốc, vd 'TEST 06'
  source_number  INTEGER                  -- số câu trong đề gốc
) STRICT;

CREATE TABLE IF NOT EXISTS question_options (
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  label       TEXT NOT NULL CHECK (label IN ('A', 'B', 'C', 'D')),   -- Part 2 chỉ có A-C
  text        TEXT NOT NULL,
  text_vi     TEXT,
  analysis_vi TEXT,                       -- vì sao lựa chọn này đúng/sai
  PRIMARY KEY (question_id, label)
) STRICT;

CREATE TABLE IF NOT EXISTS set_questions (
  set_id         TEXT NOT NULL REFERENCES question_sets(id) ON DELETE CASCADE,
  question_id    TEXT NOT NULL REFERENCES questions(id),
  position       INTEGER NOT NULL,        -- thứ tự trong bộ: 1, 2, 3...
  -- Số câu in trên đề, dạng chữ vì có kiểu '1.1' (Part 7 đoạn đôi/ba).
  -- Mỗi bộ đánh số một kiểu: Part 2 có bộ 1-25, có bộ 7-31; Part 5 có bộ 1-30, có bộ 101-130.
  display_label  TEXT NOT NULL,
  PRIMARY KEY (set_id, question_id),
  UNIQUE (set_id, position)
) STRICT;

-- Tra ngược "câu này nằm trong bộ nào" / "nhóm này có những câu nào".
CREATE INDEX IF NOT EXISTS idx_set_questions_question ON set_questions(question_id);
CREATE INDEX IF NOT EXISTS idx_questions_group ON questions(group_id);

------------------------------------------------------------------------
-- 4. Từ vựng
------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS vocab_lists (
  id          TEXT PRIMARY KEY,           -- 'RC-BTVN1', 'RC-L1'
  course_id   TEXT NOT NULL REFERENCES courses(id),
  name        TEXT NOT NULL,              -- 'BTVN 1', 'Lesson 1'
  quizlet_url TEXT,
  lesson_id   TEXT REFERENCES lessons(id),
  set_id      TEXT REFERENCES question_sets(id),
  source      TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS vocab_entries (
  id         INTEGER PRIMARY KEY,         -- số tự tăng; vocab_reviews trỏ vào đây
  list_id    TEXT NOT NULL REFERENCES vocab_lists(id) ON DELETE CASCADE,
  position   INTEGER NOT NULL,            -- thứ tự trong danh sách (được phép đổi)
  term       TEXT NOT NULL,               -- 'compile'
  pos        TEXT,                        -- từ loại: 'v', 'n', 'adj'...
  ipa        TEXT,                        -- '/kəmˈpaɪl/'
  meaning_vi TEXT,                        -- 'biên soạn, tổng hợp'
  -- Nhận diện 1 từ bằng (danh sách, từ), KHÔNG bằng vị trí: nếu sheet chèn
  -- thêm từ ở giữa, các từ sau giữ nguyên id nên tiến độ ôn không bị trỏ nhầm.
  UNIQUE (list_id, term)
) STRICT;

------------------------------------------------------------------------
-- 5. Lý thuyết (giai đoạn sau)
------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS lesson_sections (
  id        INTEGER PRIMARY KEY,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  position  INTEGER NOT NULL,
  title     TEXT NOT NULL,
  body_md   TEXT NOT NULL,
  UNIQUE (lesson_id, position)
) STRICT;

-- Video bài giảng, slide... của cả lesson (video chữa từng câu thì ở questions.video_id).
CREATE TABLE IF NOT EXISTS lesson_media (
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  media_id  TEXT NOT NULL REFERENCES media_files(id),
  position  INTEGER NOT NULL,             -- thứ tự hiển thị trong lesson
  title     TEXT NOT NULL,                -- vd 'Video 3: Câu hỏi về thì động từ'
  PRIMARY KEY (lesson_id, media_id)
) STRICT;

------------------------------------------------------------------------
-- 6. Người học (dùng từ GĐ4: API trong server/, xem docs/decisions/0002-api-va-dang-nhap.md).
--    Không có đăng ký công khai: admin tạo tài khoản bằng server/scripts/create-user.ts.
------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY,
  -- Tên đăng nhập. NOCASE: 'An.Nguyen' và 'an.nguyen' là cùng một người.
  username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name          TEXT NOT NULL,
  email         TEXT UNIQUE,
  -- Chuỗi băm argon2id (đã gồm salt và tham số), KHÔNG bao giờ lưu mật khẩu gốc.
  password_hash TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
) STRICT;

-- Phiên đăng nhập. Cookie giữ một token ngẫu nhiên; DB chỉ giữ SHA-256 của token,
-- nên lỡ lộ file DB thì người khác cũng không dùng được để đăng nhập.
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,            -- SHA-256 (hex) của token trong cookie
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL                -- hết hạn thì coi như đã đăng xuất
) STRICT;

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

-- Một lần làm một bộ đề.
CREATE TABLE IF NOT EXISTS attempts (
  id          INTEGER PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  set_id      TEXT NOT NULL REFERENCES question_sets(id),
  started_at  TEXT NOT NULL DEFAULT (datetime('now')),
  finished_at TEXT,                       -- NULL = chưa nộp bài
  score       INTEGER                     -- số câu đúng
) STRICT;

CREATE INDEX IF NOT EXISTS idx_attempts_user ON attempts(user_id, set_id);

CREATE TABLE IF NOT EXISTS attempt_answers (
  attempt_id  INTEGER NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES questions(id),
  chosen      TEXT CHECK (chosen IN ('A', 'B', 'C', 'D')),
  -- Lưu đúng/sai tại thời điểm làm bài (không tính lại), để lịch sử
  -- không bị đổi nếu sau này đáp án được sửa.
  is_correct  INTEGER CHECK (is_correct IN (0, 1)),
  time_ms     INTEGER,
  PRIMARY KEY (attempt_id, question_id)
) STRICT;

-- Ôn từ vựng kiểu hộp Leitner: trả lời đúng thì lên hộp cao hơn, ôn thưa hơn.
CREATE TABLE IF NOT EXISTS vocab_reviews (
  user_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  entry_id INTEGER NOT NULL REFERENCES vocab_entries(id) ON DELETE CASCADE,
  box      INTEGER NOT NULL DEFAULT 1 CHECK (box BETWEEN 1 AND 5),
  due_at   TEXT NOT NULL,
  PRIMARY KEY (user_id, entry_id)
) STRICT;

------------------------------------------------------------------------
-- 7. Tài liệu thô (nạp qua API quản trị, xem docs/decisions/0004-tai-lieu-tho.md)
--    Bản gốc của mọi thứ được thu thập, giữ nguyên không sửa. Bước AI trích xuất
--    (chưa làm) đọc từ đây, nên đổi prompt thì chạy lại được mà không phải nạp lại.
------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS raw_documents (
  id           INTEGER PRIMARY KEY,
  source_kind  TEXT NOT NULL CHECK (source_kind IN ('paste', 'upload')),
  source_label TEXT,                      -- ghi chú do người nhập đặt, vd 'Đề luyện số 3'
  filename     TEXT,
  mime_type    TEXT NOT NULL,             -- vd 'text/plain', 'application/pdf'
  content      BLOB NOT NULL,             -- nguyên văn (text lưu dạng UTF-8)
  byte_size    INTEGER NOT NULL,
  content_hash TEXT NOT NULL UNIQUE,      -- SHA-256 của content, chống nạp trùng
  -- new: chờ xử lý; processing: đang xử lý; processed: xong; failed: lỗi (xem cột error)
  status       TEXT NOT NULL DEFAULT 'new'
               CHECK (status IN ('new', 'processing', 'processed', 'failed')),
  error        TEXT,
  attempts     INTEGER NOT NULL DEFAULT 0, -- số lần đã được lấy ra xử lý
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  -- Lần đổi trạng thái gần nhất: 'processing' mà quá cũ nghĩa là worker đã chết giữa chừng.
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
) STRICT;

CREATE INDEX IF NOT EXISTS idx_raw_documents_status ON raw_documents(status, id);
