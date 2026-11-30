-- Tài liệu thô: bản gốc của mọi thứ được thu thập, giữ nguyên không sửa.
-- Các bước sau (AI trích xuất, kiểm tra) đọc từ đây, nên đổi prompt thì chạy lại được
-- mà không phải thu thập lại.

CREATE TABLE raw_documents (
  id           INTEGER PRIMARY KEY,
  source_kind  TEXT NOT NULL CHECK (source_kind IN ('paste', 'upload')),   -- cách thu thập
  source_label TEXT,                           -- ghi chú nguồn do người nhập đặt, vd "Đề luyện số 3"
  filename     TEXT,
  mime_type    TEXT NOT NULL,                  -- vd text/plain, application/pdf, image/png
  content      BLOB NOT NULL,                  -- nguyên văn nội dung (text lưu dạng UTF-8)
  byte_size    INTEGER NOT NULL,
  content_hash TEXT NOT NULL UNIQUE,           -- sha256 của content, chống nạp trùng
  -- new: chờ xử lý; processing: một worker đang xử lý; processed: xong; failed: lỗi (xem cột error)
  status       TEXT NOT NULL DEFAULT 'new'
               CHECK (status IN ('new', 'processing', 'processed', 'failed')),
  error        TEXT,
  attempts     INTEGER NOT NULL DEFAULT 0,     -- số lần đã được lấy ra xử lý
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  -- Lần đổi trạng thái gần nhất. Tài liệu 'processing' mà updated_at quá cũ nghĩa là worker đã chết giữa chừng.
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_raw_documents_status ON raw_documents(status, id);

-- Truy vết: câu hỏi này được trích từ tài liệu thô nào. NULL với câu seed sẵn.
ALTER TABLE questions ADD COLUMN raw_document_id INTEGER REFERENCES raw_documents(id);
CREATE INDEX idx_questions_raw_document ON questions(raw_document_id);
