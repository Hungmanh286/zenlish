/**
 * Kho tài liệu thô. File này không quan tâm tài liệu đến từ đâu (việc của admin.ts)
 * hay sẽ được xử lý thế nào (bước AI trích xuất), chỉ lưu, chống trùng và theo dõi trạng thái.
 */
import { createHash } from 'node:crypto';
import { db } from './db';

export type RawStatus = 'new' | 'processing' | 'processed' | 'failed';
export const RAW_STATUSES: readonly RawStatus[] = ['new', 'processing', 'processed', 'failed'];

export interface RawDocumentInput {
  sourceKind: 'paste' | 'upload';
  sourceLabel: string | null;
  filename: string | null;
  mimeType: string;
  content: Uint8Array;
}

/** Thông tin về một tài liệu, không kèm nội dung (nội dung có thể nặng vài MB). */
export interface RawDocument {
  id: number;
  sourceKind: 'paste' | 'upload';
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

// Liệt kê cột tường minh để không bao giờ vô tình kéo cả cột content ra.
const META_COLUMNS = `id, source_kind AS sourceKind, source_label AS sourceLabel, filename,
  mime_type AS mimeType, byte_size AS byteSize, content_hash AS contentHash, status, error,
  attempts, created_at AS createdAt, updated_at AS updatedAt`;

/**
 * Lưu một tài liệu. Nội dung giống hệt tài liệu đã có thì không lưu thêm, trả về tài liệu
 * cũ với duplicate = true (nhãn, tên file của lần sau bị bỏ qua). Nạp lại một tài liệu
 * đang 'failed' sẽ đưa nó về 'new' để được xử lý lại.
 */
export function saveRawDocument(input: RawDocumentInput): { document: RawDocument; duplicate: boolean } {
  const hash = createHash('sha256').update(input.content).digest('hex');
  const { changes } = db
    .query(
      `INSERT INTO raw_documents (source_kind, source_label, filename, mime_type, content, byte_size, content_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (content_hash) DO NOTHING`,
    )
    .run(
      input.sourceKind,
      input.sourceLabel,
      input.filename,
      input.mimeType,
      input.content,
      input.content.byteLength,
      hash,
    );
  const duplicate = changes === 0;
  if (duplicate) {
    db.query(
      `UPDATE raw_documents SET status = 'new', error = NULL, updated_at = datetime('now')
       WHERE content_hash = ? AND status = 'failed'`,
    ).run(hash);
  }
  // Dòng chắc chắn tồn tại: hoặc vừa thêm, hoặc đã có từ trước.
  const document = db.query<RawDocument>(`SELECT ${META_COLUMNS} FROM raw_documents WHERE content_hash = ?`).get(hash)!;
  return { document, duplicate };
}

/** Mới nhất trước. */
export function listRawDocuments(status: RawStatus | null): RawDocument[] {
  return status
    ? db.query<RawDocument>(`SELECT ${META_COLUMNS} FROM raw_documents WHERE status = ? ORDER BY id DESC`).all(status)
    : db.query<RawDocument>(`SELECT ${META_COLUMNS} FROM raw_documents ORDER BY id DESC`).all();
}

export function getRawDocument(id: number): RawDocument | null {
  return db.query<RawDocument>(`SELECT ${META_COLUMNS} FROM raw_documents WHERE id = ?`).get(id);
}

export function getRawContent(id: number): Uint8Array | null {
  const row = db.query<{ content: Uint8Array }>('SELECT content FROM raw_documents WHERE id = ?').get(id);
  return row ? row.content : null;
}

// Hai hàm dưới dành cho bước AI trích xuất (chưa làm, chưa có nơi gọi).

/**
 * Lấy tài liệu 'new' cũ nhất và đánh dấu 'processing' trong CÙNG một câu lệnh, nên hai
 * worker chạy song song không lấy trùng. null = không còn tài liệu nào chờ.
 */
export function claimNextRawDocument(): RawDocument | null {
  return db
    .query<RawDocument>(
      `UPDATE raw_documents
       SET status = 'processing', attempts = attempts + 1, updated_at = datetime('now')
       WHERE id = (SELECT id FROM raw_documents WHERE status = 'new' ORDER BY id LIMIT 1)
       RETURNING ${META_COLUMNS}`,
    )
    .get();
}

/** error = null là thành công. Ném lỗi nếu tài liệu không ở trạng thái 'processing'. */
export function finishRawDocument(id: number, error: string | null): void {
  const { changes } = db
    .query(
      `UPDATE raw_documents SET status = ?, error = ?, updated_at = datetime('now')
       WHERE id = ? AND status = 'processing'`,
    )
    .run(error === null ? 'processed' : 'failed', error, id);
  if (changes === 0) throw new Error(`Tài liệu ${id} không ở trạng thái processing`);
}
