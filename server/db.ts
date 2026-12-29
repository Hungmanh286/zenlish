/**
 * Mở DB SQLite (một kết nối dùng chung cho cả server).
 *
 * bun:sqlite chạy đồng bộ: mỗi câu SQL chạy xong mới tới việc khác. Với
 * SQLite trên ổ đĩa local thì mỗi câu chỉ mất vài phần nghìn giây, nên
 * đơn giản hơn nhiều so với kiểu async mà vẫn đủ nhanh cho một lớp học.
 */
import { Database } from 'bun:sqlite';
import { existsSync } from 'node:fs';
import path from 'node:path';

/** Gốc repo (thư mục cha của server/). */
export const REPO_ROOT = path.resolve(import.meta.dirname, '..');

// Giống tools/db/dbutil.py: đặt ZENLISH_DB để chạy trên file DB khác (vd khi thử nghiệm).
export const DB_PATH = process.env.ZENLISH_DB ?? path.join(REPO_ROOT, 'db', 'zenlish.db');

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function openDb(): Database {
  // new Database() tự tạo file rỗng nếu chưa có; kiểm tra trước để báo lỗi dễ hiểu.
  if (!existsSync(DB_PATH)) {
    fail(`Chưa có DB ở ${DB_PATH}.\nChạy trước: python3 tools/db/build.py`);
  }
  const db = new Database(DB_PATH);
  // Đợi tối đa 5 giây nếu tiến trình khác (vd build.py) đang ghi, thay vì lỗi ngay "database is locked".
  db.exec('PRAGMA busy_timeout = 5000');
  // SQLite mặc định KHÔNG kiểm tra khoá ngoại; phải bật cho từng kết nối.
  db.exec('PRAGMA foreign_keys = ON');
  // WAL: người đọc không bị chặn khi có người đang ghi (nhiều học viên nộp bài cùng lúc).
  // Sinh thêm file .db-wal / .db-shm cạnh file DB (đã có trong .gitignore).
  db.exec('PRAGMA journal_mode = WAL');
  checkSchema(db);
  checkRawDocuments(db);
  return db;
}

/**
 * DB build từ schema cũ (trước GĐ4) thiếu cột đăng nhập và bảng sessions.
 * `CREATE TABLE IF NOT EXISTS` không thêm cột vào bảng đã có, nên phải build lại.
 */
function checkSchema(db: Database): void {
  const userCols = db
    .query<{ name: string }>("SELECT name FROM pragma_table_info('users')")
    .all()
    .map((r) => r.name);
  const hasSessions = db.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'sessions'").get() !== null;
  if (!userCols.includes('username') || !userCols.includes('password_hash') || !hasSessions) {
    fail(
      `DB ${DB_PATH} dùng schema cũ (thiếu users.username/password_hash hoặc bảng sessions).\n` +
        'Bảng users đang trống thì build lại được: python3 tools/db/build.py --fresh',
    );
  }
}

/** DB build trước khi có API quản trị thì thiếu bảng này; build.py (không --fresh) thêm được. */
function checkRawDocuments(db: Database): void {
  if (db.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'raw_documents'").get() === null) {
    fail(`DB ${DB_PATH} thiếu bảng raw_documents. Chạy: python3 tools/db/build.py`);
  }
}

export const db = openDb();
