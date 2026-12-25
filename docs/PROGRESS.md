# Tiến độ zenlish — web học TOEIC (Submarine TOEIC 2026)

Cập nhật: 2026-12-24. Chưa commit gì từ đầu dự án (mọi file mới đều untracked).

## Đang ở đâu

| GĐ | Nội dung | Trạng thái |
|---|---|---|
| 1 | Schema SQLite + nhập LC từ giáo trình + từ vựng | xong |
| 2a | RC Part 5 (640 câu, 23 file) | xong |
| 2b | RC Part 6 (128 câu / 32 đoạn) | xong; BTVN 13 bỏ 4/8 đoạn (layout cũ) |
| 2c | RC Part 7 (489 câu / 132 đoạn) | xong (đã sửa lỗi reviewer lần 1) |
| 3 | LC audio, đáp án Actual Test, ảnh Part 1 BTVN | xong (trừ 4 bộ chờ giải nén RAR) |
| 4 | API Bun + đăng nhập + frontend | xong; đã làm lại giao diện 2026-12-24, xem bằng Chrome |
| 5 | Video, slide, lý thuyết | xong |

DB hiện tại (`python3 tools/db/build.py`): 2264 câu, 313 nhóm, 1786 từ vựng, 46 danh sách từ (6 chưa gắn lesson/bộ đề), 85–91 cảnh báo.
Bản DB trước khi reviewer build lại: `/tmp/claude-1000/s/897963575107/scratchpad/bak.db` (scratchpad, có thể mất).

## Cách chạy

```bash
python3 tools/db/build.py            # nhập lại (idempotent); --fresh chỉ chạy được khi bảng users trống
python3 tools/db/query.py "SELECT ..."
npm run user:create -- an "Nguyễn An"   # tạo tài khoản, in mật khẩu 1 lần
npm run server                       # API Bun ở 127.0.0.1:3001
npm run dev                          # Vite :3000, proxy /api và /media sang server
npm run lint                         # tsc cho cả frontend và server/
```

- `ZENLISH_DB=/đường/dẫn.db` để build vào bản DB khác (agent dùng để không đụng db/zenlish.db).
- Python đọc `data-src/` luôn chạy `python3 -I` (dữ liệu tải về = không tin cậy).

## File chính

- `db/schema.sql` — schema; mới thêm `users.username/password_hash`, `sessions`, `lesson_media`.
- `tools/db/` — `build.py` (IMPORTERS), `import_lc_book.py`, `import_rc.py` (+ `rc_pdf.py` Part 5 & helper, `rc_part6.py`, `rc_part7.py`), `import_vocab.py`. Do agent GĐ3 tạo: `import_lc_at.py`, `lc_at_pdf.py`, `import_lc_media.py`, `import_lc_photos.py`, `data/`.
- `server/` — API (index, http, db, auth, content, progress, media, scripts/create-user.ts). Endpoint: xem `docs/decisions/0002-api-va-dang-nhap.md`; thêm `GET /api/lessons/:id` (lesson + `sections` lý thuyết + `media` video/slide).
- `src/lib/api.ts` — client có kiểu, server import kiểu từ đây.
- `docs/decisions/0001-database.md`, `0002-api-va-dang-nhap.md` — ADR.

## Việc tiếp theo (theo thứ tự)

1. ~~Sửa Part 7/6 theo reviewer~~ — xong 2026-12-24, đã qua reviewer lần 2 và sửa hết 6 điểm. Kết quả: Part 5/6/7 = 640/128/490 câu, đều có đáp án; lựa chọn lẫn câu khác 27 → 0; phân tích dính ghi chú 178 → 0; bản dịch Part 6/7 đọc theo toạ độ (hết lẫn tiếng Anh, hết cụt). Script kiểm tra: `scratchpad/p7/check.py` (có thể mất khi dọn scratchpad; 9 + 4 cảnh báo còn lại là báo nhầm: câu NOT, cụm "Đáp án cần chọn").
   - Cố ý KHÔNG làm: tách đoạn đôi/ba thành từng văn bản. Đã thử theo khoảng trống dọc: ~1/3 chỗ cắt sai (cắt giữa đầu email và thân email). Ranh giới văn bản xem ở bản dịch ("VĂN BẢN 1/2/3"). Muốn làm thì phải đọc khung viền trong PDF hoặc đánh dấu tay.
   - Còn nhẹ, chưa sửa: `rc_part6.rebuild_body` (BTVN 13) thay chữ HOA đầu tiên khớp bằng chỗ trống, có thể nhầm.
