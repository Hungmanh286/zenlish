/**
 * Tạo tài khoản học viên (web không có trang đăng ký: chỉ admin tạo).
 *
 * Cách dùng:
 *   npm run user:create -- <tên-đăng-nhập> "<Họ tên>" [--email <email>]
 *   npm run user:create -- <tên-đăng-nhập> --reset          # đặt lại mật khẩu
 *
 * Mật khẩu: mặc định script tự sinh một mật khẩu ngẫu nhiên và in ra MỘT lần
 * (gửi cho học viên). Muốn tự đặt thì thêm --password-stdin rồi đưa mật khẩu
 * qua stdin, vd:  read -s PW && echo "$PW" | npm run user:create -- an --reset --password-stdin
 * Không nhận mật khẩu ngay trên dòng lệnh vì nó bị lưu trong lịch sử shell
 * và người khác trên máy xem được qua lệnh `ps`.
 *
 * Đặt ZENLISH_DB=... để làm việc trên file DB khác (giống server).
 */
import { randomInt } from 'node:crypto';
import { db } from '../db';

const USAGE = `Cách dùng:
  npm run user:create -- <tên-đăng-nhập> "<Họ tên>" [--email <email>] [--password-stdin]
  npm run user:create -- <tên-đăng-nhập> --reset [--password-stdin]`;

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

/** Đọc tham số dòng lệnh: các cờ --xxx và các tham số vị trí còn lại. */
function parseArgs(argv: string[]) {
  const positional: string[] = [];
  let email: string | null = null;
  let reset = false;
  let passwordStdin = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--email') email = argv[++i] ?? fail('Thiếu giá trị sau --email.');
    else if (arg === '--reset') reset = true;
    else if (arg === '--password-stdin') passwordStdin = true;
    else if (arg.startsWith('--')) fail(`Không hiểu tuỳ chọn ${arg}.\n${USAGE}`);
    else positional.push(arg);
  }
  return { positional, email, reset, passwordStdin };
}

/** Mật khẩu ngẫu nhiên 12 ký tự, bỏ các ký tự dễ nhìn nhầm (l/1, o/0, i). */
function generatePassword(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  let pw = '';
  // randomInt dùng nguồn ngẫu nhiên an toàn và chia đều (không lệch về ký tự nào).
  for (let i = 0; i < 12; i++) pw += alphabet[randomInt(alphabet.length)];
  return pw;
}

async function readPassword(fromStdin: boolean): Promise<{ password: string; generated: boolean }> {
  if (!fromStdin) return { password: generatePassword(), generated: true };
  const password = (await Bun.stdin.text()).replace(/\r?\n$/, '');
  if (password.length < 8) fail('Mật khẩu cần ít nhất 8 ký tự.');
  if (password.length > 200) fail('Mật khẩu dài quá 200 ký tự.');
  return { password, generated: false };
}

async function main(): Promise<void> {
  const { positional, email, reset, passwordStdin } = parseArgs(process.argv.slice(2));
  const username = (positional[0] ?? '').toLowerCase();
  // Chỉ chữ thường không dấu, số và . _ - : dễ gõ trên điện thoại, không lẫn chữ hoa/thường.
  if (!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(username)) {
    fail(`Tên đăng nhập cần 3–32 ký tự a-z, 0-9, '.', '_', '-' (bắt đầu bằng chữ hoặc số).\n${USAGE}`);
  }

  const existing = db.query<{ id: number }>('SELECT id FROM users WHERE username = ?').get(username);

  if (reset) {
    if (!existing) fail(`Chưa có tài khoản "${username}".`);
    const { password, generated } = await readPassword(passwordStdin);
    const hash = await Bun.password.hash(password, { algorithm: 'argon2id' });
    db.transaction(() => {
      db.query('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, existing.id);
      // Đăng xuất mọi thiết bị đang dùng mật khẩu cũ.
      db.query('DELETE FROM sessions WHERE user_id = ?').run(existing.id);
    })();
    console.log(`Đã đặt lại mật khẩu cho "${username}" và đăng xuất mọi thiết bị.`);
    if (generated) console.log(`Mật khẩu mới: ${password}   (chỉ hiện một lần)`);
    return;
  }

  const name = (positional[1] ?? '').trim();
  if (!name || name.length > 100) fail(`Cần họ tên (1–100 ký tự).\n${USAGE}`);
  if (email !== null && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(`Email "${email}" không hợp lệ.`);
  if (existing) fail(`Đã có tài khoản "${username}". Muốn đặt lại mật khẩu thì thêm --reset.`);
  if (email !== null && db.query('SELECT 1 FROM users WHERE email = ?').get(email) !== null) {
    fail(`Email "${email}" đã được dùng cho tài khoản khác.`);
  }

  const { password, generated } = await readPassword(passwordStdin);
  // Bun.password.hash: argon2id, tự sinh salt; chuỗi kết quả đã chứa salt + tham số.
  const hash = await Bun.password.hash(password, { algorithm: 'argon2id' });
  const { lastInsertRowid } = db
    .query('INSERT INTO users (username, name, email, password_hash) VALUES (?, ?, ?, ?)')
    .run(username, name, email, hash);

  console.log(`Đã tạo tài khoản "${username}" (${name}), id ${lastInsertRowid}.`);
  if (generated) console.log(`Mật khẩu: ${password}   (chỉ hiện một lần, gửi cho học viên)`);
}

await main();
