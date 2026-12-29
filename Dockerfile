# Một file, hai image: `api` (server Bun) và `web` (Nginx + giao diện đã build).
# docker-compose.yml chọn image bằng `target`. Cả hai chỉ chứa code:
# DB và tài liệu khoá học được gắn từ ngoài vào lúc chạy (xem .dockerignore).

# Cùng bản Bun với máy phát triển, để `bun.lock` và hành vi SQLite giống nhau.
FROM oven/bun:1.2.13-alpine AS build
WORKDIR /app
# Chép danh sách thư viện trước: sửa code mà không đổi thư viện thì Docker dùng lại lớp này.
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
RUN bun run build

FROM oven/bun:1.2.13-alpine AS api
WORKDIR /app
# Server chỉ dùng đồ có sẵn trong Bun nên không cần node_modules.
COPY server ./server
# Trong container phải nghe mọi địa chỉ thì container `web` mới gọi được.
ENV HOST=0.0.0.0 PORT=3001
USER bun
EXPOSE 3001
CMD ["bun", "server/index.ts"]

FROM nginx:1.28-alpine AS web
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
