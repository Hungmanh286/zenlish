# 0003 – Đóng gói bằng Docker

Ngày: 2026-12-25

## Quyết định
1. **Hai container**: `web` (Nginx phát giao diện, chuyển `/api` và `/media`) và `api` (Bun + SQLite).
   Trình duyệt chỉ thấy một địa chỉ nên cookie `SameSite=Lax` hoạt động như lúc dev.
2. **Image chỉ chứa code.** DB, `data-src/`, `data-build/` gắn từ máy vào. Nội dung có bản quyền và
   hash mật khẩu không nằm trong image. `.dockerignore` chặn hết rồi mới mở từng mục cần.
3. **Chỉ một container `api`**: giới hạn đăng nhập sai đếm trong RAM và SQLite nằm trên ổ đĩa của máy.
4. **`TRUST_PROXY=1`**: sau Nginx, mọi kết nối tới từ IP của Nginx, nên cả lớp sẽ dùng chung giới hạn
   50 lần sai/phút. Server đọc IP thật ở `X-Real-IP` do Nginx ghi đè. Không bật khi cổng 3001 mở ra ngoài.
5. **Không build dữ liệu trong Docker**: `tools/db/build.py` cần LibreOffice, ffmpeg, poppler; chạy trên máy.

## Hạn chế
- Chưa có HTTPS. Khi có, bật `NODE_ENV: production` trong docker-compose.yml để cookie có cờ `Secure`,
  và proxy HTTPS phải chuyển tiếp IP thật (Nginx hiện chỉ thấy IP của proxy đó).
- Cổng mặc định 8090, chỉ mở trên máy này (`WEB_BIND`, `WEB_PORT` để đổi).
