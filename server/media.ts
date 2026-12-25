/**
 * Phát file media (audio, ảnh, video...) cho người đã đăng nhập.
 *
 * URL có dạng /media<id>, với <id> là cột media_files.id (vd '/lc/L3-EX-g62.jpg'
 * -> '/media/lc/L3-EX-g62.jpg'). Server KHÔNG ghép URL thành đường dẫn file:
 * nó tra id trong bảng media_files rồi đọc file ở cột local_path. Vì vậy gõ
 * '/media/../../etc/passwd' chỉ ra 404 (không có id đó trong DB).
 *
 * Thêm một lớp chặn nữa: local_path (do script nhập liệu ghi) phải nằm trong
 * data-src/, data-build/ hoặc public/ của repo. Lỡ DB có dòng trỏ ra ngoài
 * (gõ nhầm, hay bị sửa) thì server từ chối, không đọc file DB hay file hệ thống.
 */
import { realpathSync } from 'node:fs';
import path from 'node:path';
import { db, REPO_ROOT } from './db';
import { type AuthCtx, HttpError, errorJson } from './http';

const ALLOWED_DIRS = ['data-src', 'data-build', 'public'];

/** id trong media_files -> URL cho frontend; null nếu không có media. */
export function mediaUrl(id: string | null): string | null {
  if (!id) return null;
  // Mã hoá từng đoạn: tên file từ Drive có dấu cách, tiếng Việt, '#'...
  return '/media' + id.split('/').map(encodeURIComponent).join('/');
}

/** `child` có nằm bên trong thư mục `parent` không (không tính chính `parent`). */
function isInside(child: string, parent: string): boolean {
  const rel = path.relative(parent, child);
  return rel !== '' && rel.split(path.sep)[0] !== '..' && !path.isAbsolute(rel);
}

/**
 * Đường dẫn thật của file, hoặc null nếu file không tồn tại hoặc nằm ngoài
 * các thư mục được phép. Dùng realpath để đi theo symlink tới đích thật:
 * symlink nằm trong public/ nhưng trỏ ra /etc vẫn bị chặn.
 */
function resolveAllowed(localPath: string): string | null {
  let real: string;
  try {
    real = realpathSync(path.resolve(REPO_ROOT, localPath));
  } catch {
    return null;    // file không có
  }
  for (const dir of ALLOWED_DIRS) {
    let root: string;
    try {
      root = realpathSync(path.join(REPO_ROOT, dir));
    } catch {
      continue;     // thư mục chưa có (vd data-build/)
    }
    if (isInside(real, root)) return real;
  }
  return null;
}

/**
 * Đọc header Range. Chỉ hỗ trợ 1 đoạn, đủ cho thẻ <audio>/<video> tua bài:
 *   'bytes=0-99'   -> byte 0..99
 *   'bytes=100-'   -> từ byte 100 tới hết
 *   'bytes=-500'   -> 500 byte cuối
 * Trả về null nếu không có Range hoặc không hiểu (khi đó gửi cả file — chuẩn
 * HTTP cho phép), 'unsatisfiable' nếu đoạn xin nằm ngoài file.
 */
function parseRange(header: string | null, size: number): { start: number; end: number } | 'unsatisfiable' | null {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (m[1] === '' && m[2] === '')) return null;

  if (m[1] === '') {
    const suffix = Number(m[2]);
    if (suffix === 0 || size === 0) return 'unsatisfiable';
    return { start: Math.max(size - suffix, 0), end: size - 1 };
  }
  const start = Number(m[1]);
  if (start >= size) return 'unsatisfiable';        // bắt đầu sau byte cuối của file
  const last = m[2] === '' ? size - 1 : Number(m[2]);
  if (last < start) return null;                    // 'bytes=5-3': sai cú pháp, bỏ qua
  return { start, end: Math.min(last, size - 1) };  // xin quá cuối file thì cắt bớt
}

/** GET /media/* */
export async function serveMedia(ctx: AuthCtx): Promise<Response> {
  const id = '/' + ctx.params['*'];
  const row = db
    .query<{ local_path: string }>("SELECT local_path FROM media_files WHERE id = ? AND status = 'ok'")
    .get(id);
  if (!row) throw new HttpError(404, 'Không có file media này.');

  const filePath = resolveAllowed(row.local_path);
  if (!filePath) {
    // Lỗi dữ liệu trong DB, không phải lỗi người dùng: ghi log để người quản trị sửa.
    console.error(`media ${id}: local_path không có hoặc nằm ngoài thư mục cho phép`);
    throw new HttpError(404, 'Không có file media này.');
  }

  const file = Bun.file(filePath);
  const size = file.size;
  const headers: Record<string, string> = {
    'Accept-Ranges': 'bytes',
    'Content-Type': file.type || 'application/octet-stream',
    // private: chỉ trình duyệt của người này được lưu (proxy dùng chung thì không),
    // vì file chỉ dành cho người đã đăng nhập.
    'Cache-Control': 'private, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
  };

  const range = parseRange(ctx.req.headers.get('range'), size);
  if (range === 'unsatisfiable') {
    return errorJson(416, 'Đoạn byte yêu cầu nằm ngoài file.', { 'Content-Range': `bytes */${size}` });
  }
  if (!range) return new Response(file, { headers });

  // slice(start, end) không tính byte `end`, còn Range thì tính, nên +1.
  // Bun tự đặt Content-Length theo độ dài đoạn cắt.
  return new Response(file.slice(range.start, range.end + 1), {
    status: 206,
    headers: { ...headers, 'Content-Range': `bytes ${range.start}-${range.end}/${size}` },
  });
}
