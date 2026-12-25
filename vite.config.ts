import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      // GĐ4: chuyển request /api và /media sang server Bun (`npm run server`, cổng 3001).
      // Trình duyệt chỉ thấy một địa chỉ (cổng 3000) nên cookie đăng nhập dùng chung được.
      // Dùng 127.0.0.1 thay cho "localhost" để Node không thử IPv6 (::1) mà server không nghe.
      proxy: {
        '/api': 'http://127.0.0.1:3001',
        '/media': 'http://127.0.0.1:3001',
      },
      // Vite dev phục vụ MỌI file trong thư mục dự án theo đường dẫn (vd /db/zenlish.db).
      // Chặn những thư mục chứa DB (có hash mật khẩu), tài liệu gốc có bản quyền và tool:
      // nội dung học chỉ được đi qua /api, /media (cần đăng nhập).
      fs: {
        deny: [
          '.env', '.env.*', '*.{crt,pem}', '**/.git/**',   // mặc định của Vite, giữ lại
          '**/db/**', '**/data-src/**', '**/data-build/**', '**/tools/**',
          '**/server/**', '**/docs/**', '**/src/data/**', '**/*.pdf',
        ],
      },
    },
  };
});
