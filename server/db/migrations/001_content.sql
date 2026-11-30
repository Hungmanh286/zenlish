-- Nội dung học: bài học, đoạn văn, câu hỏi.

CREATE TABLE lessons (
  id                INTEGER PRIMARY KEY,
  position          INTEGER NOT NULL,          -- thứ tự hiển thị
  title             TEXT NOT NULL,
  subtitle          TEXT NOT NULL,
  page_range        TEXT NOT NULL,
  grammar_focus     TEXT NOT NULL,
  summary           TEXT NOT NULL,
  theory_sections   TEXT NOT NULL,             -- JSON: TheorySection[]
  three_steps_guide TEXT                       -- JSON: string[] | NULL
);

-- Đoạn văn Part 6/7. Tách riêng vì một đoạn dùng chung cho nhiều câu hỏi.
CREATE TABLE passages (
  id           INTEGER PRIMARY KEY,
  content      TEXT NOT NULL,
  content_hash TEXT NOT NULL UNIQUE            -- chống lưu trùng cùng một đoạn
);

CREATE TABLE questions (
  id               INTEGER PRIMARY KEY,
  lesson_id        INTEGER REFERENCES lessons(id),   -- NULL: câu chưa gắn bài học nào
  passage_id       INTEGER REFERENCES passages(id),
  position         INTEGER NOT NULL DEFAULT 0,       -- thứ tự trong bài học
  part             TEXT NOT NULL,
  question_text    TEXT NOT NULL,
  options          TEXT NOT NULL,                    -- JSON: QuestionOption[]
  correct_answer   TEXT NOT NULL,
  explanation      TEXT NOT NULL,
  translation      TEXT NOT NULL,
  grammar_category TEXT,
  -- Vòng đời nội dung: draft -> approved -> published | rejected.
  -- API cho người học chỉ trả về 'published'.
  status           TEXT NOT NULL DEFAULT 'draft'
                   CHECK (status IN ('draft', 'approved', 'published', 'rejected'))
);

CREATE INDEX idx_questions_lesson ON questions(lesson_id, position);
CREATE INDEX idx_questions_filter ON questions(status, part, grammar_category);
