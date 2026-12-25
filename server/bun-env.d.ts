/**
 * Khai báo kiểu (viết tay) cho đúng những API của Bun mà server dùng.
 *
 * Vì sao không cài `@types/bun`: dự án đã chốt không thêm dependency.
 * File này chỉ mô tả cho TypeScript, không chạy gì cả; Bun thật có nhiều
 * API hơn. Khi dùng thêm API mới của Bun thì khai báo thêm ở đây
 * (tra chữ ký ở https://bun.sh/docs).
 *
 * Các thứ chuẩn web (Request, Response, URL, Blob...) và `node:*` đã có kiểu
 * từ `@types/node` (có sẵn trong devDependencies), không cần khai báo lại.
 */

declare module 'bun:sqlite' {
  /** Giá trị được phép truyền vào dấu `?` trong câu SQL. */
  export type SQLValue = string | number | bigint | boolean | null | Uint8Array;

  /** Câu SQL đã biên dịch. `Row` là kiểu của một dòng kết quả. */
  export interface Statement<Row = unknown> {
    /** Dòng đầu tiên, hoặc `null` nếu không có dòng nào. */
    get(...params: SQLValue[]): Row | null;
    all(...params: SQLValue[]): Row[];
    run(...params: SQLValue[]): { changes: number; lastInsertRowid: number | bigint };
  }

  export class Database {
    constructor(filename: string, options?: { readonly?: boolean; create?: boolean; readwrite?: boolean });
    /** Chạy câu SQL không cần kết quả (vd PRAGMA). */
    exec(sql: string): void;
    /** Biên dịch câu SQL (Bun tự nhớ lại theo chuỗi SQL, gọi nhiều lần không tốn). */
    query<Row = unknown>(sql: string): Statement<Row>;
    /** Bọc hàm trong BEGIN/COMMIT; hàm ném lỗi thì ROLLBACK. */
    transaction<Args extends unknown[], R>(fn: (...args: Args) => R): (...args: Args) => R;
    close(): void;
  }
}

declare namespace Bun {
  /** File trên đĩa, đọc lười (chưa đọc gì cho tới khi gửi đi). Là một Blob. */
  interface BunFile extends Blob {
    exists(): Promise<boolean>;
    /** Lấy đoạn byte [start, end) — `end` không tính. */
    slice(start?: number, end?: number, contentType?: string): BunFile;
  }

  interface Server {
    readonly port: number;
    /** Địa chỉ IP của máy gửi request. */
    requestIP(req: Request): { address: string; family: string; port: number } | null;
  }

  interface ServeOptions {
    port?: number;
    hostname?: string;
    /** Body lớn hơn số byte này bị Bun từ chối ngay (413), không đọc vào RAM. */
    maxRequestBodySize?: number;
    fetch(req: Request, server: Server): Response | Promise<Response>;
  }

  function serve(options: ServeOptions): Server;
  function file(path: string): BunFile;

  /** Đầu vào chuẩn (stdin) của tiến trình, đọc như một file. */
  const stdin: BunFile;

  const password: {
    /** Băm mật khẩu; kết quả đã chứa salt và tham số, chỉ cần lưu chuỗi này. */
    hash(password: string, options?: { algorithm: 'argon2id' | 'argon2i' | 'argon2d' | 'bcrypt' }): Promise<string>;
    /** So mật khẩu với chuỗi băm (thời gian so không phụ thuộc chỗ sai). */
    verify(password: string, hash: string): Promise<boolean>;
  };
}
