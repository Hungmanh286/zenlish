import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

// Neo theo vị trí file này (server/db) chứ không theo thư mục đang đứng khi chạy lệnh,
// để server và script seed luôn mở cùng một file DB.
const PROJECT_ROOT = path.resolve(import.meta.dirname, '..', '..');
const DB_PATH = process.env.DB_PATH ?? path.join(PROJECT_ROOT, 'data', 'zenlish.db');
const MIGRATIONS_DIR = path.join(import.meta.dirname, 'migrations');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA foreign_keys = ON');
db.exec('PRAGMA journal_mode = WAL');
// SQLite chỉ cho một tiến trình ghi tại một thời điểm. Tiến trình thứ hai chờ tối đa 5 giây
// thay vì báo lỗi SQLITE_BUSY ngay (vd seed chạy trong lúc server đang ghi).
db.exec('PRAGMA busy_timeout = 5000');

/**
 * Chạy các file .sql trong migrations/ theo thứ tự tên file, mỗi file đúng một lần.
 * Bảng schema_migrations ghi lại file nào đã chạy.
 */
export function migrate(): void {
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY)');
  const isApplied = db.prepare('SELECT 1 FROM schema_migrations WHERE name = ?');

  const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    // Kiểm tra "đã chạy chưa" nằm trong transaction: nếu hai tiến trình khởi động cùng lúc,
    // tiến trình đến sau sẽ thấy migration đã chạy và bỏ qua.
    const ran = transaction(() => {
      if (isApplied.get(file)) return false;
      db.exec(sql);
      db.prepare('INSERT INTO schema_migrations (name) VALUES (?)').run(file);
      return true;
    });
    if (ran) console.log(`[db] đã chạy migration ${file}`);
  }
}

/**
 * Chạy fn trong một transaction: lỗi giữa chừng thì hoàn tác toàn bộ.
 *
 * Hai giới hạn cần nhớ:
 * - fn phải ĐỒNG BỘ. Nếu fn là async, COMMIT sẽ chạy trước khi fn làm xong nên lỗi về sau
 *   không được hoàn tác. Việc chậm (gọi AI, đọc file) làm bên ngoài, chỉ đưa phần ghi DB vào đây.
 * - Không gọi lồng transaction trong transaction.
 */
export function transaction<T>(fn: () => T extends Promise<unknown> ? never : T): T {
  // IMMEDIATE: giành quyền ghi ngay từ đầu thay vì giữa chừng.
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn() as T;
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // SQLite có thể đã tự hoàn tác; giữ nguyên lỗi gốc để báo ra ngoài.
    }
    throw err;
  }
}
