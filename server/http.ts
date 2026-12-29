/**
 * Mấy thứ HTTP dùng chung cho mọi route: trả JSON, báo lỗi, đọc body,
 * kiểm tra dữ liệu gửi lên.
 */
import type { Choice, User } from '../src/lib/api';

/** Thông tin một request mà route nào cũng cần. */
export interface PublicCtx {
  req: Request;
  url: URL;
  /** Phần biến trong đường dẫn: '/api/sets/:id' -> { id: 'L3-EX' }; '/media/*' -> { '*': ... }. */
  params: Record<string, string>;
  /** IP của máy gửi request (dùng cho giới hạn đăng nhập sai). */
  ip: string;
}

/** Route cần đăng nhập: router đã kiểm tra phiên và gắn sẵn người dùng. */
export interface AuthCtx extends PublicCtx {
  user: User;
}

/**
 * Lỗi "có chủ đích" (dữ liệu sai, không tìm thấy...). Router bắt lỗi này và
 * trả về {error: message} với đúng mã HTTP. Lỗi khác (bug) thành 500.
 */
export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      // Dữ liệu riêng của từng người (tiến độ) và nội dung có bản quyền:
      // không cho trình duyệt/proxy lưu lại.
      'Cache-Control': 'no-store',
      // Trình duyệt phải tin Content-Type, không tự "đoán" ra HTML/JS từ nội dung.
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    },
  });
}

/** Mọi lỗi đều có cùng dạng {"error": "..."} để frontend xử lý một kiểu. */
export function errorJson(status: number, message: string, headers: Record<string, string> = {}): Response {
  return json({ error: message }, status, headers);
}

const MAX_BODY_BYTES = 256 * 1024;   // bài nộp lớn nhất (~200 câu) chỉ vài chục KB

/**
 * Đọc body thô, dừng ngay khi vượt `maxBytes`.
 *
 * Đếm trong lúc đọc chứ không chỉ tin Content-Length (có thể thiếu): giới hạn chung
 * của Bun (server/index.ts) phải rộng cho upload tài liệu, các route khác hẹp hơn nhiều.
 */
export async function readBytes(req: Request, maxBytes: number): Promise<Buffer> {
  const tooLarge = () => new HttpError(413, 'Dữ liệu gửi lên quá lớn.');
  if (Number(req.headers.get('content-length') ?? 0) > maxBytes) throw tooLarge();
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (req.body) {
    const reader = req.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw tooLarge();
      }
      chunks.push(value);
    }
  }
  return Buffer.concat(chunks);
}

/**
 * Đọc body JSON, phải là một object.
 *
 * Bắt buộc Content-Type: application/json. Ngoài việc rõ ràng, điều này còn
 * chống CSRF: form HTML của trang lạ không gửi được kiểu JSON, còn fetch()
 * từ trang lạ gửi JSON thì trình duyệt phải hỏi trước (CORS) và server này
 * không cho phép. Cookie SameSite=Lax là lớp bảo vệ thứ hai.
 */
export async function readJson(req: Request, maxBytes = MAX_BODY_BYTES): Promise<Record<string, unknown>> {
  const type = req.headers.get('content-type') ?? '';
  if (!type.toLowerCase().startsWith('application/json')) {
    throw new HttpError(415, 'Cần gửi JSON (Content-Type: application/json).');
  }
  const text = new TextDecoder().decode(await readBytes(req, maxBytes));
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new HttpError(400, 'JSON không hợp lệ.');
  }
  if (!isObject(data)) throw new HttpError(400, 'Body phải là một object JSON.');
  return data;
}

export function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function isChoice(v: unknown): v is Choice {
  return v === 'A' || v === 'B' || v === 'C' || v === 'D';
}

/**
 * Id nội dung (bộ đề, danh sách từ): chữ, số, '-', '_', '.'.
 * Kiểm tra trước để id lạ bị trả 404 ngay, không phải đi tới DB.
 */
export function isContentId(v: unknown): v is string {
  return typeof v === 'string' && /^[A-Za-z0-9._-]{1,64}$/.test(v);
}

/** Số nguyên dương nhỏ hơn giới hạn an toàn của JS. */
export function isPositiveInt(v: unknown): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v > 0;
}
