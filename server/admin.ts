/**
 * API quản trị: nạp và xem tài liệu thô.
 *
 * Không dùng phiên đăng nhập của học viên (bảng users chưa phân quyền) mà đòi mật khẩu
 * ADMIN_TOKEN trong header X-Admin-Token. Trang web lạ không tự gắn được header này,
 * nên nó cũng chống luôn CSRF.
 */
import { createHash, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { HttpError, type PublicCtx, json, readBytes, readJson } from './http';
import {
  RAW_STATUSES,
  type RawDocument,
  type RawDocumentInput,
  type RawStatus,
  getRawContent,
  getRawDocument,
  listRawDocuments,
  saveRawDocument,
} from './raw-documents';

const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
/** Body lớn nhất server nhận. Nhỉnh hơn tài liệu vì JSON thêm ký tự thoát vào văn bản. */
export const MAX_REQUEST_BYTES = 12 * 1024 * 1024;

/** Ném 503 nếu chưa đặt ADMIN_TOKEN, 401 nếu request không kèm đúng mật khẩu. */
export function requireAdmin(req: Request): void {
  const expected = process.env.ADMIN_TOKEN;
  if (!expected) throw new HttpError(503, 'API quản trị đang tắt: chưa đặt ADMIN_TOKEN.');
  const given = req.headers.get('x-admin-token');
  // So bản băm: thời gian so không phụ thuộc vào chỗ hai chuỗi khác nhau.
  const digest = (text: string) => createHash('sha256').update(text).digest();
  if (given === null || !timingSafeEqual(digest(given), digest(expected))) {
    throw new HttpError(401, 'Thiếu hoặc sai X-Admin-Token.');
  }
}

/** Các loại file nhận qua upload, kèm cách kiểm tra nội dung đúng loại đã khai. */
const startsWith = (bytes: Uint8Array, signature: number[], offset = 0) =>
  signature.every((byte, i) => bytes[offset + i] === byte);

const UPLOAD_TYPES: Record<string, (bytes: Uint8Array) => boolean> = {
  'application/pdf': (b) => startsWith(b, [0x25, 0x50, 0x44, 0x46]), // "%PDF"
  'image/png': (b) => startsWith(b, [0x89, 0x50, 0x4e, 0x47]),
  'image/jpeg': (b) => startsWith(b, [0xff, 0xd8, 0xff]),
  'image/webp': (b) => startsWith(b, [0x52, 0x49, 0x46, 0x46]) && startsWith(b, [0x57, 0x45, 0x42, 0x50], 8),
  // Text không có "chữ ký" nên kiểm tra là UTF-8 hợp lệ.
  'text/plain': (b) => {
    try {
      new TextDecoder('utf-8', { fatal: true }).decode(b);
      return true;
    } catch {
      return false;
    }
  },
};

function cleanLabel(label: unknown): string | null {
  if (label === undefined || label === null || label === '') return null;
  if (typeof label !== 'string' || label.length > 200) {
    throw new HttpError(400, 'label phải là chuỗi tối đa 200 ký tự.');
  }
  return label.trim() || null;
}

/** 201 nếu là tài liệu mới, 200 nếu nội dung này đã có sẵn. */
function save(input: RawDocumentInput): Response {
  const result = saveRawDocument(input);
  return json(result, result.duplicate ? 200 : 201);
}

/** POST /api/admin/raw-documents/text  body: {text, label?} */
export async function addText(ctx: PublicCtx): Promise<Response> {
  const body = await readJson(ctx.req, MAX_REQUEST_BYTES);
  if (typeof body.text !== 'string' || body.text.trim() === '') {
    throw new HttpError(400, 'text phải là chuỗi không rỗng.');
  }
  const content = Buffer.from(body.text, 'utf8');
  if (content.byteLength > MAX_DOCUMENT_BYTES) throw new HttpError(413, 'Văn bản quá dài.');
  return save({
    sourceKind: 'paste',
    sourceLabel: cleanLabel(body.label),
    filename: null,
    mimeType: 'text/plain',
    content,
  });
}

/**
 * POST /api/admin/raw-documents/file?filename=&label=
 * Body chính là nội dung file, loại file nằm ở header Content-Type.
 */
export async function addFile(ctx: PublicCtx): Promise<Response> {
  // "text/plain; charset=utf-8" -> "text/plain"
  const mimeType = (ctx.req.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (!Object.hasOwn(UPLOAD_TYPES, mimeType)) {
    throw new HttpError(415, `Loại file không hỗ trợ. Chấp nhận: ${Object.keys(UPLOAD_TYPES).join(', ')}.`);
  }
  const content = await readBytes(ctx.req, MAX_DOCUMENT_BYTES);
  if (content.byteLength === 0) throw new HttpError(400, 'File rỗng.');
  // Content-Type do người gửi tự khai, nên phải nhìn vào nội dung để chắc file đúng loại đó.
  if (!UPLOAD_TYPES[mimeType](content)) {
    throw new HttpError(
      400,
      mimeType === 'text/plain' ? 'File text phải ở mã hoá UTF-8.' : `Nội dung file không phải ${mimeType}.`,
    );
  }
  const filename = ctx.url.searchParams.get('filename');
  if (filename !== null && filename.length > 255) throw new HttpError(400, 'filename không hợp lệ.');
  return save({
    sourceKind: 'upload',
    sourceLabel: cleanLabel(ctx.url.searchParams.get('label')),
    // Chỉ giữ tên file, bỏ đường dẫn. Tên này chỉ để hiển thị, không dùng để ghi ra đĩa.
    filename: filename === null ? null : path.basename(filename.replaceAll('\\', '/')) || null,
    mimeType,
    content,
  });
}

/** GET /api/admin/raw-documents?status=new — không kèm nội dung. */
export function list(ctx: PublicCtx): Response {
  const status = ctx.url.searchParams.get('status');
  if (status !== null && !RAW_STATUSES.includes(status as RawStatus)) {
    throw new HttpError(400, `status phải là một trong: ${RAW_STATUSES.join(', ')}.`);
  }
  return json(listRawDocuments(status as RawStatus | null));
}

function findDocument(ctx: PublicCtx): RawDocument {
  const id = ctx.params.id;
  const document = /^\d{1,15}$/.test(id) ? getRawDocument(Number(id)) : null;
  if (!document) throw new HttpError(404, 'Không tìm thấy tài liệu.');
  return document;
}

/** GET /api/admin/raw-documents/:id */
export function get(ctx: PublicCtx): Response {
  return json(findDocument(ctx));
}

/** GET /api/admin/raw-documents/:id/content — tải lại đúng nội dung gốc. */
export function download(ctx: PublicCtx): Response {
  const { id, mimeType } = findDocument(ctx);
  return new Response(getRawContent(id), {
    headers: {
      'Content-Type': mimeType === 'text/plain' ? 'text/plain; charset=utf-8' : mimeType,
      // nosniff + attachment: trình duyệt không tự chạy nội dung người khác upload lên.
      'Content-Disposition': `attachment; filename="raw-document-${id}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    },
  });
}