2. ~~GĐ3: rà và sửa~~ — xong 2026-12-24: ffmpeg/pdfimages lỗi chỉ cảnh báo và bỏ qua file (không sập build); file trong `data-build/` tự dựng lại khi nguồn mới hơn; link `/lc/audio/...` được gỡ rồi gắn lại mỗi lần build; cảnh báo khi PDF Actual Test không có chữ in đậm. Đáp án AT đã đối chiếu bằng chữ in đậm trong PDF: chỉ lệch Test 07 câu 49 (ảnh đáp án gốc ghi A = đúng dữ liệu; PDF in đậm B → báo trung tâm). Còn: L4-EX, L5-EX, L7-EX, L8-EX chưa có audio Part 3/4 (nằm trong file RAR, cần `unrar`). Chuyển ảnh `public/lc/` sang `data-build/` để chung với bước 3 (frontend còn đọc ảnh từ public/).
3. ~~GĐ4 frontend~~ — xong 2026-12-24 (agent viết, reviewer đọc, đã sửa các lỗi chính). App mới trong `src/`: đăng nhập (`auth/`), điều hướng bằng `#/...` (`lib/route.ts`), lesson (`lesson/`), làm bài mọi Part (`practice/`: SetPlayer, units, Passage có chỗ trống, Transcript, AudioPlayer; đáp án/lời giải/lời thoại chỉ hiện sau khi nộp; bản nháp câu trả lời trong sessionStorage `practice/draft.ts`), từ vựng + ôn Leitner (`vocab/`), tiến độ (`progress/`), Markdown tự viết (`lib/markdown.tsx`). Đã xoá UI mẫu cũ + `listening/`; không còn import `lcBook.json`/`lcGuide.ts`/`toeicCourseData` (bundle sạch).
   - Bảo mật: `vite.config.ts` thêm `server.fs.deny` — trước đó Vite dev trả cả `/db/zenlish.db`, `/src/data/lcBook.json`, `/data-src/...` cho ai cũng được (script dev mở `--host=0.0.0.0`). Ảnh LC chuyển từ `public/lc/` sang `data-build/lc/` (chỉ phát qua `/media`).
   - Còn nhẹ (reviewer): HomePage không có "Thử lại" khi API lỗi; mọi `other_sets` gắn nhãn "Bài tập về nhà"; ôn từ vựng >200 từ đến hạn thì báo xong sớm; server gửi đáp án trước khi nộp (ADR 0002 chấp nhận, UI giấu); chưa xem giao diện bằng trình duyệt thật.
   - Chờ người dùng quyết: cài `@types/react` + `@types/react-dom` (devDependency) để tsc kiểm tra JSX/hook, rồi xoá `src/jsx-key.d.ts`; gỡ `express`, `@google/genai`, `canvas-confetti` không còn dùng.
4. ~~GĐ5~~ — xong 2026-12-24 (agent viết, reviewer đọc, đã sửa 8 điểm), đã build vào DB chính: 113 video chữa bài gắn vào câu (L1, BTVN1, BTVN4: 31 câu mỗi bộ; RC-L1-EX: 20), 7 slide (.ppt → PDF trong data-build/slides/) gắn 15 lesson RC, 68 mục lý thuyết (RC-L1..10 từ PDF giải chi tiết; LC-L1..8 từ lcGuide.ts). File: `tools/db/import_videos.py`, `import_slides.py`, `import_theory.py`, `rc_theory.py`, `lc_guide.py`. Mục lý thuyết nào không dựng đúng thứ tự dòng thì bị bỏ (có cảnh báo).
   - Còn: bảng có ô gộp (RC-L9 mục 2) mất ghép đôi cột 2–3 (đủ chữ); RC-L6 không có slide; video chỉ có cho 4 bộ (Drive chỉ có chừng đó).
5. ~~Cập nhật ADR 0001 và comment `passages_json`~~ — xong.

## Agent nền

Không có agent nào đang chạy. Phần GĐ3 do agent làm (dừng giữa chừng) đã được rà và sửa ở bước 2.

## Việc chờ người dùng

- `! sudo apt install unrar` để giải nén các file RAR (clip LC).
- Chạy `/bootstrap` (repo chưa có CLAUDE.md riêng).
- Gửi trung tâm danh sách lỗi nguồn (đáp án grid sai, lời giải chép nhầm câu…): xem mục "Nhập Reading (GĐ2)" trong ADR 0001 + cảnh báo của `build.py`.
- File lạ `-.pgm` ở gốc repo (ảnh PGM 612×792, tạo 11:10 hôm nay, nhiều khả năng do lệnh pdftoppm/pdfimages gõ thiếu tham số) — xoá được.

## Giao diện mới (2026-12-24)
- Màu và font khai báo một chỗ: `@theme` trong `src/index.css`. Đỏ/xanh lá (`bad`/`ok`) chỉ dùng cho sai/đúng; Listening `lc`, Reading `rc`.
- Trang chủ gợi ý bài kế tiếp (`src/lib/study.ts`): bài làm dở trước, rồi bộ chưa làm đầu tiên sau bộ vừa làm.
- Sidebar: màn hình rộng thì đứng yên, chỉ đóng/mở bằng nút ☰ (nhớ trong localStorage); điện thoại là menu trượt, chuyển trang thì tự đóng.
- Hai chế độ làm bài: Thi thử (nộp xong mới thấy đáp án) và Luyện tập (thấy ngay từng câu, đã chọn thì khoá). Điểm cả hai lưu chung, chưa phân biệt trong DB.
- Làm bài: phím A–D và ← →, hộp xác nhận khi còn câu trống, màn kết quả riêng, xem riêng câu chưa đúng, video chữa bài hiện sau khi nộp.
- Bản nháp gắn với người đăng nhập (`claimDrafts` trong `practice/draft.ts`).
- Đã sửa các mục "còn nhẹ" cũ: trang chủ có "Thử lại"; ôn từ vựng có "Học lượt nữa".

## Docker (2026-12-25)
- `docker compose up -d --build` → http://localhost:8090. Cách dùng: README; lý do thiết kế: `docs/decisions/0003-docker.md`.
- Không chạy cùng lúc với `npm run server` trên cùng DB. Chưa có HTTPS.
