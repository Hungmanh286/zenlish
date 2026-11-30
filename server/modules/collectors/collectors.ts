import path from 'node:path';
import { BadRequest } from '../../shared/errors.ts';
import type { RawDocumentInput } from '../raw-store/repository.ts';

// Mỗi collector nhận dữ liệu từ MỘT kiểu nguồn, kiểm tra, rồi đưa về cùng một dạng
// RawDocumentInput. Phần còn lại của hệ thống chỉ biết RawDocumentInput, nên thêm nguồn mới
// (vd lấy từ URL) chỉ cần viết thêm một hàm ở đây và một route gọi nó.

/** Giới hạn kích thước một tài liệu. Dùng chung cho route upload. */
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

/** Các loại file nhận qua upload: những thứ bước AI đọc được. */
const UPLOAD_MIME_TYPES = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'text/plain']);

function cleanLabel(label: unknown): string | undefined {
  if (label === undefined || label === null || label === '') return undefined;
  if (typeof label !== 'string' || label.length > 200) throw new BadRequest('label phải là chuỗi tối đa 200 ký tự');
  return label.trim() || undefined;
}

/**
 * Kiểm tra nội dung có đúng loại file đã khai không, dựa vào vài byte đầu ("chữ ký") mà
 * mỗi định dạng luôn bắt đầu bằng. Riêng text không có chữ ký nên kiểm tra là UTF-8 hợp lệ.
 */
function contentMatchesType(bytes: Buffer, mimeType: string): boolean {
  const startsWith = (signature: number[], offset = 0) =>
    signature.every((byte, i) => bytes[offset + i] === byte);
  switch (mimeType) {
    case 'application/pdf':
      return startsWith([0x25, 0x50, 0x44, 0x46]); // "%PDF"
    case 'image/png':
      return startsWith([0x89, 0x50, 0x4e, 0x47]); // "\x89PNG"
    case 'image/jpeg':
      return startsWith([0xff, 0xd8, 0xff]);
    case 'image/webp':
      return startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8); // "RIFF....WEBP"
    case 'text/plain':
      try {
        new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        return true;
      } catch {
        return false;
      }
    default:
      return false;
  }
}

/** Nguồn 1: người dùng dán văn bản. */
export function collectPastedText(input: { text: unknown; label?: unknown }): RawDocumentInput {
  if (typeof input.text !== 'string' || input.text.trim() === '') {
    throw new BadRequest('text phải là chuỗi không rỗng');
  }
  const content = Buffer.from(input.text, 'utf8');
  if (content.byteLength > MAX_DOCUMENT_BYTES) throw new BadRequest('Văn bản quá dài');
  return {
    sourceKind: 'paste',
    sourceLabel: cleanLabel(input.label),
    mimeType: 'text/plain',
    content,
  };
}

/** Nguồn 2: người dùng upload một file (PDF, ảnh, text). */
export function collectUploadedFile(input: {
  bytes: unknown;
  contentType: string | undefined;
  filename?: unknown;
  label?: unknown;
}): RawDocumentInput {
  // "text/plain; charset=utf-8" -> "text/plain"
  const mimeType = (input.contentType ?? '').split(';')[0].trim().toLowerCase();
  if (!UPLOAD_MIME_TYPES.has(mimeType)) {
    throw new BadRequest(`Loại file không hỗ trợ. Chấp nhận: ${[...UPLOAD_MIME_TYPES].join(', ')}`);
  }
  if (!Buffer.isBuffer(input.bytes) || input.bytes.byteLength === 0) {
    throw new BadRequest('File rỗng');
  }
  // Content-Type do người gửi tự khai, nên phải nhìn vào nội dung để chắc file đúng loại đó.
  if (!contentMatchesType(input.bytes, mimeType)) {
    throw new BadRequest(
      mimeType === 'text/plain'
        ? 'File text phải ở mã hoá UTF-8'
        : `Nội dung file không phải ${mimeType}`,
    );
  }
  let filename: string | undefined;
  if (input.filename !== undefined) {
    if (typeof input.filename !== 'string' || input.filename.length > 255) {
      throw new BadRequest('filename không hợp lệ');
    }
    // Chỉ giữ tên file, bỏ phần đường dẫn nếu có. Tên này chỉ để hiển thị, không dùng để ghi ra đĩa.
    filename = path.basename(input.filename.replaceAll('\\', '/')) || undefined;
  }
  return {
    sourceKind: 'upload',
    sourceLabel: cleanLabel(input.label),
    filename,
    mimeType,
    content: input.bytes,
  };
}
