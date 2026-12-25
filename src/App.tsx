/**
 * Cửa vào của app: kiểm tra đăng nhập rồi mới hiện nội dung.
 *
 *   mở trang -> gọi /api/me
 *     - 200: đã đăng nhập (cookie còn hạn)  -> Shell (giao diện chính)
 *     - 401: chưa đăng nhập                 -> màn đăng nhập
 *     - lỗi khác (server tắt...)            -> màn đăng nhập kèm câu báo lỗi
 *   Đang dùng mà phiên hết hạn (API nào đó trả 401) -> quay về màn đăng nhập.
 */
import React, { useEffect, useState } from 'react';
import { ApiError, api, type User } from './lib/api';
import { errorMessage, onSessionExpired } from './lib/useApi';
import { LoginScreen } from './components/auth/LoginScreen';
import { Shell } from './components/Shell';
import { Loading } from './components/ui';
import { claimDrafts, clearAllDrafts } from './components/practice/draft';

type AuthState =
  | { kind: 'checking' }
  | { kind: 'guest'; error?: string }
  | { kind: 'user'; user: User };

export default function App() {
  const [auth, setAuth] = useState<AuthState>({ kind: 'checking' });

  const enter = (user: User) => {
    claimDrafts(user.id);
    setAuth({ kind: 'user', user });
  };

  useEffect(() => {
    api.me().then(
      ({ user }) => enter(user),
      (err) =>
        setAuth(
          err instanceof ApiError && err.status === 401
            ? { kind: 'guest' }
            : { kind: 'guest', error: errorMessage(err) },
        ),
    );
    // Đăng ký nghe "phiên hết hạn"; hàm trả về sẽ huỷ đăng ký khi App bị gỡ.
    return onSessionExpired(() =>
      setAuth({ kind: 'guest', error: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.' }),
    );
  }, []);

  /**
   * Đăng xuất. Nếu server không nhận (mất mạng...) thì KHÔNG giả vờ đã thoát:
   * cookie vẫn còn, F5 là vào lại — nguy hiểm trên máy dùng chung. Báo lỗi để thử lại.
   */
  const handleLogout = async () => {
    try {
      await api.logout();
    } catch (err) {
      window.alert(`Chưa đăng xuất được: ${errorMessage(err)}. Hãy thử lại.`);
      return;
    }
    clearAllDrafts();
    setAuth({ kind: 'guest' });
  };

  if (auth.kind === 'checking') return <Loading text="Đang kiểm tra đăng nhập..." />;
  if (auth.kind === 'guest') {
    // key: mỗi lần có câu lỗi mới thì tạo lại màn đăng nhập để hiện câu đó.
    return (
      <LoginScreen
        key={auth.error ?? ''}
        initialError={auth.error}
        onLoggedIn={enter}
      />
    );
  }
  return <Shell user={auth.user} onLogout={handleLogout} />;
}
