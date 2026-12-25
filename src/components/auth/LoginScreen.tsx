/**
 * Màn đăng nhập. Không có đăng ký: tài khoản do trung tâm cấp
 * (`npm run user:create`, xem docs/decisions/0002-api-va-dang-nhap.md).
 */
import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { api, type User } from '../../lib/api';
import { errorMessage } from '../../lib/useApi';
import { Logo } from '../Header';
import { Button } from '../ui';

interface Props {
  onLoggedIn: (user: User) => void;
  /** Lỗi có sẵn khi mở màn (vd không kết nối được server lúc kiểm tra phiên). */
  initialError?: string;
}

export function LoginScreen({ onLoggedIn, initialError }: Props) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(initialError ?? '');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); // không để form tải lại cả trang
    setLoading(true);
    setError('');
    try {
      const { user } = await api.login(username.trim(), password);
      onLoggedIn(user);
    } catch (err) {
      // Sai mật khẩu (401), sai quá nhiều lần (429)... server đã có câu tiếng Việt.
      setError(errorMessage(err));
      setLoading(false);
    }
  };

  const inputClass = 'w-full h-12 rounded-lg border border-line bg-surface px-3 focus:outline-2 focus:outline-brand focus:outline-offset-0';

  return (
    <div className="min-h-dvh grid lg:grid-cols-[1fr_1.1fr] bg-paper text-ink font-sans">
      <div className="flex flex-col justify-center px-6 py-12">
        <form onSubmit={handleSubmit} className="w-full max-w-sm mx-auto space-y-6">
          <div>
            <Logo />
            <h1 className="mt-8 text-3xl font-bold tracking-tight">Đăng nhập để học tiếp</h1>
          </div>

          <label className="block space-y-1.5">
            <span className="text-sm font-semibold">Tên đăng nhập</span>
            <input
              value={username}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setUsername(e.target.value)}
              autoComplete="username"
              autoFocus
              required
              className={inputClass}
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-sm font-semibold">Mật khẩu</span>
            <input
              type="password"
              value={password}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              className={inputClass}
            />
          </label>

          {error && <div role="alert" className="rounded-lg bg-bad-soft px-3 py-2.5 text-sm text-bad">{error}</div>}

          <Button type="submit" disabled={loading} className="w-full min-h-12">
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </Button>

          <p className="text-sm text-ink-3">Chưa có tài khoản? Liên hệ trung tâm để được cấp.</p>
        </form>
      </div>

      {/* Màn hình rộng: cho thấy bên trong có gì. */}
      <div className="hidden lg:flex flex-col justify-center bg-brand-deep text-white px-16">
        <h2 className="text-4xl font-bold tracking-tight text-balance max-w-md">Luyện TOEIC đủ bảy Part, theo đúng lộ trình trên lớp</h2>
        <ul className="mt-8 space-y-4 text-lg text-white/85 max-w-md">
          <li>Listening và Reading chia theo từng lesson, kèm bài tập về nhà</li>
          <li>Chấm điểm ngay khi nộp, xem lời giải từng câu</li>
          <li>Thẻ từ vựng xếp sẵn lịch ôn cho từng từ</li>
        </ul>
      </div>
    </div>
  );
}
