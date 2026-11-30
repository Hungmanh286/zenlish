import { createHash } from 'node:crypto';
import { db } from '../../db/index.ts';

// Kho tài liệu thô. Module này không quan tâm tài liệu đến từ đâu (đó là việc của collectors)
// hay sẽ được xử lý thế nào (việc của AI), chỉ lưu, chống trùng và theo dõi trạng thái.

export type RawStatus = 'new' | 'processing' | 'processed' | 'failed';

/** Thứ mà một collector phải đưa ra để lưu vào kho. */
export interface RawDocumentInput {
  sourceKind: 'paste' | 'upload';
  sourceLabel?: string;
  filename?: string;
  mimeType: string;
  content: Buffer;
}

/** Thông tin về một tài liệu, không kèm nội dung (nội dung có thể nặng vài MB). */
export interface RawDocument {
  id: number;
  sourceKind: string;
  sourceLabel: string | null;
  filename: string | null;
  mimeType: string;
  byteSize: number;
  contentHash: string;
  status: RawStatus;
  error: string | null;
  attempts: number;
  createdAt: string;
  updatedAt: string;
}

type Row = Record<string, unknown>;

// Liệt kê cột tường minh để không bao giờ vô tình kéo cả cột content ra.
const META_COLUMNS =
  'id, source_kind, source_label, filename, mime_type, byte_size, content_hash, status, error, attempts, created_at, updated_at';

function toRawDocument(row: Row): RawDocument {
  return {
    id: row.id as number,
    sourceKind: row.source_kind as string,
    sourceLabel: row.source_label as string | null,
    filename: row.filename as string | null,
    mimeType: row.mime_type as string,
    byteSize: row.byte_size as number,
    contentHash: row.content_hash as string,
    status: row.status as RawStatus,
    error: row.error as string | null,
    attempts: row.attempts as number,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

/**
 * Lưu một tài liệu thô. Nếu nội dung giống hệt một tài liệu đã có thì không lưu thêm,
 * trả về tài liệu cũ với duplicate = true (nhãn, tên file của lần nạp sau bị bỏ qua).
 * Nạp lại một tài liệu đang 'failed' sẽ đưa nó về 'new' để được xử lý lại.
 */
export function saveRawDocument(input: RawDocumentInput): { document: RawDocument; duplicate: boolean } {
  const hash = createHash('sha256').update(input.content).digest('hex');
  const result = db
    .prepare(
      `INSERT INTO raw_documents (source_kind, source_label, filename, mime_type, content, byte_size, content_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(content_hash) DO NOTHING`,
    )
    .run(
      input.sourceKind,
      input.sourceLabel ?? null,
      input.filename ?? null,
      input.mimeType,
      input.content,
      input.content.byteLength,
      hash,
    );
  // changes = 0 nghĩa là ON CONFLICT DO NOTHING đã bỏ qua lệnh INSERT: nội dung này có sẵn rồi.
  const duplicate = result.changes === 0;
  if (duplicate) {
    db.prepare(
      `UPDATE raw_documents SET status = 'new', error = NULL, updated_at = datetime('now')
       WHERE content_hash = ? AND status = 'failed'`,
    ).run(hash);
  }
  // Dòng chắc chắn tồn tại: hoặc vừa thêm, hoặc đã có từ trước.
  const row = db.prepare(`SELECT ${META_COLUMNS} FROM raw_documents WHERE content_hash = ?`).get(hash)!;
  return { document: toRawDocument(row), duplicate };
}

/** Danh sách cho người xem: mới nhất trước. */
export function listRawDocuments(status?: RawStatus): RawDocument[] {
  const rows = status
    ? db.prepare(`SELECT ${META_COLUMNS} FROM raw_documents WHERE status = ? ORDER BY id DESC`).all(status)
    : db.prepare(`SELECT ${META_COLUMNS} FROM raw_documents ORDER BY id DESC`).all();
  return rows.map(toRawDocument);
}

export function getRawDocument(id: number): RawDocument | undefined {
  const row = db.prepare(`SELECT ${META_COLUMNS} FROM raw_documents WHERE id = ?`).get(id);
  return row ? toRawDocument(row) : undefined;
}

/** Nội dung gốc của tài liệu, hoặc undefined nếu không có tài liệu đó. */
export function getRawContent(id: number): Buffer | undefined {
  const row = db.prepare('SELECT content FROM raw_documents WHERE id = ?').get(id);
  if (!row) return undefined;
  // SQLite trả về Uint8Array. Bọc lại thành Buffer trên cùng vùng nhớ, không sao chép.
  const bytes = row.content as Uint8Array;
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

/**
 * Lấy tài liệu 'new' cũ nhất ra để xử lý và đánh dấu 'processing' trong CÙNG một câu lệnh.
 * Nhờ vậy hai worker chạy song song không bao giờ lấy trùng một tài liệu.
 * Trả undefined khi không còn tài liệu nào chờ.
 */
export function claimNextRawDocument(): RawDocument | undefined {
  const row = db
    .prepare(
      `UPDATE raw_documents
       SET status = 'processing', attempts = attempts + 1, updated_at = datetime('now')
       WHERE id = (SELECT id FROM raw_documents WHERE status = 'new' ORDER BY id LIMIT 1)
       RETURNING ${META_COLUMNS}`,
    )
    .get();
  return row ? toRawDocument(row) : undefined;
}

/**
 * Ghi kết quả xử lý một tài liệu đang 'processing': error = null là thành công ('processed'),
 * có thông báo lỗi là thất bại ('failed'). Ném lỗi nếu tài liệu không ở trạng thái 'processing'.
 */
export function finishRawDocument(id: number, error: string | null): void {
  const result = db
    .prepare(
      `UPDATE raw_documents SET status = ?, error = ?, updated_at = datetime('now')
       WHERE id = ? AND status = 'processing'`,
    )
    .run(error === null ? 'processed' : 'failed', error, id);
  if (result.changes === 0) throw new Error(`Tài liệu ${id} không ở trạng thái processing`);
}
