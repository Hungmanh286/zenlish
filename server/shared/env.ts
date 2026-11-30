import path from 'node:path';

// Nạp biến môi trường từ file .env ở gốc project (nếu có) vào process.env.
// File này phải được import TRƯỚC mọi module đọc process.env.
try {
  process.loadEnvFile(path.resolve(import.meta.dirname, '..', '..', '.env'));
} catch {
  // Không có file .env: dùng biến môi trường sẵn có và giá trị mặc định.
}
